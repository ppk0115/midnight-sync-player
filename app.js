'use strict';
const $=id=>document.getElementById(id);
const v=$('video'), a=$('bgm');
let type='none', sourceGen=0, vBlob=null, aBlob=null, yt=null, ytReady=false, ytState=-1, ytTimer=null, aReady=false, plan=null, busy=false, wake=null, lastMessage='', audioName='', videoName='', resultShown=false;
const configIds=['easyChoice','easyFile','shortClip','webBack','webReload','pickCue','standalone','retry','checkMedia','markHere','mode','unload','videoFile','audioFile','url','loadUrl','mark','capture','target','nye','minute','startAt','offset','catchup','bgmMode','audioMark','audioCapture','loopAudio','removeBgm','demo','play','seek','previewAudio','audioSeek'];
function say(msg,kind=''){if(msg!==lastMessage){$('message').textContent=msg;lastMessage=msg}$('message').className='notice'+(kind?' '+kind:'')}
function pill(id,msg){$(id).textContent=msg}
function p2(x){return String(x).padStart(2,'0')}
function fmt(sec,ms=true){if(!Number.isFinite(sec))return '--:--';let n=Math.max(0,Math.round(sec*1000));let h=Math.floor(n/3600000),m=Math.floor(n/60000)%60,s=Math.floor(n/1000)%60;return (h?p2(h)+':':'')+p2(m)+':'+p2(s)+(ms?'.'+String(n%1000).padStart(3,'0'):'')}
function parse(s){s=String(s).trim();if(!/^\d+(?::\d{1,2}){0,2}(?:\.\d{1,3})?$/.test(s))return NaN;let parts=s.split(':').map(Number);if(parts.length>1&&parts.slice(1).some(n=>n>=60))return NaN;return parts.reduce((n,x)=>n*60+x,0)}
function stamp(t){if(!Number.isFinite(t))return '--';let d=new Date(t);return p2(d.getMonth()+1)+'/'+p2(d.getDate())+' '+p2(d.getHours())+':'+p2(d.getMinutes())+':'+p2(d.getSeconds())+(d.getMilliseconds()?'.'+String(d.getMilliseconds()).padStart(3,'0'):'')}
function dateField(t){let d=new Date(t);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())+'T'+p2(d.getHours())+':'+p2(d.getMinutes())+':'+p2(d.getSeconds())}
function duration(){if(type==='remote')return remote.state?.d??NaN;try{return type==='youtube'?(ytReady?yt.getDuration():NaN):type==='native'?v.duration:NaN}catch{return NaN}}
function position(){if(type==='remote')return remote.state?.t??0;try{return type==='youtube'?(ytReady?yt.getCurrentTime():0):type==='native'?v.currentTime:0}catch{return 0}}
function isPlaying(){if(type==='remote')return remote.state?.playing;return type==='youtube'?ytState===1:type==='native'&&!v.paused&&!v.ended}
function stopVideo(){if(type==='remote')return remote.send('pause').catch(()=>{});if(type==='youtube'){try{if(ytReady)yt.pauseVideo()}catch{}}else v.pause()}
function playVideo(){if(type==='remote')return remote.send('play');if(type==='youtube'){if(!ytReady)return Promise.reject(Error('嵌入播放器尚未就绪'));try{yt.playVideo();return Promise.resolve()}catch(e){return Promise.reject(e)}}return v.play()}
function seekVideo(n){n=Math.max(0,Math.min(n,Math.max(0,duration()-.02)));if(type==='remote'){remote.send('seek',n).catch(()=>{})}else if(type==='youtube'){if(ytReady)yt.seekTo(n,true)}else if(type==='native'&&Number.isFinite(n))v.currentTime=n}
function volume(){if(type==='remote')remote.send('volume',+$('videoVol').value/100).catch(()=>{});v.volume=+$('videoVol').value/100;a.volume=+$('bgmVol').value/100;if(ytReady){try{yt.setVolume(+$('videoVol').value);if(+$('videoVol').value===0)yt.mute();else yt.unMute()}catch{}}$('videoVal').textContent=$('videoVol').value+'%';$('bgmVal').textContent=$('bgmVol').value+'%'}
function ready(){let d=duration();return Number.isFinite(d)&&d>0&&(type==='remote'||(type==='youtube'?ytReady:v.readyState>=1))}
function active(){return busy||!!plan}
function setLocks(on){
  window.desktopCue?.awake(on);
  document.querySelectorAll('#steps button').forEach(button=>button.disabled=on);
if(!on)$('cueOverlay').hidden=true;configIds.forEach(id=>{$(id).disabled=on});$("loopAudio").disabled=on||$("bgmMode").value==="align";document.querySelectorAll('.tab').forEach(b=>b.disabled=on);$('arm').disabled=on;$('rehearse').disabled=on;$('cancel').disabled=!on}
function clearWake(){if(wake){wake.release().catch(()=>{});wake=null}}
async function keepAwake(){if(!navigator.wakeLock||document.hidden)return;try{let lock=await navigator.wakeLock.request('screen');if(!active())lock.release();else wake=lock}catch{}}
function resetPlan(msg='已取消自动卡点。',stop=true){if(stop){stopVideo();a.pause()}if(type==='native')v.playbackRate=1;a.playbackRate=1;plan=null;busy=false;setLocks(false);clearWake();pill('state','未预约');say(msg);render()}
function fail(msg){resetPlan(msg);say(msg,'warn')}
function clearMedia(){if(active())return false;stopVideo();stream?.destroy();stream=null;resetSourceUI();sourceGen++;clearTimeout(ytTimer);ytReady=false;ytState=-1;if(yt){try{yt.destroy()}catch{}yt=null}$('ytWrap').hidden=true;$('ytWrap').innerHTML='<div id="ytPlayer"></div>';v.removeAttribute('src');v.load();if(vBlob){URL.revokeObjectURL(vBlob);vBlob=null}type='none';$('empty').hidden=false;v.hidden=false;pill('mediaStatus','待载入');$('result').hidden=true;return true}
let stream;
function nativeSource(url,name,blob=false,hls=false){if(!clearMedia())return;type='native';if(blob)vBlob=url;videoName=name;if(blob||url==='demo.mp4')$('filename').textContent=name;pill('mediaStatus','载入中');say('正在读取视频信息…');if(hls&&!v.canPlayType('application/vnd.apple.mpegurl')){
  if(window.Hls?.isSupported()){
    const client=stream=new Hls({autoStartLoad:false});
    const rejectStream=msg=>{
      if(client!==stream)return;
      client.destroy();stream=null;v.removeAttribute('src');v.load();
      $('retry').hidden=false;pill('mediaStatus','HLS 不可用');fail(msg);
    };
    client.on(Hls.Events.ERROR,(_,data)=>{
      if(data.fatal)rejectStream('HLS 加载失败，请检查地址、跨域许可和编码。');
    });
    client.on(Hls.Events.MANIFEST_PARSED,()=>client.startLoad());
    client.on(Hls.Events.LEVEL_LOADED,(_,data)=>{
      if(data.details.live)rejectStream('直播无法设置固定卡点，请使用 HLS 点播地址。');
    });
    client.loadSource(url);client.attachMedia(v);
  }else say('此浏览器不支持 HLS 播放。','warn');
}else{v.src=url;v.load()}
v.hidden=false;$('empty').hidden=true}
function chooseFile(file){if(!file||active())return;if(file.type&&!file.type.startsWith('video/')&&!/\.(mp4|webm|mov|mkv|m4v)$/i.test(file.name)){say('请选择视频文件。','warn');return}nativeSource(URL.createObjectURL(file),file.name,true)}
$('videoFile').addEventListener('change',e=>{chooseFile(e.target.files[0]);e.target.value=''});
$('drop').addEventListener('dragover',e=>{e.preventDefault();if(!active())$('drop').classList.add('drag')});
$('drop').addEventListener('dragleave',()=>$('drop').classList.remove('drag'));
$('drop').addEventListener('drop',e=>{e.preventDefault();$('drop').classList.remove('drag');chooseFile(e.dataTransfer.files[0])});
v.addEventListener('loadedmetadata',()=>{if(type!=='native')return;if(!Number.isFinite(v.duration)||v.duration<=0){pill('mediaStatus','不支持直播');say('无法确定影片时长。请载入可定位的点播视频。','warn');return}pill('mediaStatus','已就绪');say('影片已载入，可拖动进度选择卡点。');volume();render()});
v.addEventListener('error',()=>{if(type!=='native')return;$('retry').hidden=$('sourceTools').hidden;pill('mediaStatus','载入失败');let msg='视频无法播放：地址可能过期、禁止嵌入或编码不受支持。请选择可直接播放的授权点播链接或本地 MP4。';if(active())fail(msg);else say(msg,'warn')});
v.addEventListener('waiting',()=>{if(plan&&plan.vStarted)say('影片缓冲中，卡点精度可能受影响。','warn')});
v.addEventListener('ended',()=>{if(plan&&!plan.hit){fail('影片在目标时刻前结束了，请检查卡点。')}else if(plan){finish() }});
let apiPromise=null;
function youtubeId(u){const host=u.hostname.toLowerCase();let id='';if(host==='youtu.be')id=u.pathname.split('/')[1];if(['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com','youtube-nocookie.com'].includes(host)){id=u.searchParams.get('v')||(/^\/(embed|shorts)\//.test(u.pathname)?u.pathname.split('/')[2]:'')}return /^[\w-]{11}$/.test(id||'')?id:''}
function getYT(){if(window.YT&&YT.Player)return Promise.resolve();if(apiPromise)return apiPromise;apiPromise=new Promise((resolve,reject)=>{let timer=setTimeout(()=>{apiPromise=null;reject(Error('YouTube 接口加载超时'))},15000);window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);resolve()};let s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=()=>{clearTimeout(timer);apiPromise=null;s.remove();reject(Error('无法访问 YouTube 官方嵌入接口'))};document.head.append(s)});return apiPromise}
async function openYT(id){if(location.protocol==='file:'){openWeb(new URL("https://www.youtube.com/embed/"+id));say('已尝试手动嵌入，YouTube 自动卡点需要 HTTP(S) 页面。请双击 start.cmd 启动本地服务后重试；直链和本地视频无需启动服务。','warn');return}if(!clearMedia())return;let gen=sourceGen;type='youtube';v.hidden=true;$('empty').hidden=true;$('ytWrap').hidden=false;pill('mediaStatus','正在连接');say('正在加载 YouTube 官方播放器。');try{await getYT();if(gen!==sourceGen)return;yt=new YT.Player('ytPlayer',{videoId:id,playerVars:{origin:location.origin,playsinline:1,controls:1,rel:0},events:{onReady:e=>{if(gen!==sourceGen)return;ytReady=true;try{let f=e.target.getIframe();f.setAttribute('allow','autoplay; encrypted-media; picture-in-picture; fullscreen');f.setAttribute('referrerpolicy','strict-origin-when-cross-origin');e.target.cueVideoById(id)}catch{}volume();pill('mediaStatus','已连接');say('嵌入已连接。请先手动播放几秒，确认可播且取得影片时长，再暂停设卡点。')},onStateChange:e=>{if(gen!==sourceGen)return;ytState=e.data;if(e.data===1&&!active())say('正在预览。可暂停并取当前帧。');if(e.data===0&&plan){if(!plan.hit)fail('嵌入影片提前结束，卡点未完成。');else finish()}},onError:e=>{if(gen!==sourceGen)return;ytReady=false;let msg='YouTube 嵌入无法播放（错误 '+e.data+'），可能不允许嵌入、地域受限或缺少有效来源。';pill('mediaStatus','嵌入失败');if(active())fail(msg);else say(msg,'warn')},onAutoplayBlocked:()=>{if(gen!==sourceGen)return;let s='浏览器阻止了嵌入自动播放。请先在播放器中点击播放，再重新启动。';if(active())fail(s);else say(s,'warn')}}});ytTimer=setTimeout(()=>{if(gen===sourceGen&&!ytReady){pill('mediaStatus','连接超时');say('官方播放器未就绪，请检查网络或换一个允许嵌入的地址。','warn')}},20000)}catch(e){if(gen===sourceGen){pill('mediaStatus','连接失败');say(e.message,'warn')}}}
const defaultHint=$('actionHint').textContent;
function resetSourceUI(){
  document.body.classList.remove('inside');
  $('insideTools').hidden=true;
  $('clipRow').hidden=true;$('shortClip').checked=false;
  $('easyChoice').value='';
  pill('easyScene','');
  remote.reset();
  window.desktopCue?.close();
  $('retry').hidden=$('standalone').hidden=true;
  $('bringBack').hidden=true;
  $('fullscreen').hidden=false;
  $('webHint').textContent='在网页内控制播放和音量。若空白或拒绝连接，请打开原网页。仅在信任的网站输入信息。';

  $('webFrame')?.remove();
  document.querySelector('.controls').append($('fullscreen'));
  document.body.classList.remove('web');
  $('sourceTools').hidden=$('webHint').hidden=$('urlError').hidden=true;
  $('original').removeAttribute('href');
  $('filename').textContent='MP4 / WebM / 浏览器支持的格式';
  $('arm').textContent='启动自动卡点';
  $('cancel').textContent='取消预约';
  $('actionHint').textContent=defaultHint;
  $('videoStart').previousElementSibling.textContent='自动起播';
  pill('state','未预约');
}
function embedAddress(u){
  const path=u.pathname, host=u.hostname;
  if(/(^|\.)bilibili\.com$/.test(host)){
    const match=path.match(/^\/video\/(BV[\da-zA-Z]{10}|av\d+)(?:\/|$)/i);
    if(match){
      const key=/^av/i.test(match[1])?'aid='+match[1].slice(2):'bvid='+match[1];
      const part=u.searchParams.get('p');
      return new URL('https://player.bilibili.com/player.html?autoplay=0&'+key+'&p='+(/^[1-9]\d*$/.test(part)?part:1));
    }
  }
  const clip=path.match(/^\/(\d+)\/?$/);
  if(clip&&/^(www\.)?vimeo\.com$/.test(host)&&!u.search)
    return new URL('https://player.vimeo.com/video/'+clip[1]);
  return u;
}
if(window.desktopCue){
  $('insideMode').hidden=$('insideMode').disabled=false;
  $('webBack').onclick=()=>desktopCue.nav('back');
  $('webReload').onclick=()=>desktopCue.nav('reload');
  desktopCue.status(msg=>{if(document.body.classList.contains('inside'))pill('mediaStatus',msg)});
  const syncView=()=>{
    if(!document.body.classList.contains('inside'))return;
    const r=$('stage').getBoundingClientRect();
    const inset=$('cueOverlay').hidden&&!document.fullscreenElement&&!document.body.classList.contains('guestFull')?1:52;
    desktopCue.layout(document.querySelector('dialog[open]')?null:[r.left+1,r.top+inset,r.width-2,r.height-inset-1]);
  };
  const watcher=new ResizeObserver(syncView);
  for(const el of [$('stage'),document.body,document.querySelector('.theater .section-head')])watcher.observe(el);
  const observer=new MutationObserver(syncView);
  for(const el of document.querySelectorAll('dialog,#cueOverlay'))observer.observe(el,{attributes:true,attributeFilter:['hidden','open']});
  for(const name of ['scroll','resize','fullscreenchange'])window.addEventListener(name,syncView,true);
  window.syncView=syncView;
}
function openWeb(u,external=false){
  if(!clearMedia())return;
  type='web';
  a.pause();
  v.hidden=$('empty').hidden=true;
  document.body.classList.add('web');
  if(external){
    $('bringBack').hidden=false;
    $('fullscreen').hidden=true;
    $('webHint').textContent='在独立窗口中操作网页。请保留本窗口查看倒计时。';
    $('bringBack').onclick=()=>window.desktopCue.open(u.href);
    $('bringBack').click();
  }else{
  if(window.desktopCue){
    document.body.classList.add('inside');
    $('insideTools').hidden=false;
    $('webHint').textContent='在上方网页中播放。可后退、刷新或全屏，切换到独立窗口会重新加载。';
    desktopCue.embed(u.href);
    requestAnimationFrame(window.syncView);
  }else{
  const frame=document.createElement('iframe');
  frame.id='webFrame';
  frame.title='嵌入网页 · '+u.hostname;
  frame.sandbox='allow-scripts allow-same-origin allow-forms allow-popups allow-presentation';
  frame.allow='fullscreen; picture-in-picture; encrypted-media';
  frame.referrerPolicy='strict-origin-when-cross-origin';
  frame.src=u.href;
  $('stage').append(frame);
  }
  }
  $('webHint').hidden=false;
  $('sourceTools').append($('fullscreen'));
  $('videoStart').previousElementSibling.textContent='手动起播';
  $('arm').textContent='启动手动播放提醒';
  $('cancel').textContent='取消提醒';
  $('actionHint').textContent='先将网页视频暂停在起播位置。保持本页可见，倒计时结束时手动播放。网页模式不联动背景音乐。';
  pill('mediaStatus','网页 · 手动播放');
  say('输入想对准的影片时间，启动提醒后按提示手动播放。');
  render();
}
function parseAddress(value){
  let raw=value.trim();
  const match=raw.match(/https?:\/\/[^\s<>"'，。！？【】]+/i);
  if(match&&!/^[a-z][\w+.-]*:/i.test(raw))raw=match[0];
  else if(match&&match.index===0)raw=match[0];
  if(/^\/\//.test(raw))raw='https:'+raw;
  if(/^(?:[\w-]+\.)+[\w-]+(?::\d+)?(?:[/?#]|$)/.test(raw))raw='https://'+raw;
  const u=new URL(raw);
  if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw Error();
  if(u.origin===location.origin&&['/','/index.html',location.pathname].includes(u.pathname))throw Error();
  return u;
}
$('loadUrl').onclick=()=>{
  if(active())return;
  let u;
  try{u=parseAddress($('url').value)}
  catch{
    $('urlError').hidden=false;
    pill('urlError','请输入有效的 HTTP(S) 网址，请勿包含账号或密码。');
    $('url').focus();
    return;
  }
  const mode=$('mode').value,id=youtubeId(u);
  if(mode==='hls'||mode==='media'||(mode==='auto'&&/\.(mp4|webm|m4v|og[gv]|mov|m3u8)$/i.test(u.pathname)))
    nativeSource(u.href,'网络视频 · '+u.hostname,false,mode==='hls'||/\.m3u8$/i.test(u.pathname));
  else if(mode==='external'&&window.desktopCue)openWeb(u,true);
  else if(window.desktopCue)openWeb(u);
  else if(mode==='auto'&&id)openYT(id);
  else openWeb(mode==='web'?u:embedAddress(u));
  $('original').href=u.href;
  $('original').textContent='打开原网页 · '+u.hostname+' ↗';
  $('sourceTools').hidden=false;
  $('standalone').hidden=!window.desktopCue||mode==='external';
  $('standalone').onclick=()=>{
    if(active())return;
    $('url').value=u.href;
    $('mode').value='external';
    $('loadUrl').click();
  };
  $('retry').onclick=()=>{
    if(active())return;
    $('url').value=u.href;
    $('mode').value=mode;
    $('loadUrl').click();
  };
  if(type==='web')window.matchClip?.(u);
  if(innerWidth<850)document.querySelector('.theater').scrollIntoView({block:'start'});
};
$('url').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('loadUrl').click()};
$('url').oninput=()=>{$('urlError').hidden=true};
$('unload').onclick=()=>{
  if(clearMedia()){say('已关闭网络来源。');render()}
};
document.querySelectorAll('.tab').forEach(b=>{b.onclick=()=>{if(active())return;document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));$('localPane').hidden=b.dataset.tab!=='local';$('networkPane').hidden=b.dataset.tab!=='network'}});
$('demo').onclick=()=>{nativeSource('demo.mp4','原创测试影片 · 20 秒');$('mark').value='00:00:10.000';render()};
$('play').onclick=()=>{if(!ready()||active()){if(!ready())say('请先加载可播放的视频。','warn');return}if(isPlaying())stopVideo();else playVideo().catch(e=>say('无法播放：'+e.message,'warn'))};
$('seek').oninput=()=>{if(ready()&&!active())seekVideo(+$('seek').value)};
$('capture').onclick=()=>{if(ready()&&!active()){stopVideo();$('mark').value=fmt(position());render()}};
async function leaveScreen(){
  if(document.fullscreenElement){
    try{await document.exitFullscreen()}catch{}
  }
  window.desktopCue?.exitScreen();
}
$('exitScreen').onclick=leaveScreen;
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&(document.fullscreenElement||document.body.classList.contains('guestFull')))leaveScreen();
},true);
window.desktopCue?.screenEvent(event=>{
  if(event==='escape'){leaveScreen();return}
  document.body.classList.toggle('guestFull',event==='guest');
  requestAnimationFrame(()=>window.syncView?.());
});
document.addEventListener('fullscreenchange',()=>{
  if(document.fullscreenElement===$('stage'))$('exitScreen').focus({preventScroll:true});
  requestAnimationFrame(()=>window.syncView?.());
});
$('fullscreen').onclick=()=>{const el=$('stage');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else if(el.requestFullscreen)el.requestFullscreen().catch(()=>say('浏览器不允许全屏。','warn'));else if(type==='native'&&v.webkitEnterFullscreen)v.webkitEnterFullscreen()};
function nextNewYear(){let n=new Date();return +new Date(n.getFullYear()+1,0,1,0,0,0)}
$('nye').onclick=()=>{$('target').value=dateField(nextNewYear());render()};
$('minute').onclick=()=>{$('target').value=dateField(Math.ceil((Date.now()+60000)/1000)*1000);render()};
const year=String(new Date(nextNewYear()).getFullYear());
pill('yearLabel',year);
document.querySelector('.year span').textContent=year.slice(2);
$('target').value=dateField(nextNewYear());$('help').onclick=()=>$('guide').showModal();$('closeHelp').onclick=()=>$('guide').close();
function clearAudio(){a.pause();aReady=false;a.removeAttribute('src');a.load();if(aBlob){URL.revokeObjectURL(aBlob);aBlob=null}$('audioName').textContent='本地音频 · 不上传';$('audioOptions').hidden=true;$('removeBgm').hidden=true;audioName='';render()}
$('audioFile').onchange=e=>{let f=e.target.files[0];e.target.value='';if(!f||active())return;clearAudio();aBlob=URL.createObjectURL(f);audioName=f.name;$('audioName').textContent=f.name+' · 读取中';$('removeBgm').hidden=false;a.src=aBlob;a.load()};
a.addEventListener('loadedmetadata',()=>{aReady=Number.isFinite(a.duration)&&a.duration>0;if(aReady){$('audioName').textContent=audioName+' · '+fmt(a.duration,false);$('audioOptions').hidden=false;volume();render()}else say('音乐时长未知，请更换音频。','warn')});
a.addEventListener('error',()=>{if(!aBlob)return;aReady=false;if(type==='web')return;if(plan||busy)fail('BGM 无法播放，请更换本地音频。');else say('音乐格式不受浏览器支持，请选择 MP3、WAV 等。','warn')});
$('removeBgm').onclick=()=>{if(!active())clearAudio()};$('bgmMode').onchange=()=>{$('audioMarkRow').hidden=$('bgmMode').value!=='align';$('loopAudio').disabled=active()||$('bgmMode').value==='align';render()};
$('previewAudio').onclick=()=>{if(aReady&&!active()){if(!a.paused)a.pause();else{a.loop=false;a.play().catch(e=>say('音乐试听失败：'+e.message,'warn'))}}};
$('audioCapture').onclick=()=>{if(aReady&&!active()){a.pause();$('audioMark').value=fmt(a.currentTime);render()}};
$('audioSeek').oninput=()=>{if(aReady&&!active())a.currentTime=+$('audioSeek').value};
$('videoVol').oninput=$('bgmVol').oninput=volume;
for(const id of ['mark','target','startAt','offset','catchup','audioMark','loopAudio'])$(id).addEventListener('input',render);
function clipStart(m){return $('shortClip').checked?Math.max(0,m-10):0}
$('shortClip').onchange=render;
function compute(rehearsal=false){
if(type==='web'){
  const m=parse($('mark').value),t=+new Date($('target').value);
  if(!Number.isFinite(m)||m>t/1000)throw Error('请填写有效的影片时间，例如 01:30。');
  if(!Number.isFinite(t))throw Error('请填写目标时刻。');
  const s=clipStart(m);return {manual:true,t,s,vs:t-(m-s)*1000,vStarted:false};
}
let now=Date.now(),m=parse($('mark').value),s=$('shortClip').checked?clipStart(m):document.body.classList.contains('easy')?0:parse($('startAt').value),t=+new Date($('target').value),d=duration(),offset=document.body.classList.contains('easy')?0:Number($('offset').value);if(!Number.isFinite(m)||!Number.isFinite(s)||s<0||m<s)throw Error('卡点必须是有效的时间，且不能早于起播位置。');if(m-s+offset/1000<0)throw Error('起播补偿会让影片在目标时刻之后才开始，请减小延后量。');if(!Number.isFinite(offset)||Math.abs(offset)>3000)throw Error('起播补偿限制为 ±3000 毫秒。');if(ready()&&(m>=d-.03||s>=d))throw Error('卡点必须在影片时长内，不能放在片尾之后。');if(rehearsal){t=Math.ceil((now+10000)/1000)*1000;s=Math.max(s,m-5)}if(!Number.isFinite(t))throw Error('请填写有效的现实目标时间。');let vs=t-(m-s)*1000-offset,am=0,as=NaN,align=$('bgmMode').value==='align',loop=$('loopAudio').checked&&!align;if(aReady){if(align){am=parse($('audioMark').value);if(!Number.isFinite(am)||am<0||am>=a.duration)throw Error('音乐卡点须位于音乐时长内。');as=t-am*1000}else as=vs}if(rehearsal&&aReady&&align){/* Keep the full alignment math; a long BGM may need a rehearsal seek. */}return {t,m,s,vs,as,am,align,loop,offset,rehearsal,allowCatchup:rehearsal||(!document.body.classList.contains('easy')&&$('catchup').checked),vStarted:false,aStarted:false,hit:false,playRequestedAt:0,measure:null,waitWarning:false,gen:sourceGen}}
function formPlan(){try{return compute(false)}catch{return null}}
function count(ms){let n=Math.max(0,Math.ceil(ms/1000)),h=Math.floor(n/3600),m=Math.floor(n/60)%60,s=n%60;return p2(h)+':'+p2(m)+':'+p2(s)}
function render(){
if(!$('clipRow').hidden){
  const manual=type==='web',m=parse($('mark').value);
  const tip=manual?'手动拖到 '+fmt(clipStart(m))+' 暂停，倒计时结束时播放，结束后自行暂停。':
    $('shortClip').checked?'自动从 '+fmt(clipStart(m))+' 起播，覆盖高级起播位置。':'使用高级设置中的起播位置。';
  if($('clipHint').textContent!==tip)pill('clipHint',tip);
}
window.updateControls?.();window.updateLayout?.();let now=Date.now(),p=plan||formPlan(),pos=position(),dur=duration(),has=ready();$('clock').textContent='本机时钟 '+new Date(now).toLocaleTimeString('zh-CN',{hour12:false});$('position').textContent=fmt(pos);$('duration').textContent=fmt(dur,false);$('play').textContent=isPlaying()?'Ⅱ 暂停':'▶ 播放';if(has){$('seek').max=dur;$('seek').value=pos;$('trackFill').style.width=Math.max(0,Math.min(100,pos/dur*100))+'%';let m=parse($('mark').value);$('markPin').style.display=Number.isFinite(m)&&m<=dur?'block':'none';$('markPin').style.left=Math.max(0,Math.min(100,m/dur*100))+'%';if(type==='youtube'&&ytReady)pill('mediaStatus','已就绪')}else{$('trackFill').style.width='0';$('markPin').style.display='none'}$('trackLabel').textContent='卡点 '+fmt(parse($('mark').value),true);$('audioTime').textContent=fmt(a.currentTime);if(aReady){$('audioSeek').max=a.duration;$('audioSeek').value=a.currentTime}if(p){$('targetView').textContent=stamp(p.t);$('videoStart').textContent=stamp(p.vs);$('audioStart').textContent=aReady?stamp(p.as):'未添加';let before=plan&&!plan.vStarted&&now<p.vs;$('countLabel').textContent=plan&&plan.hit?'已到达目标时刻':before?(p.manual?'距离手动播放':'距离影片自动起播'):plan?.rehearsal?'试播：距离卡点':'距离目标时刻';$('countdown').textContent=count((before?p.vs:p.t)-now)}else{$('targetView').textContent='--';$('videoStart').textContent='--';$('audioStart').textContent=aReady?'--':'未添加';$('countdown').textContent='--:--:--'}}
function boundSeek(el,n){if(Number.isFinite(el.duration)&&el.duration>0)el.currentTime=Math.max(0,Math.min(n,el.duration-.02))}
function waitSeek(el,n){bounded: {try{boundSeek(el,n)}catch{return Promise.reject(Error('无法定位媒体时间'))}}if(!el.seeking)return Promise.resolve();return new Promise((resolve,reject)=>{let timer=setTimeout(()=>{el.removeEventListener('seeked',done);reject(Error('定位媒体超时，请检查缓冲或视频格式'))},5000);function done(){clearTimeout(timer);resolve()}el.addEventListener('seeked',done,{once:true})})}
function waitForYTPlaying(ms=4000){return new Promise((resolve,reject)=>{let t=Date.now(),i=setInterval(()=>{if(ytState===1){clearInterval(i);resolve()}else if(Date.now()-t>ms){clearInterval(i);reject(Error('嵌入未能开始播放，请先在官方播放器中点击播放'))}},80)})}
let armToken=0;
async function arm(rehearsal=false,checkOnly=false){if(active()||remote.checking||remote.preparing)return;
if(type==='web'){
  try{
    const p=compute();
    if(p.vs<Date.now()+1000)throw Error('手动起播时间已过或太近，请将目标时刻往后调。');
    plan=p;setLocks(true);keepAwake();
    document.querySelector('.theater').scrollIntoView({block:'start'});
    $('cueOverlay').hidden=false;pill('state','等待手动播放');
    say('请将视频暂停在 '+fmt(p.s)+'，倒计时归零时手动播放。');render();
  }catch(e){say(e.message,'warn')}
  return;
}
if(!ready()){say('请先加载可定位的点播视频，再启动。','warn');return}if(aBlob&&!aReady){say('背景音乐还未载入，请稍等或移除。','warn');return}let p;try{p=compute(checkOnly||rehearsal);let now=Date.now();if(p.t<now+2500)throw Error('目标时间太近或已过去，请重新设置。');if(!p.allowCatchup&&(p.vs<now+1800||(aReady&&p.as<now+1800)))throw Error('自动起播时间已过或过于接近。请调整起播位置、目标时刻，或开启迟到补位。')}catch(e){say(e.message,'warn');return}
let token=++armToken;busy=true;setLocks(true);$('result').hidden=true;resultShown=false;pill('state','准备媒体');say('正在检查播放权限与缓冲，确认后进入待机。');keepAwake();
try{volume();if(type==='native')v.playbackRate=1;a.playbackRate=1;a.loop=false;
// Initiate both media play() calls immediately from the user's click to unlock autoplay.
const tasks=[playVideo()];if(type==='youtube')tasks.push(waitForYTPlaying());if(aReady)tasks.push(a.play());let deadline;
try{
  await Promise.race([Promise.all(tasks),new Promise((_,reject)=>{
    deadline=setTimeout(()=>reject(Error('播放准备超时，请检查网络并重试')),12000);
  })]);
}finally{clearTimeout(deadline)}
if(token!==armToken||!busy)return;stopVideo();a.pause();
if(type==='native')await waitSeek(v,p.s);else if(type==='remote')await remote.send('seek',p.s);else seekVideo(p.s);if(token!==armToken||!busy)return;if(aReady)await waitSeek(a,0);if(token!==armToken||!busy)return;
if(checkOnly){
  if(type==='native'&&v.readyState<2)throw Error('定位后还没有可播放的画面，请等待缓冲后重试。');
  resetPlan(type!=='youtube'?'播放和定位检查通过，已暂停在演练起点。':'播放器已响应，定位效果请通过演练确认。');
  pill('state','已检查');
  return;
}
if(rehearsal){p=compute(true)}else if(p.t<=Date.now()+500)throw Error('媒体准备耗时太久，目标时间已接近。');if(!p.allowCatchup&&(p.vs<Date.now()||(aReady&&p.as<Date.now())))throw Error('准备期间起播时间已过，请调整时间或开启补位。');
plan=p;busy=false;pill('state',rehearsal?'准备试播':'已预约');if(innerWidth<850)document.querySelector('.theater').scrollIntoView({block:'start'});say('已就绪。请不要切走页面，保持设备时钟正确、屏幕常亮。','good');render()
}catch(e){if(token===armToken&&busy)fail('启动失败：'+(e.message||e)+ '。请手动播放验证后重试。')}}
$('arm').onclick=()=>arm(false);$('rehearse').onclick=()=>arm(true);$('cancel').onclick=()=>{armToken++;resetPlan(type==='web'?'已取消提醒，网页播放不受影响。':undefined)};
function startV(p,now){if(type==='remote'&&remote.state?.rate!==1){fail('请恢复网页正常倍速后再试。');return}p.vStarted=true;p.playRequestedAt=now;let late=(now-p.vs)/1000;if(late>.12){if(!p.allowCatchup&&late>1){fail('影片错过起播时间，请重新布置或开启补位。');return};seekVideo(p.s+late)}else if(Math.abs(position()-p.s)>.25)seekVideo(p.s);playVideo().catch(e=>{if(plan===p)fail('自动播放失败：'+e.message)});pill('state','放映中');say('已经发出起播指令，正在对准目标时刻。','good')}
function startA(p,now){p.aStarted=true;let elapsed=Math.max(0,(now-p.as)/1000);a.loop=p.loop;if(p.loop)elapsed%=a.duration;if(elapsed>=a.duration)return;boundSeek(a,elapsed);a.play().catch(e=>{if(plan===p)fail('音乐自动播放失败：'+e.message)})}
function measure(p,now){let pos=position();const error=(pos-p.m)*1000-(now-p.t);let audioError=null;if(aReady&&p.align)audioError=(a.currentTime-p.am)*1000-(now-p.t);return {error,audioError,position:pos,delay:now-p.t}}
function hit(p,now){$('cueOverlay').hidden=true;p.hit=true;p.measure=measure(p,now);if(type==='native')v.playbackRate=1;a.playbackRate=1;pill('state',p.rehearsal?'试播完成':'目标已到达');let measured=p.measure;let acc=Math.abs(measured.error);$('result').textContent='卡点实测（播放器报告值）：影片 '+(measured.error>=0?'+':'')+Math.round(measured.error)+' ms（正值提前）'+(measured.audioError!==null?'；BGM '+(measured.audioError>=0?'+':'')+Math.round(measured.audioError)+' ms':'')+'。此值不等于屏幕/扬声器物理输出延迟。';$('result').hidden=false;resultShown=true;say(acc<250?'已抵达目标时刻，影片继续播放。':'已到目标时刻，但影片偏差较大。建议检查网络缓冲、设备休眠，或调节起播补偿。',acc<250?'good':'warn');if(p.rehearsal){setTimeout(()=>{if(plan===p)finish(true)},1500)}}
function finish(preserve=true){if(!plan)return;let hit=plan.hit,wasRehearsal=plan.rehearsal;stopVideo();a.pause();if(type==='native')v.playbackRate=1;a.playbackRate=1;plan=null;busy=false;setLocks(false);clearWake();pill('state',hit?(wasRehearsal?'试播结束':'放映结束'):'未完成');if(!preserve)$('result').hidden=true;if(hit&&wasRehearsal)say('试播结束，还没有预约。确认目标时间后，点「预约播放」。','good');render()}
let lastRender=0;
function tick(){let p=plan,now=Date.now();
if(!p&&!isPlaying()&&a.paused&&Math.floor(now/1000)===lastRender)return;
lastRender=Math.floor(now/1000);
if(p&&!p.manual&&p.hit&&!p.rehearsal&&$('shortClip').checked&&now>=p.t+5000){
  finish();say('片段放映结束，已暂停。');return;
}
if(p&&!p.manual){
  $('cueOverlay').hidden=p.hit;
  $('cueOverlay').classList.remove('now');
  const label=now<p.vs?'自动起播 '+count(p.vs-now):'距目标 '+count(p.t-now);
  if($('cueOverlay').textContent!==label)pill('cueOverlay',label);
}
if(p?.manual){
  $('cueOverlay').classList.toggle('now',now>=p.vs);
  const cue=now<p.vs?'手动播放倒计时 '+count(p.vs-now):now<p.vs+2000?'现在点击播放':'距目标 '+count(p.t-now);
  if($('cueOverlay').textContent!==cue)pill('cueOverlay',cue);
  if(now>=p.vs&&!p.vStarted){
    p.vStarted=true;
    pill('state','请立即播放');
    say('现在请在网页中点击播放！','good');
  }
  if(now>=Math.max(p.t,p.vs+1500)){
    resetPlan(p.t===p.vs?'现在请点击播放！':'已到目标时刻，网页播放进度请自行确认。',false);
    pill('state','提醒结束');
  }
  render();return;
}
if(p){if(!p.vStarted&&now>=p.vs)startV(p,now);if(plan===p&&aReady&&!p.aStarted&&now>=p.as)startA(p,now);if(plan===p&&p.vStarted&&!p.hit){let remaining=p.t-now,expected=p.s+(now-p.vs)/1000;let err=position()-expected;if(now-p.playRequestedAt>2500&&!isPlaying()&&!(type==='native'&&v.ended)){if(!p.waitWarning){p.waitWarning=true;say('播放器尚未稳定播放，可能存在缓冲或广告，无法保证准点。','warn')}}if(type==='native'&&isPlaying()&&remaining>500&&now-p.playRequestedAt>600){if(Math.abs(err)>.65&&remaining>2500&&p.allowCatchup){seekVideo(expected)}else v.playbackRate=Math.abs(err)>.09?Math.max(.97,Math.min(1.03,1-err*.04)):1}if(now>=p.t){if(type==='remote'&&(!isPlaying()||remote.state.waiting||Date.now()-remote.last>500))fail('目标时刻网页未稳定播放，无法确认偏差。');else hit(p,now)}}}render()}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active())say('页面已进入后台，浏览器可能限制定时器。请立即回到页面。','warn');else if(active())keepAwake()});
window.addEventListener('beforeunload',e=>{if(active()){e.preventDefault();e.returnValue=''}});for(const media of [v,a]){
  for(const event of ['pause','seeked','emptied','play'])media.addEventListener(event,render);
}
setInterval(tick,50);volume();render();
