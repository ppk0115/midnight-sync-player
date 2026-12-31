const {app,BrowserWindow,View,WebContentsView,ipcMain,powerSaveBlocker,session}=require('electron');
const probe=require('./probe.cjs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const entry=pathToFileURL(path.join(__dirname,'index.html')).href;
let main,viewer,blocker;
function allowed(url){
  try{
    const u=new URL(url);
    return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;
  }catch{return false}
}
function trusted(event){
  return main&&!main.isDestroyed()&&event.senderFrame===main.webContents.mainFrame&&event.senderFrame.url===entry;
}
function awake(on){
  if(on&&blocker===undefined)blocker=powerSaveBlocker.start('prevent-display-sleep');
  if(!on&&blocker!==undefined){powerSaveBlocker.stop(blocker);blocker=undefined}
}
let clip,embedded,guestFull=false;
function notifyScreen(value){
  if(main&&!main.isDestroyed())main.webContents.send('cue:screen',value);
}
function escapeKey(event,input){
  if(input.type==='keyDown'&&input.key==='Escape'&&(guestFull||main.isFullScreen())){
    event.preventDefault();
    notifyScreen('escape');
  }
}
async function exitScreen(){
  if(guestFull&&embedded){
    try{await embedded.webContents.executeJavaScriptInIsolatedWorld(1004,[{code:'document.fullscreenElement ? document.exitFullscreen() : undefined'}])}catch{}
  }
  guestFull=false;
  if(main&&!main.isDestroyed()){
    if(main.isFullScreen())main.setFullScreen(false);
    notifyScreen('normal');
  }
}
function closeEmbedded(){
  if(!embedded)return;
  const wc=embedded.webContents;
  if(!main.isDestroyed())main.contentView.removeChildView(clip);
  clip=embedded=null;
  if(!wc.isDestroyed())wc.close({waitForBeforeUnload:false});
}
function layout(rect){
  if(!embedded)return;
  if(!rect)return clip.setVisible(false);
  const [width,height]=main.getContentSize();
  const z=main.webContents.getZoomFactor();
  const [x,y,w,h]=rect.map(v=>Math.round(v*z));
  const left=Math.max(x,0),top=Math.max(y,0);
  const cw=Math.min(width,x+w)-left,ch=Math.min(height,y+h)-top;
  if(cw<=0||ch<=0)return clip.setVisible(false);
  clip.setBounds({x:left,y:top,width:cw,height:ch});
  embedded.setBounds({x:x-left,y:y-top,width:w,height:h});
  fit(embedded);
  clip.setVisible(true);
}
function fit(view){
  const width=view.getBounds().width;
  if(width>0)view.webContents.setZoomFactor(Math.min(1,Math.max(.4,width/1280)));
}
function embed(url){
  if(!allowed(url))return;
  closeEmbedded();
  clip=new View();
  clip.setVisible(false);
  embedded=new WebContentsView({webPreferences:{partition:'cue-web',sandbox:true,nodeIntegration:false,contextIsolation:true}});
  clip.addChildView(embedded);
  main.contentView.addChildView(clip);
  const wc=embedded.webContents;
  wc.on('before-input-event',escapeKey);
  wc.on('enter-html-full-screen',()=>{
    if(embedded?.webContents!==wc)return;
    guestFull=true;notifyScreen('guest');
  });
  wc.on('leave-html-full-screen',()=>{
    if(embedded?.webContents!==wc)return;
    guestFull=false;notifyScreen('normal');
  });
  function status(msg){
    if(embedded?.webContents===wc&&!main.isDestroyed())main.webContents.send('cue:status',msg);
  }
  wc.setWindowOpenHandler(({url})=>{
    if(allowed(url))wc.loadURL(url).catch(()=>{});
    return {action:'deny'};
  });
  for(const name of ['will-navigate','will-redirect'])wc.on(name,(e,url)=>{if(!allowed(url))e.preventDefault()});
  wc.on('dom-ready',()=>{if(embedded?.webContents===wc)fit(embedded)});
  wc.on('did-navigate',(_,url)=>status(new URL(url).hostname+' · 手动播放'));
  wc.on('did-fail-load',(_,code,desc,url,top)=>{if(top&&code!==-3)status('加载失败 · 请刷新')});
  wc.on('render-process-gone',()=>status('网页已退出 · 请重新载入'));
  wc.loadURL(url).catch(()=>{});
}
function closeViewer(){closeEmbedded();if(viewer&&!viewer.isDestroyed())viewer.destroy()}
function showPage(url){
  if(!allowed(url))return;
  if(viewer&&viewer.initialURL===url){viewer.restore();viewer.show();viewer.focus();return}
  closeViewer();
  const win=new BrowserWindow({width:1050,height:740,autoHideMenuBar:true,
    webPreferences:{partition:'cue-web',sandbox:true,nodeIntegration:false,contextIsolation:true}});
  viewer=win;
  win.initialURL=url;
  win.on('closed',()=>{if(viewer===win)viewer=null});
  const wc=win.webContents;
  wc.on('before-input-event',(event,input)=>{
    if(input.type!=='keyDown'||input.key!=='Escape'||!win.isFullScreen())return;
    event.preventDefault();
    wc.executeJavaScriptInIsolatedWorld(1004,[{code:'document.fullscreenElement ? document.exitFullscreen() : undefined'}])
      .catch(()=>{}).finally(()=>{if(!win.isDestroyed()&&win.isFullScreen())win.setFullScreen(false)});
  });
  wc.setWindowOpenHandler(({url})=>{
    if(allowed(url))wc.loadURL(url).catch(()=>{});
    return {action:'deny'};
  });
  for(const event of ['will-navigate','will-redirect'])wc.on(event,(e,url)=>{if(!allowed(url))e.preventDefault()});
  win.on('page-title-updated',e=>e.preventDefault());
  wc.on('did-navigate',(_,url)=>win.setTitle('零时放映 · '+new URL(url).origin));
  wc.on('did-fail-load',(_,code,desc,url,top)=>{
    if(top&&code!==-3)win.setTitle('网页加载失败 · '+desc+' · Ctrl+R 重试');
  });
  wc.loadURL(url).catch(()=>{});
}
app.whenReady().then(()=>{
  for(const s of [session.defaultSession,session.fromPartition('cue-web')]){
    s.setPermissionRequestHandler((wc,permission,callback)=>callback(permission==='fullscreen'));
    s.setPermissionCheckHandler((wc,permission)=>permission==='fullscreen');
    s.on('will-download',e=>e.preventDefault());
  }
  main=new BrowserWindow({width:1380,height:940,autoHideMenuBar:true,
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,sandbox:true,
      nodeIntegration:false,backgroundThrottling:false}});
  main.webContents.on('before-input-event',escapeKey);
  ipcMain.on('cue:exit-screen',e=>{if(trusted(e))exitScreen()});
  main.webContents.on('will-navigate',e=>e.preventDefault());
  main.webContents.setWindowOpenHandler(({url})=>{
    if(allowed(url))showPage(url);
    return {action:'deny'};
  });
  ipcMain.handle('cue:video',async(e,action,id,value)=>{
    if(!trusted(e)||!embedded||!['read','check','play','pause','seek','volume'].includes(action))return null;
    if(typeof id!=='string'||id.length>64||!Number.isFinite(value))return null;
    const wc=embedded.webContents;
    if(!allowed(wc.getURL()))return null;
    const code='('+probe.toString()+')(...'+JSON.stringify([action,id,value])+')';
    try{
      const state=await wc.executeJavaScriptInIsolatedWorld(1004,[{code}]);
      return embedded?.webContents===wc?state:null;
    }catch{return null}
  });
  ipcMain.on('cue:embed',(e,url)=>{if(trusted(e))embed(url)});
  ipcMain.on('cue:layout',(e,r)=>{if(trusted(e)&&(!r||(Array.isArray(r)&&r.length===4&&r.every(v=>Number.isFinite(v)&&Math.abs(v)<50000))))layout(r)});
  ipcMain.on('cue:nav',(e,cmd)=>{
    if(!trusted(e)||!embedded)return;
    const wc=embedded.webContents;
    if(cmd==='back'&&wc.navigationHistory.canGoBack())wc.navigationHistory.goBack();
    if(cmd==='reload')wc.reload();
  });
  ipcMain.on('cue:open',(e,url)=>{if(trusted(e))showPage(url)});
  ipcMain.on('cue:close',e=>{if(trusted(e))closeViewer()});
  ipcMain.on('cue:awake',(e,on)=>{if(trusted(e))awake(on===true)});
  main.webContents.on('did-start-navigation',(_,url,inPlace,top)=>{if(top&&!inPlace){awake(false);closeViewer()}});
  main.webContents.on('render-process-gone',()=>{awake(false);closeViewer()});
  main.on('closed',()=>{awake(false);closeViewer();app.quit()});
  main.loadURL(entry);
});
