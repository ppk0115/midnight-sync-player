// Runs in a separate Chromium world. No page scripts or media URLs cross the bridge.
module.exports=async function videoCommand(action,id,value){
  const matches=[...document.querySelectorAll('video')].filter(el=>{
    const r=el.getBoundingClientRect();
    return r.width>=120&&r.height>=65&&el.checkVisibility({visibilityProperty:true,opacityProperty:true});
  });
  const el=matches[0];
  if(matches.length!==1||el.error||el.mediaKeys||!Number.isFinite(el.duration)||
      el.duration<1||!el.seekable.length||el.readyState<1)return null;
  if(globalThis.cueElement!==el||globalThis.cueSource!==el.currentSrc){
    globalThis.cueElement=el;
    globalThis.cueSource=el.currentSrc;
    globalThis.cueId=crypto.getRandomValues(new Uint32Array(3)).join('-');
    el.addEventListener('emptied',()=>{if(globalThis.cueElement===el)globalThis.cueElement=null},{once:true});
  }
  const key=globalThis.cueId;
  if(action!=='read'&&key!==id)return null;
  function valid(){
    if(!el.isConnected||globalThis.cueElement!==el||key!==globalThis.cueId||el.currentSrc!==globalThis.cueSource||el.mediaKeys)throw Error();
  }
  async function seek(t){
    valid();
    if(!Array.from({length:el.seekable.length},(_,i)=>i).some(i=>el.seekable.start(i)<=t&&el.seekable.end(i)>=t))throw Error();
    el.currentTime=t;
    for(let i=0;i<80&&el.seeking;i++)await new Promise(resolve=>setTimeout(resolve,50));
    valid();
    if(el.seeking||Math.abs(el.currentTime-t)>.35)throw Error();
  }
  if(action==='check'){
    const t=el.currentTime;
    try{
      if(el.playbackRate!==1||el.ended)throw Error();
      await Promise.race([el.play(),new Promise((_,reject)=>setTimeout(reject,3500))]);
      valid();
      if(el.paused)throw Error();
      el.pause();
      await seek(t+.5<el.duration?t+.4:t-.4);
      await seek(t);
      if(!el.paused)throw Error();
    }catch{
      valid();el.pause();throw Error();
    }
  }
  if(action==='seek')await seek(value);
  if(action==='pause')el.pause();
  if(action==='play')await el.play();
  if(action==='volume')el.volume=value;
  valid();
  const bv=/(^|\.)bilibili\.com$/i.test(location.hostname)?location.pathname.match(/^\/video\/(BV[\w]{10})\/?$/)?.[1]:null;
  return {bv,id:key,d:el.duration,t:el.currentTime,playing:!el.paused&&!el.ended,ended:el.ended,
    waiting:el.readyState<3||el.seeking,rate:el.playbackRate};
};
