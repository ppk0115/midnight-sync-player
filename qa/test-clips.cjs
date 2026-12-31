const {_electron}=require('playwright-core'),fs=require('fs'),path=require('path');
(async()=>{
 const app=await _electron.launch({executablePath:process.env.CUE_EXE||path.resolve('dist/MidnightCue-v0.9/MidnightCue.exe'),args:['--mute-audio','--user-data-dir='+fs.mkdtempSync(path.join(require('os').tmpdir(),'clips-'))]});
 const p=await app.firstWindow();await p.click('#proMode');p.setDefaultTimeout(12000);
 const state=()=>p.evaluate(()=>({msg:$('message').innerText,note:$('accessNote').innerText,state:$('state').innerText,status:$('mediaStatus').innerText}));
 async function read(shot){
 return app.evaluate(async({BrowserWindow},shot)=>{
 const wc=BrowserWindow.getAllWindows()[0].contentView.children[0].children[0].webContents;
 const vid=await wc.executeJavaScript("(()=>{const v=document.querySelector('video');return v&&{pos:v.currentTime,paused:v.paused,duration:v.duration,now:Date.now()}})()");
 if(shot&&vid)vid.image=(await wc.capturePage()).resize({width:480}).toDataURL();
 return vid;
 },shot)}
 try{
 for(const arg of process.argv.slice(2)){
 const [i,bv,m]=arg.split(':');let r={i};
 try{
 await p.click('#pickCue');await p.selectOption('#cueTitle',i);await p.click('#onlineCue');
 if(bv){await p.fill('#url','https://www.bilibili.com/video/'+bv+'/');await p.click('#loadUrl');await p.fill('#mark',m);await p.evaluate(()=>{$('shortClip').checked=true})}
 r.url=await p.inputValue('#url');r.mark=await p.evaluate(()=>parse($('mark').value));
 if(bv){await p.waitForSelector('#connectVideo',{timeout:18000});await p.click('#connectVideo',{timeout:18000});}
 await p.waitForFunction(()=>type==='remote',null,{timeout:14000});
 r.t=await p.evaluate(()=>{ $('target').value=dateField(Date.now()+Math.min(parse($('mark').value),10)*1000+6500);return +new Date($('target').value)});
 await p.click('#arm');
 await p.waitForFunction(()=>!!plan||!busy);
 r.start=await read(false);
 if(!await p.evaluate(()=>!!plan))throw Error('arm');
 await p.evaluate(()=>window.scrollTo(0,0));await p.waitForFunction(()=>plan?.hit||!plan,null,{timeout:21000,polling:20});
 r.hit=await read(true);
 if(r.hit?.image){fs.writeFileSync('qa/frame-'+arg.replaceAll(':','-')+'.png',Buffer.from(r.hit.image.split(',')[1],'base64'));delete r.hit.image}
 r.error=await p.evaluate(()=>plan?.measure?.error);
 await p.waitForFunction(()=>!plan,null,{timeout:7500});await p.waitForTimeout(500);
 r.end=await read(false);
 r.ok=!!(r.start.paused&&Math.abs(r.start.pos-Math.max(0,r.mark-10))<.4&&!r.hit.paused&&Math.abs(r.error)<250&&r.end.paused&&Math.abs(r.end.pos-r.mark-5)<.5);
 }catch(e){r.err=e.message.slice(0,100)}
 r.ui=await state();console.log(i,r.ok,r.error,r.err,r.ui.msg);fs.writeFileSync('qa/clip-'+arg.replaceAll(':','-')+'.json',JSON.stringify(r,null,2));
 if(await p.isEnabled('#cancel'))await p.click('#cancel');
 if(await p.isVisible('#unload'))await p.click('#unload');
 }
 }finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}
})()
