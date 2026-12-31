'use strict';
(()=>{
  if(window.desktopCue){
    $('externalMode').hidden=$('externalMode').disabled=false;
  }
  const key='midnight-cue.preferences.v1';
  const fields=['mark','startAt','offset','target','videoVol','bgmVol','audioMark','bgmMode','loopAudio','remember'];
  function save(){
    const data={};
    for(const id of fields){
      const el=$(id);
      data[id]=el.type==='checkbox'?el.checked:el.value;
    }
    if(data.remember){
      try{data.url=parseAddress($('url').value).href;data.mode=$('mode').value}catch{}
    }
    try{
      localStorage.setItem(key,JSON.stringify(data));
      pill('saveStatus','设置已保存在本机');
    }catch{pill('saveStatus','浏览器未允许本地保存')}
  }
  try{
    const data=JSON.parse(localStorage.getItem(key)||'null');
    if(data){
      for(const id of fields){
        if(!(id in data))continue;
        if(id==='target'&&!(+new Date(data.target)>Date.now()))continue;
        const el=$(id);
        if(el.type==='checkbox')el.checked=data[id]===true;
        else if(typeof data[id]==='string')el.value=data[id];
      }
      if($('remember').checked&&data.url){
        $('url').value=data.url;
        if([...$('mode').options].some(o=>o.value===data.mode&&!o.disabled))$('mode').value=data.mode;
        document.querySelector('[data-tab=network]').click();
      }
      $('bgmMode').onchange();
      volume();
      pill('saveStatus','已恢复设置，请重新载入影片');
    }
  }catch{pill('saveStatus','无法读取本机设置')}
  for(const id of [...fields,'url','mode'])$(id).addEventListener('input',save);
  for(const id of ['demo','capture','audioCapture','minute','nye','loadUrl'])$(id).addEventListener('click',save);
  $('forget').onclick=()=>{
    $('remember').checked=false;
    try{localStorage.removeItem(key);pill('saveStatus','已清除，下次修改时重新保存')}
    catch{pill('saveStatus','清除失败，请检查浏览器设置')}
  };

  function step(delta){
    if(active()||!ready())return;
    stopVideo();
    seekVideo(position()+delta);
    render();
  }
  for(const delta of [-5,-1,-0.1,0.1,1,5]){
    const btn=document.createElement('button');
    btn.className='small';
    btn.textContent=(delta>0?'+':'')+delta+'s';
    btn.onclick=()=>step(delta);
    $('steps').append(btn);
  }
  $('markHere').onclick=()=>$('capture').click();
  $('checkMedia').onclick=()=>arm(false,true);
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||active()||!ready()||
       $('catalog').open||$('guide').open||e.target.isContentEditable||e.target.closest('input,textarea,select,summary,iframe'))return;
    if(e.code==='Space'&&!e.target.closest('button')){
      if(!e.repeat)$('play').click();
    }else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      step((e.shiftKey?0.1:1)*(e.key==='ArrowLeft'?-1:1));
    }else if(e.code==='KeyM')$('capture').click();
    else return;
    e.preventDefault();
  });

  window.updateControls=()=>{
    const manual=type==='web',has=ready(),box=$('checklist');
    $('fine').hidden=!has;
    $('checkMedia').disabled=active()||!has;
    $('capture').disabled=active()||!has;
    let text,kind='';
    if(active()){
      text=$('message').textContent;
    }else if($('message').classList.contains('warn')&&$('state').textContent==='未预约'&&document.activeElement===$('checkMedia')){
      text=$('message').textContent;
      kind='warn';
    }else if(!manual&&!has){
      text=type==='none'?'先选择影片或载入网址。':$('message').textContent;
    }else{
      try{
        const p=compute();
        const first=Math.min(p.vs,!manual&&aReady?p.as:Infinity);
        if(p.t<=Date.now())throw Error('目标时间已过，请重新设置。');
        if(first<=Date.now()&&!p.allowCatchup)throw Error('起播时间已过，请调整目标时间。');
        text=(manual?'手动播放 ':'自动起播 ')+stamp(p.vs);
        kind='ready';
      }catch(e){text=e.message;kind='warn'}
    }
    if(box.textContent!==text)box.textContent=text;
    if(box.className!==kind)box.className=kind;
  };
  render();
})();
