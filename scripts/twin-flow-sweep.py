"""Run with the extended cache described in twin-venue-flow.md. Paper only."""
import gzip,json,sys
from pathlib import Path
from itertools import combinations
import numpy as np
import pandas as pd
from numba import njit

COST={'XAU':3.,'XAG':7.,'QQQ':2.4}
HORIZONS=(15,30,60)
PHASES=['train','check','test','fresh','reused']

def load(folder,k,start='2026-05',end='2026-12-24'):
    def files(kind):return sorted(folder.glob(k+'USDT-'+kind+'-*.gz'))
    rows=[]
    for p in files('bars'):
        with gzip.open(p) as f:rows.extend(json.load(f))
    a=pd.DataFrame(rows).drop_duplicates('time').set_index('time')
    a.index=pd.to_datetime(a.index,unit='s',utc=True)
    a=a.sort_index().loc[start:end].asfreq('min')
    b=pd.concat([pd.read_csv(p,usecols=['open_time','volume','taker_buy_volume','close']) for p in files('flow')])
    b.index=pd.to_datetime(b.open_time,unit='ms',utc=True)
    b=b.reindex(a.index)
    vol=b.volume.where(b.taker_buy_volume.between(0,b.volume)&(b.volume>0))
    delta=2*b.taker_buy_volume-vol
    t=a.index
    # Signal at close of each fifth minute, before an entire minute of delivery time.
    ok=(a.close.rolling(61).count()==61)&(vol.rolling(61).count()==61)
    ok &= (t.minute%5==4)&(t.hour<20)&(t.dayofweek<5)
    print(k,'chart',a.close.count(),'venue',vol.count(),'decision times',ok.sum(),flush=True)
    ratio=(a.high-a.low).rolling(30).mean()
    flags={}
    for n in (1,5,15,30):
        q=delta.rolling(n).sum()/vol.rolling(n).sum()
        prev=q.shift(n)
        v=vol.rolling(n).mean()/vol.shift(n).rolling(30).median()
        price=a.close.diff(n)/ratio/np.sqrt(n)
        venue=b.close.diff(n)
        sign=np.sign(q)
        # Signed outputs, positive for a long scenario and negative for a short.
        for tag,threshold in [('normal',.18),('strong',.40)]:
            hot=q.abs()>=threshold
            def add(name,direction,mask):
                flags[f'{name}_{n}_{tag}']=direction.where(mask,0)[ok].to_numpy('int8')
            add('aggression',sign,hot)
            add('burst',sign,hot&(v>=1.5))
            add('divergence',sign,hot&(venue*sign<0))
            add('absorption',-sign,hot&(v>=1.25)&(price*sign<.15)&(venue*sign<=0))
            add('exhaustion',-np.sign(prev),(prev.abs()>=threshold)&(q.abs()<=prev.abs()*.4)&(v<.85))
            add('flip',sign,hot&(prev*sign<=-threshold))
            add('trapped',sign,hot&(prev*sign<=-threshold)&(price*sign>0))
            add('continuation',sign,hot&(price*sign>.6))
        for tag,th in [('low',.5),('high',1.25)]:
            spread=(b.close.pct_change(n,fill_method=None)-a.close.pct_change(n,fill_method=None))*a.close/ratio/np.sqrt(n)
            add('lead',np.sign(spread),(spread.abs()>th)&(q*spread>0))
        # Chart-only controls for comparison.
        flags[f'price_{n}']=np.sign(price[ok]).to_numpy('int8')
    tt=t[ok]
    # 0 May-Aug, 1 Sep, 2 Oct-Nov, 3 Dec 1-8, 4 Dec 9-24.
    phase=np.select([tt.month<=8,tt.month==9,tt.month<=11,tt.day<=8],[0,1,2,3],default=4)
    minute=(tt.as_unit('s').asi8//60).astype('int64')
    future={}
    for h in HORIZONS:
        idx=a.open.shift(-2)
        ret=(a.close.shift(-h-1)/idx-1)*10000
        slow=(a.close.shift(-h-2)/a.open.shift(-3)-1)*10000
        intact=a.close.rolling(h+3).count().shift(-h-2)==h+3
        future[h]=np.column_stack([ret.where(intact)[ok],slow.where(intact)[ok]])
    return flags,tt,phase,minute,future

@njit
def score(d,minute,returns,phase,h,cost):
    # Same timestamp schedule for long and reversed versions.
    accum=np.zeros((5,12))
    next_time=-1
    for i in range(len(d)):
        if d[i]==0 or minute[i]<next_time:continue
        next_time=minute[i]+h
        p=phase[i]
        if not np.isfinite(returns[i,0]) or not np.isfinite(returns[i,1]):
            accum[p,11]+=1
            continue
        x=returns[i,0]*d[i]
        z=returns[i,1]*d[i]
        day=minute[i]//1440
        a=accum[p]
        if a[5]!=day:
            a[4]+=a[6]*a[6]
            a[6]=0
            a[5]=day
            a[3]+=1
        a[0]+=1
        a[1]+=x
        a[2]+=z
        a[6]+=x
        a[7]+=x>cost
        if x>a[8]:a[10],a[9],a[8]=a[9],a[8],x
        elif x>a[9]:a[10],a[9]=a[9],x
        elif x>a[10]:a[10]=x
    return accum

def summarize(a,c):
    n,gross,delay,days,sq,_,last,wins,b1,b2,b3,missing=a
    if n<4:return [int(n),int(days),int(missing)]+[np.nan]*6
    net=gross/n-c
    # Conservative daily profit dispersion, used for ranking only.
    spread=np.sqrt(sq+last**2)/n
    return [int(n),int(days),int(missing),net,gross/n-2*c,delay/n-c,(gross-b1-b2-b3)/(n-3)-c,
            wins/n,net-1.96*spread]

def rules(flags,t):
    names=list(flags)
    sessions={'all':np.ones(len(t),bool),'asia':t.hour<7,'europe':(t.hour>=7)&(t.hour<13),'us':t.hour>=13}
    for i,name in enumerate(names):
        u=flags[name]
        for session,mask in sessions.items():
            if name.startswith('price_'):continue
            yield name,'single',session,np.where(mask,u,0)
        for other in names[i+1:]:
            if name.startswith('price_') and other.startswith('price_'):continue
            if name.split('_')[0]==other.split('_')[0] and name.split('_')[1]==other.split('_')[1]:continue
            v=flags[other]
            for side,rel in [(1,'align'),(-1,'oppose')]:
                aligned=np.where(u==side*v,u,0)
                if np.count_nonzero(aligned)>=1:
                    yield name,other+'_'+rel,'all',aligned

def run(folder,out,k):
    flags,t,phase,minute,future=load(folder,k)
    cost=COST[k]
    fields=['n','days','missing','net','double','lag','trim','win','rank']
    cols=['symbol','hold','first','second','session','mode']+[p+'_'+f for p in PHASES for f in fields]
    results=[]
    for a,b,s,d in rules(flags,t):
        if np.count_nonzero(d[phase==0])<80:continue
        for h in HORIZONS:
            for mult in (1,-1):
                table=score(d*mult,minute,future[h],phase,h,cost)
                if table[0,0]<80 or table[0,3]<30:continue
                results.append([k,h,a,b,s,'follow' if mult==1 else 'fade']+sum([summarize(row,cost) for row in table],[]))
    df=pd.DataFrame(results,columns=cols)
    df.to_csv(out/(k+'.csv.gz'),index=False,float_format='%.5f')
    # Select one per horizon on training only. Exclude missing fills.
    pool=df[(df.train_missing==0)&(df.train_trim>0)&(df.train_lag>0)]
    best=pool.sort_values('train_rank',ascending=False).drop_duplicates('hold')
    print(k,len(df),'positive train',sum(df.train_net>0),'also positive check',sum((df.train_net>0)&(df.check_net>0)),flush=True)
    return best

if __name__=='__main__':
    folder,out=map(Path,sys.argv[1:3])
    out.mkdir(parents=True,exist_ok=True)
    selected=pd.concat([run(folder,out,k) for k in COST])
    selected.to_csv(out/'selected.csv',index=False,float_format='%.5f')
    print(selected[['symbol','hold','first','second','session','mode','train_net','check_net','test_net','fresh_net','reused_net']].round(2).to_string(index=False))
