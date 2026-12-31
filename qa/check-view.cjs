const {_electron}=require('playwright-core');
(async()=>{
 const app=await _electron.launch({executablePath:process.env.CUE_EXE,args:['--user-data-dir='+require('fs').mkdtempSync(require('path').join(require('os').tmpdir(),'check-cue-')),...(process.env.CUE_EXE?[]:['.'])]});
 try{
 const p=await app.firstWindow();await p.click('#proMode');
 await p.click('#pickCue');await p.click('#onlineCue');
 await p.waitForTimeout(6800);
 console.log(await p.innerText('#accessNote'));
 await p.click('#connectVideo',{timeout:4500});
 await p.waitForFunction(()=>document.querySelector('#mediaStatus').innerText.includes('可控制'),null,{timeout:8500});
 await p.evaluate(()=>document.querySelector('#target').value=dateField(Date.now()+16900));
 await p.click('#arm');
 await p.waitForFunction(()=>document.querySelector('#state').innerText==='放映结束',null,{timeout:26500});
 console.log(await p.innerText('#message'),await p.innerText('#result'));
 const out=await app.evaluate(async({BrowserWindow})=>{
 const win=BrowserWindow.getAllWindows()[0],clip=win.contentView.children[0],wc=clip.children[0].webContents;
 const img=await wc.capturePage();

 return [clip.getBounds(),wc.getTitle(),wc.getZoomFactor(),img.resize({width:540}).toDataURL()]
 });require('fs').writeFileSync('qa/embedded.png',Buffer.from(out.pop().split(',')[1],'base64'));console.log(out);
 }finally{await app.close()}
})();
