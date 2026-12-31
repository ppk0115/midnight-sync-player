'use strict';
const remote=(()=>{
  const button=$('connectVideo'),panel=$('webAccess');
  let detectedAt=0,state=null,last=0,checking=false,version=0,inFlight=false;
  let pending=null,expected=null,preview=false;
  function prepare(bv,duration){
    expected={bv,duration};
    pending=Date.now()+15500;
    panel.hidden=false;
    pill('accessNote','正在载入片段，请稍候…');
  }
  const matches=next=>next&&expected&&next.bv===expected.bv&&Math.abs(next.d-expected.duration)<1.1;
  const inside=()=>document.body.classList.contains('inside');
  function reset(){
    pending=null;expected=null;preview=false;version++;state=null;if(checking)$('arm').disabled=active();checking=false;panel.hidden=true;
    button.hidden=true;button.disabled=false;
  }
  function manual(message){
    if(type==='remote'){
      if(active()){armToken++;resetPlan(message,false);a.pause()}
      type='web';
      document.body.classList.add('web');
      $('videoStart').previousElementSibling.textContent='手动起播';
      pill('arm','启动手动播放提醒');pill('cancel','取消提醒');
      pill('mediaStatus','网页 · 手动播放');
      pill('actionHint','从起播位置手动播放，网页模式不联动背景音乐。');
      $('result').hidden=true;
    }
    reset();say(message,'warn');render();
  }
  async function call(action,id,value=0){
    let timer;
    try{
      return await Promise.race([desktopCue.video(action,id,value),new Promise(resolve=>{
        timer=setTimeout(()=>resolve(null),action==='check'?13500:5500);
      })]);
    }catch{return null}finally{clearTimeout(timer)}
  }
  async function send(action,value=0){
    const gen=version,id=state?.id;
    const next=await call(action,id,value);
    if(gen!==version)throw Error('播放器已切换');
    if(!next||next.id!==id||(action==='play'&&!next.playing)){
      manual('网页控制失效，已停止自动计划。请检查网页并手动播放。');
      throw Error('网页播放器未响应');
    }
    state=next;last=Date.now();
    return next;
  }
  async function poll(){
    if(!inside()||checking||inFlight)return;
    const gen=version;
    inFlight=true;
    try{
      const next=await call('read','');
      if(gen!==version||!inside()||checking)return;
      if(type==='remote'){
        if(!next||(expected&&!matches(next))||next.id!==state.id||Math.abs(next.d-state.d)>1||next.rate!==1){
          manual('视频已切换或控制条件发生变化，已退出自动卡点。请重新确认片段。');return;
        }
        if(next.ended&&plan){
          if(plan.hit)finish();else fail('网页视频提前结束。');
        }
      }
      if(next?.id!==state?.id)detectedAt=Date.now();
      const settling=next&&type==='web'&&Date.now()-detectedAt<2200;
      state=next;last=Date.now();
      panel.hidden=false;
      button.hidden=!next;
      const tooShort=type==='web'&&next&&next.d<=parse($('mark').value);
      button.disabled=active()||!!tooShort||!!settling;
      if(pending){
        button.hidden=true;
        if(Date.now()>pending){
          pending=null;preview=false;
          say('未能自动确认片段。请检查登录或广告，看到所选视频后再点确认。','warn');
        }else{
          if(matches(next)&&!settling&&!next.waiting&&!active()&&!tooShort){
            button.hidden=false;button.disabled=false;
            await button.onclick();
          }else{
            const label=next&&!matches(next)?'正在等待所选片段，若有广告请等它播完。':'正在准备视频，无需手动播放。';
            if($('accessNote').textContent!==label)pill('accessNote',label);
          }
          return;
        }
      }
      const note=!next?'尚未找到唯一可定位的普通视频，可使用手动提醒。':
        tooShort?'视频仅 '+fmt(next.d,false)+'，短于卡点。请等片段开始或调整卡点。':settling?'正在等待播放器就绪…':type==='remote'?(next.waiting?'网页缓冲中':'已连接 · 网页视频'):'检测到视频 '+fmt(next.d,false)+' · 请确认广告已结束';
      if($('accessNote').textContent!==note)pill('accessNote',note);
      const label=type==='remote'?'切回手动提醒':'确认片段，检测控制';
      if(button.textContent!==label)button.textContent=label;
    }finally{inFlight=false}
  }
  button.onclick=async()=>{
    if(active()||checking||!state)return;
    if(type==='remote'){manual('已切换到手动提醒。');return}
    pending=null;
    if(expected&&!matches(state)){say('当前播放内容和所选片段不一致，请等待广告结束或重新选片。','warn');return}
    const gen=++version,id=state.id;
    checking=true;render();button.disabled=true;$('arm').disabled=true;
    pill('accessNote','正在短暂播放并测试定位…');
    let next=await call('check',id);
    if(gen!==version)return;
    if(next&&expected&&matches(next)&&$('shortClip').checked){
      const start=clipStart(parse($('mark').value));
      if(Number.isFinite(start)&&start<next.d)next=await call('seek',id,start);
    }
    if(gen!==version)return;
    checking=false;button.disabled=false;$('arm').disabled=active();
    if(active()||!inside())return;
    if(!next||next.id!==id||(expected&&!matches(next))){
      manual('控制检测失败。请确认片段可播放、使用正常倍速，再重试。');return;
    }
    state=next;last=Date.now();type='remote';
    document.body.classList.remove('web');
    pill('arm','启动自动卡点');pill('cancel','取消计划');
    pill('mediaStatus','网页 · 可控制');
    pill('actionHint',defaultHint);
    $('videoStart').previousElementSibling.textContent='自动起播';
    say(expected?'片段已准备好。确认时间后点「预约播放」，不用全屏。':'已连接。选好画面后，试播或预约播放。','good');
    pill('connectVideo','切回手动提醒');
    pill('accessNote','已连接 · 网页视频');
    volume();render();window.syncView();
    if(preview){preview=false;await arm(true)}
  };
  async function loop(){
    try{await poll()}finally{setTimeout(loop,type==='remote'?(active()||state?.playing?70:250):700)}
  }
  if(window.desktopCue)loop();
  return {reset,send,prepare,preview(){if(pending)preview=true},get preparing(){return !!pending},get checking(){return checking},get state(){return state},get last(){return last}};
})();
