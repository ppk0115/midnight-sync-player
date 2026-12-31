const {_electron}=require('playwright-core'),assert=require('node:assert/strict'),path=require('path'),fs=require('fs');
(async()=>{
 const app=await _electron.launch({executablePath:process.env.CUE_EXE,args:['--mute-audio','--user-data-dir='+fs.mkdtempSync(path.join(require('os').tmpdir(),'cue-fs-')),...(process.env.CUE_EXE?[]:['.'])]});
 try{
 const p=await app.firstWindow(); p.setDefaultTimeout(6000);
 const win=()=>app.evaluate(({BrowserWindow})=>{let w=BrowserWindow.getAllWindows()[0];return [w.isFullScreen(),w.getBounds(),w.contentView.children[0]?.getBounds()]});
 const load=async()=>{await p.selectOption('#easyChoice','0');await p.waitForFunction(()=>$('mediaStatus').innerText.includes('bilibili'));await p.waitForTimeout(1400)};
 const enter=async()=>{await p.click('#fullscreen');await p.waitForFunction(()=>!!document.fullscreenElement);await p.waitForTimeout(400)};
 const info=()=>p.evaluate(()=>[document.fullscreenElement?.id,...Array.from(document.querySelectorAll('button')).filter(b=>b.getClientRects().length&&document.fullscreenElement?.contains(b)).map(b=>b.id)]);
 if(process.env.WINDOWED){
   await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.unmaximize();w.setBounds({x:36,y:42,width:1024,height:650})});
   await p.waitForTimeout(450);
 }
 const orig=await win();console.log('original',orig);
 await p.click('#proMode');await p.click('#demo');await enter();
 if(process.env.REPRO){
 console.log('local',await info());await p.evaluate(()=>document.exitFullscreen());await p.click('#simpleMode');await load();await enter(); console.log('Bili',await info(),await win());return;
 }
 const restored=async()=>{
   await p.waitForFunction(()=>!document.fullscreenElement&&!document.body.classList.contains('guestFull'));
   await p.waitForTimeout(450);
   const current=await win();console.log('restored',current);
   assert.equal(current[0],false);assert.deepEqual(current[1],orig[1]);
 };
 await p.click('#exitScreen');await restored();
 await enter();await p.keyboard.press('Escape');await restored();
 await p.click('#simpleMode');await load();await enter();
 assert((await win())[2].y>=50);
 await p.click('#exitScreen');await restored();
 const guest=async cmd=>app.evaluate(async({BrowserWindow},cmd)=>{
   const wc=BrowserWindow.getAllWindows()[0].contentView.children[0].children[0].webContents;
   wc.focus();
   if(cmd==='escape'){wc.sendInputEvent({type:'keyDown',keyCode:'Escape'});wc.sendInputEvent({type:'keyUp',keyCode:'Escape'});return}
   return wc.executeJavaScript(cmd,true);
 },cmd);
 await enter();await guest('escape');await restored();
 await guest('document.documentElement.requestFullscreen()');
 await p.waitForSelector('#exitScreen');await p.waitForTimeout(400);
 console.log('guest full',await win());
 assert((await win())[2].y>=50);
 await p.click('#exitScreen');await restored();
 assert(await guest('!document.fullscreenElement'));
 await guest('document.documentElement.requestFullscreen()');
 await p.waitForSelector('#exitScreen');await p.waitForTimeout(350);
 await guest('escape');await restored();
 assert(await guest('!document.fullscreenElement'));
 console.log('PASS');
 }finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{})}
})()
