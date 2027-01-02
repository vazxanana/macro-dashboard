export class ChartRoom {
  constructor(saved={},keep=()=>{}) {
    this.poll=null;this.levels=new Map();this.alerts=new Set(saved.alerts||[]);this.events=saved.events||[];this.zones=new Map((saved.zones||[]).map(z=>[z.key,z]));this.peers=new Map();this.keep=keep;this.history=saved.history||[];this.host=saved.host||'';this.locked=!!saved.locked;
  }
  save(){this.keep({alerts:[...this.alerts],events:this.events,host:this.host,locked:this.locked,history:this.history,zones:[...this.zones.values()]})}
  broadcast(m){for(const p of this.peers.values())p.send(m)}
  roster(){this.broadcast({type:'roster',host:this.host,locked:this.locked,people:[...this.peers.values()].map(({id,name,mic})=>({id,name,mic}))})}
  join(id,name,send){
    if(this.peers.has(id))return 'Already joined in another tab';
    if(this.peers.size>=5)return 'Room full';
    if(this.locked&&this.host!==id)return 'Room locked';
    const p={id,name:String(name).slice(0,40),send,mic:false};this.peers.set(id,p);
    if(!this.host||this.peers.size===1&&!this.locked)this.host=id;
    send({type:'welcome',id,events:this.events,alerts:[...this.alerts],levels:[...this.levels.values()],history:this.history,zones:[...this.zones.values()]});this.roster();if(this.poll)this.pollState();this.save();return '';
  }
  leave(id){if(!this.peers.delete(id))return;this.levels.delete(id);if(this.host===id&&this.peers.size)this.host=this.peers.keys().next().value;this.roster();this.save()}
  event(text,view){
    const event={type:'activity',text,view,at:Date.now()};
    this.events.push(event);this.events=this.events.slice(-30);this.broadcast(event);
  }
  pollState(){
    const {votes,revealed}=this.poll;
    for(const p of this.peers.values())p.send({type:'bias',voted:votes.has(p.id),count:votes.size,results:revealed?[...votes.values()]:null});
  }
  receive(id,m){
    const p=this.peers.get(id);if(!p||!m)return;
    const now=Date.now();if(!p.window||now-p.window>1000){p.window=now;p.count=0}if(++p.count>60)return;
    if(m.type==='bias'){
      if(m.action==='start'&&id===this.host&&(!this.poll||this.poll.revealed))this.poll={votes:new Map(),revealed:false};
      else if(m.action==='reveal'&&id===this.host&&this.poll)this.poll.revealed=true;
      else if(this.poll&&!this.poll.revealed&&['Long','Short','Wait'].includes(m.vote))this.poll.votes.set(id,m.vote);
      else return;
      this.pollState();return
    }
    if(m.type==='watch'&&this.zones.has(m.key)){this.alerts.add(m.key);this.broadcast({type:'watch',key:m.key});this.save();return}
    if(m.type==='zone'||m.type==='unshare'){
      if(typeof m.key!=='string'||!/^[0-9a-f-]{36}$/.test(m.key))return;
      const old=this.zones.get(m.key);if(old&&old.author!==id)return;
      if(m.type==='unshare'){if(!old)return;this.alerts.delete(m.key);this.zones.delete(m.key);this.broadcast({type:'unshare',key:m.key});this.save();return}
      if(!old&&([...this.zones.values()].filter(z=>z.author===id).length>=12||this.zones.size>=60)){p.send({type:'zoneError',text:'Shared zone limit reached.'});return}
      if(typeof m.market!=='string'||!/^[a-z0-9_-]{1,30}$/i.test(m.market)||old&&old.market!==m.market)return;
      const {t1,t2,p1,p2}=m;
      if(![t1,t2].every(t=>Number.isFinite(t)&&t>0&&t<1e11)||![p1,p2].every(v=>Number.isFinite(v)&&Math.abs(v)<1e12))return;
      const zone={key:m.key,market:m.market,author:id,name:p.name,t1,t2,p1,p2};
      this.zones.set(m.key,zone);this.broadcast({type:'zone',zone});
      if(!m.drag||!old){this.event(p.name+(old?' moved':' shared')+' a '+zone.market.toUpperCase()+' zone',{market:zone.market,tf:'1h',from:Math.min(t1,t2)-86400,to:Math.max(t1,t2)+86400});this.save()}return;
    }
    if(m.type==='audio'){
      if(!p.mic||!Array.isArray(m.to)||m.to.length>4||typeof m.frame!=='string'||m.frame.length!==3416||!/^[A-Za-z0-9+/]{3414}==$/.test(m.frame))return;
      for(const dest of new Set(m.to))if(dest!==id)this.peers.get(dest)?.send({type:'audio',from:id,frame:m.frame});
      return;
    }
    if(m.type==='signal'){const to=this.peers.get(m.to);if(to&&to!==p&&JSON.stringify(m.data||{}).length<18000)to.send({type:'signal',from:id,data:m.data});return}
    if(m.type==='lock'&&id===this.host){this.locked=!this.locked;this.roster();this.save();return}
    if(m.type==='mic'){p.mic=!!m.on;this.roster();return}
    const v=m.view||{},finite=Number.isFinite,valid=/^[a-z0-9_-]{1,30}$/i.test(v.market||'')&&/^[a-z0-9]{1,8}$/i.test(v.tf||'')&&finite(v.from)&&finite(v.to)&&v.to>v.from;
    const view=valid?{market:v.market,tf:v.tf,from:v.from,to:v.to}:null;
    if(m.type==='level'&&view&&finite(m.price)&&typeof m.text==='string'){
      const level={type:'level',from:id,name:p.name,view,price:m.price,text:m.text.slice(0,160)};this.levels.set(id,level);this.broadcast(level);return
    }
    let touchKey;if(m.type==='touch'){
      const z=this.zones.get(m.key);
      if(!view||!z||view.market!==z.market||!finite(m.time)||!finite(m.price)||m.price<Math.min(z.p1,z.p2)||m.price>Math.max(z.p1,z.p2)||!this.alerts.delete(m.key))return;
      touchKey=m.key;m={...m,type:'pin',text:'Watched zone touched'}
    }
    if(m.type==='view'&&view){if(id===this.host&&p.market!==view.market){p.market=view.market;this.event(p.name+' opened '+view.market.toUpperCase(),view);this.save()}this.broadcast({type:'view',from:id,view});return}
    if(m.type==='pointer'&&view&&finite(m.time)&&finite(m.price)){this.broadcast({type:'pointer',from:id,time:m.time,price:m.price,view});return}
    if(m.type!=='chat'&&m.type!=='pin')return;
    const text=typeof m.text==='string'?m.text.trim().slice(0,800):'';
    if(m.type==='chat'&&!text||m.type==='pin'&&(!view||!finite(m.time)||!finite(m.price)))return;
    const item={type:m.type,id:crypto.randomUUID(),from:id,name:p.name,text,at:now};
    if(m.type==='pin')Object.assign(item,{view,time:m.time,price:m.price});
    if(touchKey)item.touch=touchKey;if(m.type==='pin')this.event(p.name+' · '+text,view);this.history.push(item);this.history=this.history.slice(-100);this.save();this.broadcast(item);
  }
}
