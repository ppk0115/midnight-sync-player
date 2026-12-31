'use strict';
(()=>{
  // Times are relative to these specific Bilibili edits.
  const items=[
    ['了不起的盖茨比','盖茨比在烟花前举杯','BV1Hg3JzqEE1',45,59],
    ['流浪地球','刘培强的新年祝福特写','BV1Bc411k75K',3,82],
    ['老友记','倒数结束，老友们相拥','BV1Uu4m1N7HE',60,122],
    ['罗小黑战记 · 新春剪辑','新春画框里，小黑和伙伴探头','BV1tV411i7ms',59,131],
    ['复仇者联盟 4：终局之战','钢铁侠响指后的闪白','BV1jz421Q7nY',146.7,401],
    ['武林外传 · 拜年剪辑','同福客栈众人庆祝新年','BV18a4y1z71P',30,42],
    ['狂飙 · 饺子剪辑','安欣递来的那盒饺子','BV1Nd4y1H7Ce',169.3,199],
    ['阿甘正传','跨年派对，彩纸飘落','BV18d4y187gZ',22,31],
    ['指环王','夏尔夜空的烟花','BV1na41147Ph',35,106]
  ];
  const title=$('cueTitle'),dialog=$('catalog');
  items.forEach(([name,scene],i)=>{
    title.add(new Option(name,i));
    const entry=new Option(name,i);entry.dataset.scene=scene;$('easyChoice').add(entry);
  });
  const current=()=>items[title.selectedIndex];
  window.matchClip=u=>{
    if(!/(^|\.)bilibili\.com$/i.test(u.hostname)||(u.searchParams.get('p')||'1')!=='1')return;
    const id=u.pathname.match(/^\/video\/(BV[\w]{10})\/?$/)?.[1];
    const i=items.findIndex(row=>row[2]===id);
    if(i<0)return;
    const [name,scene,,mark,duration]=items[i];
    $('easyChoice').value=title.value=String(i);
    $('shortClip').checked=true;$('clipRow').hidden=false;
    $('mark').value=fmt(mark);
    $('mark').dispatchEvent(new Event('input'));
    if(document.body.classList.contains('inside'))remote.prepare(id,duration);
    say(name+' · '+scene+'。已设好播放位置，全屏可选。');
    render();
  };
  function choose(){
    const [,scene,id,mark,duration]=current();
    pill('scene',scene);
    pill('cueTime','B 站 · '+fmt(duration,false)+' · '+id);
    pill('cueStart','从 '+fmt(Math.max(0,mark-10))+' 播放 → '+fmt(mark)+' 到达卡点');
  }
  title.onchange=choose;
  $('pickCue').onclick=()=>{
    if(active())return;
    choose();
    pill('cueHelp',window.desktopCue?'选好后自动准备片段。等待就绪，再点「预约播放」。':'网页版使用 B 站播放器，需手动定位和播放。');
    dialog.showModal();
  };
  $('dismissCatalog').onclick=()=>dialog.close();
  function apply(online){
    if(active())return;
    dialog.close();
    const [name,scene,id,mark]=current();
    if(online){
      document.querySelector('[data-tab=network]').click();
      $('mode').value=window.desktopCue?'inside':'auto';
      $('url').value='https://www.bilibili.com/video/'+id+'/';
      $('loadUrl').click();
      return;
    }
    $('clipRow').hidden=false;
    $('shortClip').checked=true;
    $('mark').value=fmt(mark);
    $('mark').dispatchEvent(new Event('input'));
    say(name+' · '+scene+'。请先核对画面，使用相同剪辑。');
    render();
  }
  $('onlineCue').onclick=()=>apply(true);
  $('localCue').onclick=()=>apply(false);
})();
