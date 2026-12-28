"""Run with Python, pandas and numpy. Input directories and assumptions in twin-venue-flow.md."""
import argparse
import gzip
import json
from pathlib import Path
import numpy as np
import pandas as pd

COST = {'XAU': 3., 'XAG': 7., 'QQQ': 2.4}  # assumed round trip bps on chart
FLAGS = ['pressure','cvd','divergence','stall','exhaustion','trap','depth','refill','withdrawal']
def orderbook(path):
    df = pd.read_csv(path, usecols=['timestamp','percentage','depth'])
    df = df[df.percentage.abs().eq(.2)]
    if df.empty:
        return pd.DataFrame(columns=['bid','ask'])
    df = df.pivot_table(index='timestamp',columns='percentage',values='depth',aggfunc='last')
    df = df.reindex(columns=[-.2,.2]).dropna()
    df.columns = ['bid','ask']
    df.index = pd.to_datetime(df.index,utc=True)
    # Only the last snapshot in the signal minute. Never forward-fill across gaps.
    df = df[(df.index.second >= 30) & (df.bid>0) & (df.ask>0)]
    return df.groupby(df.index.floor('min')).last()

def events(folder,symbol):
    def paths(k):
        return sorted(folder.glob(symbol+'USDT-'+k+'-*.gz'))
    records=[]
    for f in paths('bars'):
        with gzip.open(f) as h:
            records.extend(json.load(h))
    bars=pd.DataFrame(records).drop_duplicates('time').set_index('time')
    bars.index=pd.to_datetime(bars.index,unit='s',utc=True)
    bars=bars.sort_index().loc['2026-08':'2026-11'].asfreq('min')
    flow=pd.concat([pd.read_csv(p,usecols=['open_time','volume','taker_buy_volume','close']) for p in paths('flow')])
    flow.index=pd.to_datetime(flow.open_time,unit='ms',utc=True)
    flow=flow.reindex(bars.index)
    depth=pd.concat([orderbook(p) for p in paths('depth')]).reindex(bars.index)
    lo=bars.low.shift().rolling(20).min()
    hi=bars.high.shift().rolling(20).max()
    side=(bars.low<lo).astype(int)-(bars.high>hi).astype(int)
    vol=flow.volume.where((flow.volume>0)&flow.taker_buy_volume.between(0,flow.volume))
    delta=2*flow.taker_buy_volume-vol
    imbalance=side*delta/vol
    norm=vol/vol.shift().rolling(20).median()
    cvd=side*delta.rolling(5).sum()/vol.rolling(5).sum()
    prior=side*delta.shift().rolling(3).sum()/vol.shift().rolling(3).sum()
    opposing=(vol-side*delta)/2
    previous=(vol.shift().rolling(3).mean()-side*delta.shift().rolling(3).mean())/2
    book=side*(depth.bid-depth.ask)/(depth.bid+depth.ask)
    support=depth.bid.where(side==1,depth.ask)
    before=depth.bid.shift().where(side==1,depth.ask.shift())
    earlier=depth.bid.shift(2).where(side==1,depth.ask.shift(2))
    valid=(bars.volume.gt(0).rolling(22).sum()==22)&(vol.rolling(21).count()==21)
    valid &= (side!=0)&(bars.close>lo)&(bars.close<hi)
    valid &= (bars.index.dayofweek<5)
    df=pd.DataFrame(index=bars.index)
    df['pressure']=imbalance>=.2
    df['cvd']=cvd>=.1
    df['divergence']=(cvd>=.1)&(side*flow.close.diff(5)<0)
    df['stall']=(imbalance<=-.2)&(norm>=1.5)&(side*flow.close.diff()>=0)
    df['exhaustion']=(prior<=-.15)&(opposing<.5*previous)
    df['trap']=(prior<=-.15)&(imbalance>=.2)
    df['depth']=book>=.2
    df['refill']=(before<=.7*earlier)&(support>=.9*earlier)&(imbalance<0)
    df['withdrawal']=support<=.5*before
    df['has_book']=book.notna()&before.notna()&earlier.notna()
    df['symbol']=symbol
    df['cost']=COST[symbol]
    print(symbol,'bars',bars.close.count(),'flow',vol.count(),'book',depth.bid.count(),flush=True)
    sets={}
    for horizon in [5,15,30,60]:
        end=horizon+1
        ok=valid & (bars.open.notna().rolling(end+1).sum().shift(-end)==end+1)&bars.close.shift(-end).notna()
        ok &= bars.index.month==bars.index.to_series().shift(-end).dt.month
        df['gross']=side*(bars.close.shift(-end)-bars.open.shift(-2))/bars.open.shift(-2)*10000
        df['net']=df.gross-df.cost
        chosen=[]
        gap=pd.Timedelta(minutes=horizon)
        for t in bars.index[ok]:
            if not chosen or t-chosen[-1]>=gap:
                chosen.append(t)
        sets[horizon]=df.loc[chosen].copy()
    return sets

def stats(df,flag):
    sample=df[df.has_book] if flag in FLAGS[-3:] else df
    hits=sample if flag=='all' else sample[sample[flag]]
    return [len(hits),hits.gross.mean(),hits.net.mean(),(hits.net-hits.cost).mean(),
            hits.gross.mean()-sample.gross.mean(),(hits.net>0).mean()]

def run(all_rows,output):
    rows=[]
    for period,months in [('train',[8,9]),('check',[10]),('test',[11])]:
        df=all_rows[all_rows.index.month.isin(months)]
        for symbol,part in df.groupby('symbol'):
            for flag in ['all']+FLAGS:
                rows.append([period,symbol,flag,*stats(part,flag)])
    result=pd.DataFrame(rows,columns=['period','symbol','signal','n','gross_bps','net_bps','double_cost_bps','lift_bps','positive_share'])
    result.to_csv(output/'signals.csv',index=False,float_format='%.5f')
    all_rows.to_csv(output/'observations.csv',float_format='%.7f')
    return all_rows

def combine(data,output):
    # Compare each pair to the same eligible parent set. Pick using Aug-Sep only.
    from itertools import combinations
    rows=[]
    for market,all_events in data.groupby('symbol'):
        for pair in [(f,) for f in FLAGS]+list(combinations(FLAGS,2)):
            parent=all_events[all_events.has_book] if set(pair)&set(FLAGS[-3:]) else all_events
            for op in (['single'] if len(pair)==1 else ['both','either']):
                mask=parent[list(pair)].all(axis=1) if op=='both' else parent[list(pair)].any(axis=1)
                row={'market':market,'rules':'+'.join(pair),'join':op}
                for name,months in [('train',[8,9]),('check',[10]),('test',[11])]:
                    sample=parent[parent.index.month.isin(months)]
                    group=sample[mask.loc[sample.index]]
                    dates=group.index.normalize()
                    raw=group.gross
                    daily=(raw-raw.mean()).groupby(dates).sum()
                    se=np.sqrt((daily**2).sum())/len(raw) if len(daily)>1 else np.nan
                    row.update({name+'_'+k:v for k,v in dict(n=len(raw),days=len(daily),
                        gross=raw.mean(),net=group.net.mean(),stress=(group.net-group.cost).mean(),
                        lift=raw.mean()-sample.gross.mean(),trimmed=group.net.sort_values().iloc[:-3].mean(),
                        lower=group.net.mean()-1.96*se).items()})
                rows.append(row)
    table=pd.DataFrame(rows)
    table.to_csv(output/'combinations.csv',index=False,float_format='%.5f')
    eligible=table[(table.train_n>=60)&(table.train_days>=15)&(table.train_lift>0)]
    pick=eligible.sort_values('train_lower',ascending=False).groupby('market',sort=True).head(1).copy()
    for stage in ['train','check','test']:
        pick[stage+'_pass']=(pick[stage+'_n']>=30)&(pick[stage+'_days']>=10)&(pick[stage+'_stress']>0)&(pick[stage+'_lift']>0)&(pick[stage+'_trimmed']>0)&(pick[stage+'_lower']>0)
    pick['eligible']=pick[['train_pass','check_pass','test_pass']].all(axis=1)
    pick.to_csv(output/'picks.csv',index=False,float_format='%.5f')
    print(pick[['market','rules','join','train_net','check_net','test_net','eligible']].to_string(index=False))


def summarize(root):
    labels={'pressure':'taker pressure','cvd':'five-minute delta','divergence':'delta divergence',
            'stall':'stalled pressure','exhaustion':'fading pressure','trap':'pressure reversal',
            'depth':'book imbalance','refill':'visible refill','withdrawal':'depth withdrawal'}
    symbols={'QQQ':'nas100','XAU':'xau','XAG':'xag'}
    records={}
    tables=[]
    for h in [5,15,30,60]:
        d=root/str(h)
        picks=pd.read_csv(d/'picks.csv')
        signals=pd.read_csv(d/'signals.csv')
        for _,r in picks.sort_values('market').iterrows():
            market=symbols[r.market]
            baseline=signals[(signals.period=='test')&(signals.signal=='all')&(signals.symbol==r.market)].iloc[0]
            pair=(' and ' if r['join']=='both' else ' or ').join(labels[k] for k in r.rules.split('+'))
            tables.append([market,h,pair,r.train_n,r.train_net,r.check_n,r.check_net,r.test_n,r.test_net,
                           r.test_stress,r.test_lift,baseline.net_bps,r.eligible])
            if r.check_n>=30 and r.test_n>=30 and r.check_days>=10 and r.test_days>=10:
                records.setdefault(market,{})[h]=[pair,round(r.check_net,2),round(r.test_net,2),int(r.test_n),round(baseline.net_bps,2)]
    pd.DataFrame(tables,columns=['chart','minutes','selected','train_n','train_net_bps','oct_n','oct_net_bps','nov_n','nov_net_bps',
                                'nov_double_cost_bps','nov_lift_bps','nov_unfiltered_bps','passed']).to_csv(root/'summary.csv',index=False,float_format='%.3f')
    (root/'research.json').write_text(json.dumps(records,indent=2,allow_nan=False))


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('folder',type=Path)
    p.add_argument('output',type=Path)
    args=p.parse_args()
    args.output.mkdir(exist_ok=True,parents=True)
    inputs=[events(args.folder,k) for k in COST]
    for h in (5,15,30,60):
        dest=args.output/str(h)
        dest.mkdir(exist_ok=True)
        combine(run(pd.concat([x[h] for x in inputs]).sort_index(),dest),dest)

    summarize(args.output)
