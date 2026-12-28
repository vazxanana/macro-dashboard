"""Fixed UTC opportunities. Research only. Use a separate folder for outputs."""
import gzip,json,sys
from pathlib import Path
import numpy as np
import pandas as pd
from numba import njit
from itertools import product

COST={'XAU':3.,'XAG':7.,'QQQ':2.4}
SPLITS=['jan_aug','sep_oct','nov_dec']
NAMES=['n','missing','mean','trim3','stress','lag','baseline','lift','wins','trim3stress']

@njit
def outcomes(ohlc,indices,ranges,sides,hold,width,reward):
    y=np.empty((len(indices),2))
    for i,t in enumerate(indices):
        s=sides[i]
        distance=width*ranges[i]
        for lag in (0,1):
            start=t+2+lag
            y[i,lag]=np.nan
            if start+hold>len(ohlc):continue
            entry=ohlc[start,0]
            for j in range(start,start+hold):
                o,h,l,c=ohlc[j]
                if not np.isfinite(o+h+l+c):break
                if width>0 and min((l-entry)*s,(h-entry)*s)<=-distance:
                    y[i,lag]=min(-distance,(o-entry)*s)*10000/entry
                    break
                if width>0 and max((l-entry)*s,(h-entry)*s)>=distance*reward:
                    y[i,lag]=distance*reward*10000/entry
                    break
                if j==start+hold-1:y[i,lag]=(c-entry)*s*10000/entry
    return y

@njit
def aggregate(y,phase,clock,active,cost):
    x=np.zeros((72,3,11))
    for i in range(len(y)):
        row=x[clock[i],phase[i]]
        gain=y[i,0]-cost
        delayed=y[i,1]-cost
        if not np.isfinite(gain+delayed):
            if active[i]:row[1]+=1
            continue
        row[5]+=gain
        row[6]+=1
        if not active[i]:continue
        row[0]+=1
        row[2]+=gain
        row[3]+=delayed
        row[4]+=gain>0
        if gain>row[7]:row[9],row[8],row[7]=row[8],row[7],gain
        elif gain>row[8]:row[9],row[8]=row[8],gain
        elif gain>row[9]:row[9]=gain
    out=np.full((72,3,10),np.nan)
    for t in range(72):
        for p in range(3):
            row=x[t,p]
            n=row[0]
            z=out[t,p]
            z[0]=n
            z[1]=row[1]
            if n<4:continue
            z[2]=row[2]/n
            z[3]=(row[2]-row[7]-row[8]-row[9])/(n-3)
            z[4]=z[2]-cost
            z[5]=row[3]/n
            z[6]=row[5]/row[6]
            z[7]=z[2]-z[6]
            z[8]=row[4]/n
            z[9]=z[3]-cost
    return out

def data(folder,key):
    files=lambda kind: sorted(folder.glob(key+'USDT-'+kind+'-*.gz'))
    records=[]
    for f in files('bars'):
        with gzip.open(f) as h:records.extend(json.load(h))
    a=pd.DataFrame(records).drop_duplicates('time').set_index('time')
    a.index=pd.to_datetime(a.index,unit='s',utc=True)
    a=a.sort_index().loc['2026-01':'2026-12-24'].asfreq('min')
    b=pd.concat([pd.read_csv(f,usecols=['open_time','volume','taker_buy_volume','close']) for f in files('flow')])
    b.index=pd.to_datetime(b.open_time,unit='ms',utc=True)
    b=b.reindex(a.index)
    v=b.volume.where(b.taker_buy_volume.between(0,b.volume)&(b.volume>0))
    delta=2*b.taker_buy_volume-v
    t=a.index
    # Every candidate has just one time of day. No cross-session positions.
    use=(t.dayofweek<5)&(t.hour<18)&(t.minute%15==14)&(v.rolling(121).count()==121)&(a.close.rolling(121).count()==121)
    i=np.flatnonzero(use)
    print(key,'coverage',t[i[0]],t[i[-1]],len(i),flush=True)
    return a,b,v,delta,i

def signals(a,b,v,delta,i):
    for n in (5,15,30,60):
        volume=v.rolling(n).sum()
        flow=delta.rolling(n).sum()/volume
        prior=flow.shift(n)
        ratio=volume/volume.shift(n)
        px=a.close.diff(n)
        valid=(px!=0)
        for style in (1,-1):
            side=style*np.sign(px)
            signed=side*flow
            previous=side*prior
            drift=side*b.close.diff(n)
            filters={
              'pressure':signed>=.08,'strong':signed>=.22,
              'opposing':signed<=-.08,'capitulation':signed<=-.22,
              'rising':signed-previous>=.15,'falling':signed-previous<=-.15,
              'flip':(previous<0)&(signed>0),'fade':(previous>0)&(signed<0),
              'exhaustion':(previous<-.08)&(signed>previous*.5)&(ratio<1),
              'absorption':(signed<0)&(drift>=0),'divergence':(signed>0)&(drift<=0),
              'surge':(signed>0)&(ratio>1.25),'surgeAgainst':(signed<0)&(ratio>1.25),
              'quiet':(signed.abs()<.12)&(ratio<.85)}
            yield n,style,side.to_numpy()[i],{k:(mask&valid).to_numpy()[i] for k,mask in filters.items()}

def screen(folder,dest,key):
    a,b,v,delta,i=data(folder,key)
    t=a.index[i]
    clock=(t.hour*4+t.minute//15).to_numpy(dtype='int64')
    phase=np.select([t.month<=8,t.month<=10],[0,1],default=2)
    ranges=(a.high-a.low).rolling(30).mean().to_numpy()[i]
    raw=np.ascontiguousarray(a[['open','high','low','close']].to_numpy())
    results=[]
    for n,style,side,filters in signals(a,b,v,delta,i):
        for hold,(width,reward) in product([30,60,120,180],[(0,0),(4,1),(6,1.5),(8,2),(12,1),(12,3)]):
            y=outcomes(raw,i,ranges,side,hold,width,reward)
            for label,mask in filters.items():
                z=aggregate(y,phase,clock,mask,COST[key])
                for slot in np.where((z[:,0,0]>=40)&(z[:,0,1]==0))[0]:
                    results.append([key,n,style,label,15*(slot+1),hold,width,reward,*z[slot].flatten()])
    frame=pd.DataFrame(results,columns=['symbol','lookback','style','filter','utc_min','hold','width','reward']+[p+'_'+x for p in SPLITS for x in NAMES])
    # Pre-rank only on training data. Multiple settings can be strongly correlated.
    frame['rank']=frame[['jan_aug_trim3','jan_aug_stress','jan_aug_lag','jan_aug_lift']].min(axis=1)
    frame=frame.sort_values('rank',ascending=False)
    frame.to_csv(dest/(key+'.csv.gz'),index=False,float_format='%.6f')
    print(key,'retained',len(frame),'positive training rank',sum(frame['rank']>0),flush=True)
    for p in SPLITS:
        frame=frame[(frame[p+'_n']>=15)&(frame[p+'_missing']==0)&(frame[p+'_trim3']>0)&
                    (frame[p+'_lag']>0)&(frame[p+'_stress']>0)&(frame[p+'_lift']>0)]
        print(key,p,len(frame),flush=True)
    frame.to_csv(dest/(key+'-screen.csv'),index=False,float_format='%.6f')
    print(frame.iloc[:3,:8].to_string(index=False),flush=True)

if __name__=='__main__':
    folder,dest=map(Path,sys.argv[1:3])
    dest.mkdir(exist_ok=True,parents=True)
    for k in COST:screen(folder,dest,k)
