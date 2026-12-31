const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desktopCue',{
  exitScreen:()=>ipcRenderer.send('cue:exit-screen'),
  screenEvent:fn=>ipcRenderer.on('cue:screen',(_,event)=>fn(event)),
  video:(action,id,value)=>ipcRenderer.invoke('cue:video',action,id,value),
  embed:url=>ipcRenderer.send('cue:embed',url),
  layout:rect=>ipcRenderer.send('cue:layout',rect),
  nav:cmd=>ipcRenderer.send('cue:nav',cmd),
  status:fn=>ipcRenderer.on('cue:status',(_,msg)=>fn(msg)),
  open:url=>ipcRenderer.send('cue:open',url),
  close:()=>ipcRenderer.send('cue:close'),
  awake:on=>ipcRenderer.send('cue:awake',on)
});
