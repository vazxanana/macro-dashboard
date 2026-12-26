(()=>{
const link=(k,t)=>'<button class="outline" data-open="'+k+'">'+t+'</button>';
const show=(title,html)=>modal('<h2>'+title+'</h2>'+html);
let pending=null,play,seconds=0,auto=false;
window.stopTour=()=>{clearInterval(play);auto=false};
$('modal').addEventListener('close',()=>{stopTour();pending=null});
window.tourControls=i=>{
 const panel=document.createElement('div');panel.className='mini';
 panel.innerHTML='<div class="row"><button id="pauseTour">Pause</button><span id="tourTime"></span></div><progress class="meter" max="60"></progress>';
 $('body').append(panel);seconds=i*10;auto=true;
 const draw=()=>{panel.querySelector('progress').value=seconds;$('tourTime').textContent=seconds+' / 60 sec'};
 draw();$('pauseTour').onclick=()=>{auto=!auto;$('pauseTour').textContent=auto?'Pause':'Play'};
 play=setInterval(()=>{if(!panel.isConnected)return stopTour();if(!auto||document.hidden)return;seconds++;draw();if(seconds%10===0){stopTour();if(seconds<60)tour(i+1);else show('Explore at your own pace',link('tools','Trading tools')+link('login','Sign in'))}},1000)
};

const faq=[
 ['Can I subscribe to Pro or Elite?','The Free tools are open now. Pro and Elite are coming soon. Paid subscriptions and trials are closed.'],
 ['How do I sign in?','Use Sign in or Open the desk to reach the existing Aureum sign-in screen.'],
 ['Are the charts live?','TradingView supplies real market data. Some instruments can be delayed or closed. Market clocks use local time zones.'],
 ['Can I save a journal entry?','Entries stay in memory in this tab and clear when you reload.'],
 ['Does this page place trades?','No. Calculator outputs and chart examples are for education only.']
];
function search(){
 $('answers').innerHTML=faq.filter(x=>x.join(' ').toLowerCase().includes($('searchHelp').value.trim().toLowerCase())).map(([q,a])=>'<details><summary>'+q+'</summary><p>'+a+'</p></details>').join('')||'<p>No matching article. Contact support above.</p>'
}
$('searchHelp').oninput=search;search();
if(location.hash==='#demo')setTimeout(()=>tour(),500);
})();
(()=>{
const patterns=[
 n=>'<path d="M0 -34 32 -9 16 24 0 36 -16 24 -32 -9Z" transform="rotate('+n*7+') scale('+(1-n*.045)+')"/>',
 n=>'<ellipse rx="61" ry="17" transform="rotate('+(n*7-43)+')"/>',
 n=>'<ellipse rx="'+(5+n*3.0)+'" ry="42" transform="rotate(-22)"/>',
 n=>'<path d="M-90 12 Q-48 '+(-32+n*5)+' 0 2 T90 -13" transform="translate(0 '+(n*2-13)+')"/>',
 n=>'<rect width="62" height="40" x="-31" y="-20" rx="5" transform="translate('+(n*2-14)+' '+(n-7)*2+') skewX(-24) rotate(-12)"/>',
 n=>'<path d="M-80 24 -56 14 -36 21 -10 -9 12 1 34 -17 51 -12 80 -35" transform="translate(0 '+(n*2-10)+')"/>'
];
els('#modules .tile').forEach((tile,i)=>{
tile.querySelector('h3').insertAdjacentHTML('beforebegin','<svg class="etch" viewBox="-120 -56 240 112" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.1">'+Array.from({length:13},(_,n)=>'<g opacity="'+(.19+.06*n)+'">'+patterns[i](n)+'</g>').join('')+'</svg>')
})
})();
