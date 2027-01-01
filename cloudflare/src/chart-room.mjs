export class ChartRoom {
  constructor(saved={},keep=()=>{}) {
    this.peers=new Map();this.keep=keep;this.history=saved.history||[];this.host=saved.host||'';this.locked=!!saved.locked;
  }
  save(){this.keep({host:this.host,locked:this.locked,history:this.history})}
  broadcast(m){for(const p of this.peers.values())p.send(m)}
  roster(){this.broadcast({type:'roster',host:this.host,locked:this.locked,people:[...this.peers.values()].map(({id,name,mic})=>({id,name,mic}))})}
  join(id,name,send){
    if(this.peers.has(id))return 'Already joined in another tab';
    if(this.peers.size>=5)return 'Room full';
    if(this.locked&&this.host!==id)return 'Room locked';
    const p={id,name:String(name).slice(0,40),send,mic:false};this.peers.set(id,p);
    if(!this.host||this.peers.size===1&&!this.locked)this.host=id;
    send({type:'welcome',id,history:this.history});this.roster();this.save();return '';
  }
  leave(id){if(!this.peers.delete(id))return;if(this.host===id&&this.peers.size)this.host=this.peers.keys().next().value;this.roster();this.save()}
  receive(id,m){
    const p=this.peers.get(id);if(!p||!m)return;
    const now=Date.now();if(!p.window||now-p.window>1000){p.window=now;p.count=0}if(++p.count>60)return;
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
    if(m.type==='view'&&view){this.broadcast({type:'view',from:id,view});return}
    if(m.type==='pointer'&&view&&finite(m.time)&&finite(m.price)){this.broadcast({type:'pointer',from:id,time:m.time,price:m.price,view});return}
    if(m.type!=='chat'&&m.type!=='pin')return;
    const text=typeof m.text==='string'?m.text.trim().slice(0,800):'';
    if(m.type==='chat'&&!text||m.type==='pin'&&(!view||!finite(m.time)||!finite(m.price)))return;
    const item={type:m.type,id:crypto.randomUUID(),from:id,name:p.name,text,at:now};
    if(m.type==='pin')Object.assign(item,{view,time:m.time,price:m.price});
    this.history.push(item);this.history=this.history.slice(-100);this.save();this.broadcast(item);
  }
}
