from pathlib import Path
import requests,concurrent.futures as cf,datetime as dt,zipfile,io,time,json,gzip,sys
if len(sys.argv)<3 or not set(sys.argv[2:]) <= {'bars','depth','flow'}:
 raise SystemExit('Usage: python twin-flow-download.py CACHE flow bars depth')
d=Path(sys.argv[1]);d.mkdir(exist_ok=True,parents=True)
start=dt.date(2026,8,1);end=dt.date(2026,12,1)
def get(job):
 k,s,typ,date=job
 p=d/f'{s}-{typ}-{date}.gz'
 if p.exists():return
 t=(date-dt.date(1970,1,1)).days*86400
 base='https://data.binance.vision/data/futures/um/'
 if typ=='bars':u=f'https://aureumdesk.co.uk/md/bars?sym={k}&tf=1m&from={t}&to={t+259200}'
 if typ=='depth':u=base+f'daily/bookDepth/{s}/{s}-bookDepth-{date}.zip'
 if typ=='flow':u=base+f'monthly/klines/{s}/1m/{s}-1m-{str(date)[:7]}.zip'
 for j in range(3):
  try:
   r=requests.get(u,timeout=22)
   if r.status_code in (403,429,451):raise SystemExit(str(r.status_code))
   if r.status_code==404:print('missing',p.name);return
   r.raise_for_status()
   if typ=='bars':
    b=r.json()
    assert b['src']=='OANDA' and len(b['bars'])<=4321
    data=json.dumps(b['bars']).encode()
   else:
    z=zipfile.ZipFile(io.BytesIO(r.content));data=z.read(z.namelist()[0])
   p.write_bytes(gzip.compress(data,compresslevel=1));return
  except Exception as e:time.sleep(1+j)
 print('error',p.name)
for typ in sys.argv[2:]:
 jobs=[(k,s+'USDT',typ,date) for i in range((end-start).days) for date in [start+dt.timedelta(days=i)] if (typ=='flow' and date.day==1 or typ=='bars' and i%3==0 or typ=='depth' and date.weekday()<5) for k,s in [('xau','XAU'),('xag','XAG'),('nas100','QQQ')]]
 with cf.ThreadPoolExecutor(3) as ex:
  for i,_ in enumerate(ex.map(get,jobs)):
   if i%30==0:print(typ,i,len(jobs),flush=True)
