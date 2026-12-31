'use strict';
(()=>{
  const key='midnight-cue.mode';
  const body=document.body;
  const easy=()=>body.classList.contains('easy');
  const put=(id,text)=>{if($(id).textContent!==text)pill(id,text)};
  $('mediaStatus').before($('state'));
  const empty=$('empty');
  const oldText=empty.querySelector('p').textContent;
  const oldTitle=empty.querySelector('strong').textContent;
  function mode(simple){
    body.classList.toggle('easy',simple);
    if(!simple&&!active()){$('arm').disabled=$('rehearse').disabled=false}
    $('simpleMode').setAttribute('aria-pressed',String(simple));
    $('proMode').setAttribute('aria-pressed',String(!simple));
    const access=$('webAccess');
    if(simple)$('easyAccess').append(access);
    else $('webHint').before(access);
    $('tryGatsby').hidden=!simple||!window.desktopCue;
    empty.querySelector('strong').textContent=simple?'第一次用？先看一次效果':oldTitle;
    empty.querySelector('p').textContent=simple?'在这个窗口就能看，不用全屏，也不用掐时间。':oldText;
    put('demo',simple?(window.desktopCue?'离线试播测试片':'试播测试片 · 10 秒'):'体验 20 秒测试影片');
    put('timeHeading',simple?'什么时候看到这个画面？':'设定卡点');
    if(!active()&&type==='none')say(simple?'试播不会预约。选好片段后，确认时间并点「预约播放」。':'先选文件、粘贴网址或打开 B 站片单。预设片段会自动填好播放位置。');
    render();
    window.scrollTo(0,0);
    requestAnimationFrame(()=>window.syncView?.());
  }
  for(const id of ['simpleMode','proMode'])$(id).onclick=()=>{
    const simple=id==='simpleMode';
    if(simple!==easy())mode(simple);
    try{localStorage.setItem(key,simple?'easy':'pro')}catch{}
  };
  $('tryGatsby').onclick=()=>{
    $('easyChoice').value='0';
    $('easyChoice').onchange();
    remote.preview();
  };
  $('easyFile').onclick=()=>$('videoFile').click();
  $('easyChoice').onchange=()=>{
    const value=$('easyChoice').value;
    if(value===''){if(!$('sourceTools').hidden)$('unload').click();return}
    $('cueTitle').value=value;
    $('onlineCue').click();
  };
  $('demo').addEventListener('click',()=>{
    if(!easy())return;
    const id=sourceGen;
    v.addEventListener('canplay',()=>{
      if(id===sourceGen&&easy()&&!active()&&ready())arm(true);
    },{once:true});
  });
  let suggested=60;
  $('reschedule').onclick=()=>{
    $('target').value=dateField(Math.ceil((Date.now()+suggested*1000)/1000)*1000);
    $('target').dispatchEvent(new Event('input'));
    say('目标时间已更新。确认后点「'+$('arm').textContent+'」。');
  };
  for(const id of ['minute','nye'])$(id).addEventListener('click',()=>{
    if(!active())say('目标时间已更新。确认时间后再预约。');
  });
  window.updateLayout=()=>{
    const locked=active(),manual=type==='web',has=ready(),chosen=$('easyChoice').value!=='';
    const preparing=remote.preparing||remote.checking;
    $('simpleMode').disabled=$('proMode').disabled=locked;
    body.classList.toggle('preset',chosen);
    body.classList.toggle('running',locked);
    body.classList.toggle('unloaded',type==='none');
    body.classList.toggle('preparing',preparing);
    if(chosen)put('easyScene',$('easyChoice').selectedOptions[0].dataset.scene+' · 已设好播放位置');
    else put('easyScene',type==='none'?'选中后自动载入，无需填写影片时间。':type==='native'?videoName:'已载入网络来源');
    const now=Date.now(),p=plan||formPlan(),first=p?Math.min(p.vs,!manual&&aReady?p.as:Infinity):NaN;
    const late=!locked&&p&&(p.t<now+2500||(!p.allowCatchup&&first<now+(manual?1000:1800)));
    const fix=!!late&&(manual||has)&&!preparing;
    suggested=fix?Math.max(60,Math.ceil((p.t-first)/1000)+15):60;
    $('reschedule').hidden=!fix;
    if(fix)put('reschedule',suggested===60?'把目标改到 1 分钟后':'留出播放时间，重新排期');
    body.classList.toggle('late',fix);
    const action=manual?'设置手动提醒':'预约播放';
    if(!locked){
      put('arm',action);
      put('rehearse','试播 10 秒');
      $('arm').disabled=preparing||fix||!p||(!has&&!manual)||!!(aBlob&&!aReady&&!manual);
      $('rehearse').disabled=!has||preparing;
    }
    let hint;
    if(locked){
      hint=busy?'正在准备，请稍候…':plan.manual?(plan.vStarted?'现在请点网页里的播放键。':'请先拖到 '+fmt(plan.s)+' 暂停，倒计时归零时手动播放。'):
        plan.rehearsal?'正在试播，结束后还需要预约。':plan.vStarted?'正在播放，不用操作。':'已预约，保持窗口打开即可。无需全屏，不要锁屏。';
    }else if(type==='none')hint=easy()?'先选片段，或试播一次看看效果。':'先选择文件或载入网址。';
    else if(preparing)hint='正在自动检查播放和定位，请稍候。';
    else if(!manual&&!has)hint=$('message').textContent;
    else if(!p)hint=$('checklist').textContent;
    else if(fix)hint='来不及从指定位置播放了。请重新选时间，再点「'+action+'」。';
    else if(manual)hint=body.classList.contains('inside')?'尚未连接。请确认网页已播放所选片段，再点「确认片段」。也可只设提醒。':'请先拖到 '+fmt(p.s)+' 暂停，再设提醒。到时需自己点播放。';
    else if($('state').textContent==='试播结束')hint='试播完成，还没预约。确认时间后点「预约播放」。';
    else if(chosen)hint='点「预约播放」，系统会在 '+stamp(p.vs)+' 自动开始。不用全屏。';
    else hint='拖到想要的画面，点「取当前帧」，再点「预约播放」。';
    put('nextStep',hint+(easy()&&aBlob&&!manual?' 已添加背景音乐，可在专业模式调整。':''));
    body.dataset.step=locked?'playing':type==='none'||preparing||(!manual&&!has)?'source':fix||!p?'time':'start';
  };
  let initial=true;
  try{initial=localStorage.getItem(key)!=='pro'}catch{}
  mode(initial);
})();
