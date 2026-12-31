const {_electron}=require('playwright-core');
(async()=>{
 const app=await _electron.launch({executablePath:process.env.CUE_EXE,args:['--user-data-dir='+require('fs').mkdtempSync(require('path').join(require('os').tmpdir(),'check-cue-')),...(process.env.CUE_EXE?[]:['.'])]});
 try{
 const p=await app.firstWindow();await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setContentSize(1152,640));
 const assert=require('node:assert/strict');
 await p.screenshot({path:'qa/welcome.png',scale:'css'});
 await p.click('#tryGatsby');
 await p.waitForFunction(()=>plan?.rehearsal===true,null,{timeout:25000});
 await p.waitForFunction(()=>!active()&&$('state').innerText==='试播结束',null,{timeout:16000});
 assert((await p.innerText('#nextStep')).includes('还没预约'));
 assert.equal(await p.inputValue('#easyChoice'),'0');
 await p.evaluate(()=>{$('target').value=dateField(Date.now()+4500);render()});
 await p.waitForSelector('#reschedule');
 assert(await p.isDisabled('#arm'));
 await p.click('#proMode');
 await p.click('#reschedule');
 assert(await p.isEnabled('#arm'));
 await p.click('#simpleMode');
 assert.equal(await p.inputValue('#easyChoice'),'0');

 console.log(await p.innerText('#accessNote'),await p.evaluate(()=>[document.body.scrollHeight,document.querySelector('.right').scrollHeight,document.querySelector('.right').clientHeight]));
 await p.screenshot({path:'qa/easy-web.png',scale:'css'});


 await p.evaluate(()=>document.querySelector('#target').value=dateField(Date.now()+16900));
 await p.evaluate(()=>render());await p.click('#arm',{timeout:4000});
 await p.waitForFunction(()=>document.querySelector('#state').innerText==='放映结束',null,{timeout:26500});
 console.log(await p.innerText('#message'),await p.innerText('#result'));
 const out=await app.evaluate(async({BrowserWindow})=>{
 const win=BrowserWindow.getAllWindows()[0],clip=win.contentView.children[0],wc=clip.children[0].webContents;
 const img=await wc.capturePage();

 return [clip.getBounds(),wc.getTitle(),wc.getZoomFactor(),img.resize({width:540}).toDataURL()]
 });require('fs').writeFileSync('qa/embedded.png',Buffer.from(out.pop().split(',')[1],'base64'));console.log(out);
 }finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{})}
})();
