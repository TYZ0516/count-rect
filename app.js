/* 數方形：流程（首頁、老師主畫面、學生端）
   老師的主畫面是裁判：所有判定（誰先搶到、8 秒超時、3 秒後公布對錯、加分）都由主畫面寫進 rooms/{code}/game。
   學生只能寫：自己的 players、buzz/{題}/{自己}（搶答）、ans/{題}/{自己}（答案，每題一次）。 */
(function(){
const R=window.Rect,S=R.Sound,$=id=>document.getElementById(id),app=$('app');
const TIMES=[60,90,120,180],BUZZ_MS=8000,JUDGE_MS=3000,PTS=10;
const rp=c=>'rooms/'+c;
let KV=localStorage,subs=[],loop=null;
function reset(){document.body.classList.remove('student');subs.forEach(f=>f());subs=[];clearInterval(loop);loop=null;const b=$('banner');if(b)b.innerHTML=''}
const isMock=new URLSearchParams(location.search).has('mock');
function link(params){const u=new URL(location.href);u.search='';u.hash='';for(const k in params)u.searchParams.set(k,params[k]);if(isMock)u.searchParams.set('mock','1');return u.toString()}
try{S.on=localStorage.getItem('cr-sound')!=='0'}catch(e){}
function soundBtn(){return`<button class="ghost snd">音效：${S.on?'開':'關'}</button>`}
document.addEventListener('click',e=>{const b=e.target.closest('.snd');if(!b)return;S.on=!S.on;try{localStorage.setItem('cr-sound',S.on?'1':'0')}catch(_){}document.querySelectorAll('.snd').forEach(x=>x.textContent='音效：'+(S.on?'開':'關'));S.ok()});

/* ---------- 共用的顯示 ---------- */
const order=PL=>Object.entries(PL||{}).sort((a,b)=>(a[1].at||0)-(b[1].at||0));
const nameOf=(PL,u)=>PL&&PL[u]?PL[u].name:'某一組';
function timerInfo(G,now){
  let ms=G.left;if(G.state==='play')ms=G.endAt-now;if(G.state==='over'&&G.why==='time')ms=0;ms=Math.max(0,ms);
  let cls='';if(ms<=0)cls='over';else if(G.state==='play'&&ms<=10000)cls='low';else if(G.state!=='play')cls='paused';
  return{ms,p:G.limit?ms/G.limit:0,cls};
}
function drawTimer(el,G,now){if(!el||!G)return;const t=timerInfo(G,now);el.style.setProperty('--p',t.p);el.className='timer '+t.cls;el.firstChild.textContent=t.ms>0?Math.ceil(t.ms/1000):'時間到';return t}
function bannerOf(G,now,PL,me){
  if(!G)return['',''];
  const nm=u=>u===me?'你們':R.esc(nameOf(PL,u));
  if(G.state==='buzz'&&G.buzz)return['',`<div><div class="who">${nm(G.buzz.uid)} 搶答！</div><div class="sec">${Math.max(0,Math.ceil((G.buzz.until-now)/1000))}</div><div class="note">8 秒內要作答</div></div>`];
  if(G.state==='judge'&&G.judge){
    const s=Math.max(1,Math.ceil((G.judge.at-now)/1000));
    const cd=G.judge.a>=0?`<div class="cd${s===1?' last':''}"><b>${s}</b></div>`:'<div class="note dots">判定中</div>';
    return['',`<div><div class="who">${nm(G.judge.uid)}的答案</div><div class="what">${G.judge.a>=0?G.judge.a+' 個':'沒有作答'}</div>${cd}</div>`];
  }
  if(G.last&&now-G.last.at<2800&&(G.state==='play'||G.state==='solved'||G.state==='over')){
    const L=G.last;
    if(L.ok)return['ok',`<div><div class="who">${nm(L.uid)}答 ${L.a} 個</div><div class="what">正確！+${PTS}</div></div>`];
    return['no',`<div><div class="who">${nm(L.uid)}${L.a>=0?'答 '+L.a+' 個':''}</div><div class="what">${L.a>=0?'答錯了':'時間到，沒有作答'}</div><div class="note">${L.uid===me?'這題不能再答，等下一題':'這一組鎖住，其他組可以繼續搶答'}</div></div>`];
  }
  return['',''];
}
let lastBanner='';
function drawBanner(G,now,PL,me){
  const[c,h]=bannerOf(G,now,PL,me),k=c+h,b=$('banner');if(k===lastBanner)return;lastBanner=k;
  if(!h){b.innerHTML='';return}
  const cur=b.firstElementChild;if(cur&&cur.className==='banner '+c)cur.innerHTML=h;else b.innerHTML=`<div class="banner ${c}">${h}</div>`;
}
function podium(PL,SC,me){
  const ts=order(PL).map(([u,p])=>({u,n:p.name,s:SC[u]||0})).sort((a,b)=>b.s-a.s);if(!ts.length)return'<p class="note">沒有組別</p>';
  const mx=Math.max(1,ts[0].s);let rk=0,prev=null;
  return ts.map((t,i)=>{if(t.s!==prev){rk=i+1;prev=t.s}return`<div class="${rk===1?'r1':''}"><span class="rk">第 ${rk} 名</span><span>${R.esc(t.n)}${t.u===me?'（你們）':''}</span><span class="bar" style="width:${Math.max(3,t.s/mx*100)}%"></span><b>${t.s}</b></div>`}).join('');
}
function teamCards(G,PL,SC,me){
  const lk=(G&&G.locked)||{},tot=order(PL).map(([u])=>SC[u]||0),mx=Math.max(0,...tot);
  return order(PL).map(([u,p])=>{
    let cls='',st='';
    const active=G&&(G.state==='buzz'&&G.buzz&&G.buzz.uid===u||G.state==='judge'&&G.judge&&G.judge.uid===u);
    if(active){cls='buzz';st='搶答中'}else if(G&&G.state==='solved'&&G.last&&G.last.uid===u){cls='won';st='答對！'}else if(lk[u]){cls='locked';st='答錯，鎖住'}
    const s=SC[u]||0;
    return`<div class="team ${cls}${s===mx&&mx>0?' lead':''}${u===me?' me':''}"><div class="nm">${R.esc(p.name)}</div><div class="sc">${s}</div><div class="st">${st}</div></div>`;
  }).join('');
}

/* ---------- 首頁 ---------- */
async function Home(msg){
  reset();const on=!!Net.mode;
  app.innerHTML=`<div class="wrap"><div class="card" style="text-align:center">
    <h1>數方形</h1><p class="sub">魔鬼的計謀 S3 小遊戲・數感練習版</p>
    ${msg?`<p class="err">${R.esc(msg)}</p>`:''}
    ${on?'':`<p class="err">${Net.error?'連線失敗：'+R.esc(Net.error):'還沒有設定 Firebase，只能用個人練習。'}</p>`}
    <div class="big-btns">
      <button class="pri" id="goHost" ${on?'':'disabled'}>老師開房（投影）</button>
      <button id="goJoin" ${on?'':'disabled'}>學生加入（一組一台）</button>
      <a href="practice.html">個人練習</a>
      <a href="practice.html#rules">怎麼玩</a>
    </div>
    <div id="resume" class="btns" style="justify-content:center"></div>
    <p class="note">${Net.mode==='mock'?'本機測試模式（?mock=1）・':''}v${window.APP_VERSION||''}・新北市立樹林高中 田育澤</p>
    ${soundBtn()}
  </div></div>`;
  if(!on)return;
  $('goHost').onclick=HostSetup;$('goJoin').onclick=()=>Join('');
  const hc=KV.getItem('cr-host'),jc=KV.getItem('cr-join');
  if(hc){const m=await Net.get(rp(hc)+'/meta');if(m&&m.hostId===Net.uid){const b=document.createElement('button');b.textContent=`回到我的房間 ${hc}`;b.onclick=()=>Host(hc);$('resume').appendChild(b)}}
  if(jc){const p=await Net.get(rp(jc)+'/players/'+Net.uid);if(p){const b=document.createElement('button');b.textContent=`回到房間 ${jc}（${p.name}）`;b.onclick=()=>Student(jc);$('resume').appendChild(b)}}
}

/* ---------- 老師：開房設定 ---------- */
function HostSetup(){
  reset();const hs={lv:1,time:90};
  app.innerHTML=`<div class="wrap"><div class="card"><h2>開房設定</h2>
    <div class="row"><label>起始難度</label><div class="chips" id="lv">${R.LV.map(L=>`<button data-l="${L.id}" class="${L.id===1?'on':''}">${L.name}<small>${L.holes?'缺格・可能目標 0':L.r+'×'+L.c}${L.neg?'・有負數':''}</small></button>`).join('')}</div></div>
    <div class="row"><label>每題時間</label><div class="seg" id="tm">${TIMES.map(t=>`<button data-t="${t}" class="${t===90?'on':''}">${t<120?t+' 秒':t/60+' 分'}</button>`).join('')}</div></div>
    <ul class="note"><li>一組一台手機。按「搶答」的組要在 8 秒內輸入答案，沒輸入算答錯。</li><li>有人搶答時，其他組不能搶。主畫面收到答案後，3 秒後公布對錯。</li><li>答對 +${PTS} 分，這題結束；答錯不扣分，但這題不能再答。</li></ul>
    <div class="btns"><button class="pri" id="open">開房</button><button id="back">回首頁</button></div><p class="err" id="e"></p></div></div>`;
  const pick=(box,attr,fn)=>$(box).onclick=e=>{const b=e.target.closest('button');if(!b)return;[...$(box).children].forEach(x=>x.classList.toggle('on',x===b));fn(+b.dataset[attr])};
  pick('lv','l',v=>hs.lv=v);pick('tm','t',v=>hs.time=v);
  $('back').onclick=()=>Home();
  $('open').onclick=async()=>{
    $('open').disabled=true;
    try{
      let code;for(let i=0;i<30;i++){const c=String(1000+R.rand(9000));if(!(await Net.get(rp(c)+'/meta'))){code=c;break}}
      if(!code)throw new Error('找不到可用的房間代碼');
      await Net.set(rp(code)+'/meta',{hostId:Net.uid,at:Net.TS});
      await Net.set(rp(code)+'/game',{state:'lobby',lv:hs.lv,limit:hs.time*1000,left:hs.time*1000,qn:0,qk:'q0'});
      KV.setItem('cr-host',code);Host(code);
    }catch(err){$('e').textContent='開房失敗：'+(err.message||err);$('open').disabled=false}
  };
}

/* ---------- 老師：主畫面（裁判） ---------- */
function Host(code){
  reset();
  const P0=rp(code);let G=null,PL={},SC={},BZ={},AN={},P=null,wq=null,shownQk=null,revQk=null,pick=null,qsub=[],prevState='',prevLast=0,lastSec=-1,lastCd='',endArm=null;
  app.innerHTML=`<div class="wrap">
    <div class="hbar"><div class="title">數方形・第 <b id="qn">0</b> 題</div>
      <span class="code">房間 <b>${code}</b></span>
      <select id="lvSel" aria-label="下一題的難度">${R.LV.map(L=>`<option value="${L.id}">${L.name}（${L.holes?'缺格':L.r+'×'+L.c}${L.neg?'・有負數':''}）</option>`).join('')}</select>
      ${soundBtn()}<button id="full">全螢幕</button></div>
    <div id="vLobby" hidden><div class="lobby">
      <div class="card" style="margin:0;text-align:center"><div class="note">學生掃描或輸入房間代碼</div><div class="bigcode">${code}</div><div class="qr" id="qr"></div><div class="url">${R.esc(link({room:code}))}</div></div>
      <div class="card" style="margin:0"><h2>已加入 <span id="nTeam">0</span> 組</h2><div class="tlist" id="tl"></div><p class="note">點 × 可以移除組別。</p>
        <div class="btns" style="margin-top:16px"><button class="pri" id="first">開始第一題</button><button id="home1">回首頁（房間保留）</button></div></div>
    </div></div>
    <div id="vPlay" hidden>
      <div class="hplay">
        <div class="bwrap" style="--bh:56vh"><div id="board"></div></div>
        <div class="side">
          <div class="tline"><div class="target"><span>目標</span><b id="tg">0</b></div><div class="timer" id="tmr"><span>0</span></div></div>
          <div class="status" id="st"></div>
          <div class="expr idle" id="ex">公布答案後，可以在盤面上拖曳給全班看加法</div>
          <div id="rv"></div>
        </div>
      </div>
      <div class="teams" id="tc"></div>
      <div class="ctrl"><button id="rev">公布答案</button><button class="pri" id="next">下一題</button><button class="ghost" id="end">結束比賽</button></div>
    </div>
    <div id="vEnd" hidden><div class="card"><h2>最終排名</h2><div class="pod" id="pod"></div>
      <div class="btns"><button class="pri" id="again">同樣組別再來一場</button><button id="close">關閉房間</button></div><p class="note">關閉房間會刪掉這個房間的資料。</p></div></div>
  </div>`;
  try{if(window.QRCode)new QRCode($('qr'),{text:link({room:code}),width:200,height:200});else $('qr').remove()}catch(e){$('qr').remove()}
  const board=R.Board($('board'),{onMove:x=>{if(!G||!G.rev||!P)return;$('ex').className='expr';$('ex').textContent=R.exprOf(P.g,x)}});
  const write=()=>{const o={};for(const k in G)if(G[k]!==null&&G[k]!==undefined)o[k]=G[k];G=o;return Net.set(P0+'/game',o)};
  const push=patch=>{G=Object.assign({},G,patch);write();render()};
  const setP=()=>{if(!G.puz){P=null;return}P={g:R.dec(G.puz.g),t:G.puz.t,src:G.qk+'|'+G.puz.g+'|'+G.puz.t};P.ans=R.answers(P.g,P.t)};
  /* 題目和搶答監聽一律跟著 G 走（Firebase 寫入時會立刻回呼，不能假設順序） */
  const sync=()=>{if(!G)return;if(G.puz){if(!P||P.src!==G.qk+'|'+G.puz.g+'|'+G.puz.t)setP()}else P=null;if(wq!==G.qk){wq=G.qk;watchQ()}};
  function startQ(){
    const pz=R.gen(R.LV[G.lv-1]),qn=(G.qn||0)+1;
    G={state:'count',lv:G.lv,limit:G.limit,left:G.limit,qn,qk:'q'+qn,puz:{g:R.enc(pz.g),t:pz.t},goAt:Net.now()+3000};
    sync();write();render();
  }
  function watchQ(){qsub.forEach(f=>f());BZ={};AN={};pick=null;if(!G||!G.qk)return;
    qsub=[Net.on(P0+'/buzz/'+G.qk,v=>{BZ=v||{}}),Net.on(P0+'/ans/'+G.qk,v=>{AN=v||{}})]}
  function onGame(v){
    if(!v){reset();KV.removeItem('cr-host');Home('房間已關閉');return}
    G=v;render();
  }
  subs.push(Net.on(P0+'/game',onGame),Net.on(P0+'/players',v=>{PL=v||{};render()}),Net.on(P0+'/scores',v=>{SC=v||{};render()}),()=>qsub.forEach(f=>f()));
  function render(){
    if(!G)return;sync();
    $('vLobby').hidden=G.state!=='lobby';$('vEnd').hidden=G.state!=='end';$('vPlay').hidden=G.state==='lobby'||G.state==='end';
    $('qn').textContent=G.qn||0;$('lvSel').value=G.lv;
    const n=order(PL).length;
    if(G.state==='lobby'){$('nTeam').textContent=n;$('tl').innerHTML=order(PL).map(([u,p])=>`<span>${R.esc(p.name)}<button data-u="${R.esc(u)}" aria-label="移除">×</button></span>`).join('');$('first').disabled=!n}
    if(G.state==='end'){$('pod').innerHTML=podium(PL,SC)}
    if(P&&shownQk!==P.src){shownQk=P.src;revQk=null;board.set(P);$('tg').textContent=P.t;$('rv').innerHTML='';$('ex').className='expr idle';$('ex').textContent='公布答案後，可以在盤面上拖曳給全班看加法'}
    if(P&&G.rev&&revQk!==G.qk){revQk=G.qk;$('rv').innerHTML='<div class="cnt"><b id="cn">0</b><span>個</span></div><ol class="list" id="rl"></ol>';R.reveal(board,P.ans,(x,i)=>{$('cn').textContent=i+1;$('rl').appendChild(R.li(P.g,x,i))},()=>S.win())}
    $('tc').innerHTML=teamCards(G,PL,SC);
    const nm=u=>R.esc(nameOf(PL,u)),lk=Object.keys(G.locked||{}).length;let st='',sc='';
    if(G.state==='count')st='準備開始…';
    else if(G.state==='play'){st='各組開始數！想好就按搶答';if(lk)st+=`（已有 ${lk} 組鎖住）`}
    else if(G.state==='buzz'){st=`${nm(G.buzz.uid)} 搶答中，其他組暫停`;sc='hot'}
    else if(G.state==='judge'){st=`${nm(G.judge.uid)} 已作答，判定中…`;sc='hot'}
    else if(G.state==='solved'){st=`${nm(G.last.uid)} 答對！答案是 ${P?P.ans.length:''} 個`;sc='good'}
    else if(G.state==='over'){st=G.why==='time'?'時間到，沒有組別答對':G.why==='all'?'所有組別都答錯了':'老師公布答案';sc='bad'}
    if((G.state==='solved'||G.state==='over')&&!G.rev)st+='。按「公布答案」看看是哪些';
    $('st').textContent=st;$('st').className='status '+sc;
    $('rev').disabled=!!G.rev||G.state==='count';
    if(prevState!==G.state){if(G.state==='buzz')S.buzz();if(G.state==='over'&&G.why!=='teacher')S.end();prevState=G.state}
    if(G.last&&G.last.at!==prevLast){prevLast=G.last.at;G.last.ok?S.win():S.bad()}
  }
  function tick(){
    if(!G)return;const now=Net.now();
    /* 心跳：每 2 秒寫一次主畫面的時間，學生端用來對時、偵測斷線 */
    if(now-hbAt>=2000){hbAt=now;Net.set(P0+'/hb',now).catch(()=>{})}
    if(G.state==='count'&&now>=G.goAt)push({state:'play',openAt:now,endAt:now+G.left});
    else if(G.state==='play'){
      const left=G.endAt-now,lk=G.locked||{},us=Object.keys(PL);
      if(left<=0)push({state:'over',left:0,why:'time'});
      else if(us.length&&us.every(u=>lk[u]))push({state:'over',left,why:'all'});
      else{
        const el=Object.entries(BZ).filter(([u,v])=>v&&v.t>=G.openAt-100&&!lk[u]&&PL[u]);
        if(el.length){if(!pick)pick=now;if(now-pick>=300){el.sort((a,b)=>a[1].t-b[1].t);pick=null;push({state:'buzz',buzz:{uid:el[0][0],until:now+BUZZ_MS},left})}}else pick=null;
        const s=Math.ceil(left/1000);if(s!==lastSec){lastSec=s;if(s<=5)S.tick()}
      }
    }
    else if(G.state==='buzz'){
      const u=G.buzz.uid,a=AN[u];
      if(a&&typeof a.a==='number')push({state:'judge',judge:{uid:u,a:a.a,at:now+JUDGE_MS}});
      else if(now>G.buzz.until+700||!PL[u])push({state:'judge',judge:{uid:u,a:-1,at:now+1200}});
    }
    else if(G.state==='judge'&&now>=G.judge.at){
      const{uid,a}=G.judge,ok=P&&a===P.ans.length;
      if(ok){Net.set(P0+'/scores/'+uid,(SC[uid]||0)+PTS);push({state:'solved',last:{uid,a,ok:true,at:now},buzz:null,judge:null})}
      else push({state:'play',locked:Object.assign({},G.locked,{[uid]:true}),last:{uid,a,ok:false,at:now},buzz:null,judge:null,openAt:now,endAt:now+G.left});
    }
    if(G.state==='judge'&&G.judge.a>=0){const s=Math.max(1,Math.ceil((G.judge.at-now)/1000)),k=G.judge.at+':'+s;if(k!==lastCd){lastCd=k;S.tense(s)}}
    if(G.state==='count'){let c=board.cover;if(!c){c=board.cover=document.createElement('div');c.className='cover';$('board').appendChild(c)}c.textContent=Math.max(1,Math.ceil((G.goAt-now)/1000))}
    else if(board.cover){board.cover.remove();board.cover=null}
    drawTimer($('tmr'),G,now);drawBanner(G,now,PL,null);
  }
  let hbAt=0;
  loop=setInterval(tick,150);
  $('tl').onclick=e=>{const b=e.target.closest('button[data-u]');if(!b)return;Net.remove(P0+'/players/'+b.dataset.u);Net.remove(P0+'/scores/'+b.dataset.u)};
  $('first').onclick=startQ;$('next').onclick=startQ;
  $('home1').onclick=()=>Home();
  $('lvSel').onchange=()=>push({lv:+$('lvSel').value});
  $('rev').onclick=()=>{const now=Net.now();if(['play','buzz','judge'].includes(G.state))push({state:'over',why:'teacher',rev:true,buzz:null,judge:null,left:G.state==='play'?Math.max(0,G.endAt-now):G.left});else push({rev:true})};
  $('end').onclick=()=>{const b=$('end');if(!endArm){b.textContent='再按一次確認結束';endArm=setTimeout(()=>{endArm=null;b.textContent='結束比賽'},3000);return}clearTimeout(endArm);endArm=null;b.textContent='結束比賽';push({state:'end',buzz:null,judge:null});S.win()};
  $('again').onclick=async()=>{await Net.remove(P0+'/scores');SC={};G={state:'lobby',lv:G.lv,limit:G.limit,left:G.limit,qn:0,qk:'q0'};P=null;shownQk=null;wq=null;write();render()};
  $('close').onclick=async()=>{reset();await Net.remove(P0);KV.removeItem('cr-host');Home()};
  $('full').onclick=()=>{try{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{})}catch(e){}};
}

/* ---------- 學生：加入 ---------- */
function Join(code,msg){
  reset();
  app.innerHTML=`<div class="stu"><div class="card" style="margin-top:8vh"><h2>加入房間</h2>
    <div class="row"><label for="jc">房間代碼</label><input id="jc" inputmode="numeric" maxlength="4" autocomplete="off" value="${R.esc(code||'')}" style="width:8em;font:700 24px Oswald"></div>
    <div class="row"><label for="jn">組名</label><input id="jn" maxlength="8" placeholder="例如：第3組" value="${R.esc(KV.getItem('cr-name')||'')}" style="flex:1"></div>
    <p class="note">一組一台手機，組名最多 8 個字。</p>
    <div class="btns"><button class="pri" id="go">加入</button><button id="back">回首頁</button></div><p class="err" id="e">${R.esc(msg||'')}</p></div></div>`;
  $('back').onclick=()=>Home();
  $('go').onclick=async()=>{
    const c=$('jc').value.trim(),n=$('jn').value.trim().replace(/\s+/g,' ').slice(0,8);
    if(!/^\d{4}$/.test(c)){$('e').textContent='房間代碼是 4 位數字';return}
    if(!n){$('e').textContent='請輸入組名';return}
    $('go').disabled=true;
    try{
      const g=await Net.get(rp(c)+'/game');if(!g){$('e').textContent='找不到這個房間';$('go').disabled=false;return}
      const pl=await Net.get(rp(c)+'/players')||{};
      if(Object.entries(pl).some(([u,p])=>u!==Net.uid&&p.name===n)){$('e').textContent='這個組名已經有人用了，換一個';$('go').disabled=false;return}
      await Net.set(rp(c)+'/players/'+Net.uid,{name:n,at:Net.TS});
      KV.setItem('cr-join',c);KV.setItem('cr-name',n);Student(c);
    }catch(err){$('e').textContent='加入失敗：'+(err.message||err);$('go').disabled=false}
  };
  $('jn').onkeydown=$('jc').onkeydown=e=>{if(e.key==='Enter')$('go').click()};
}

/* ---------- 學生：比賽畫面 ---------- */
function Student(code){
  reset();
  const P0=rp(code),me=Net.uid;let hostOff=null,hbLocal=Date.now(),lastKick=0,hidAt=0,G=null,PL={},SC={},P=null,shownQk=null,revQk=null,joined=false,sentQk=null,buzzKey=null,buzzAt=0,typed='',prevLast=0,prevState='';
  document.body.classList.add('student');
  app.innerHTML=`<div class="stu">
    <div class="conn" id="conn" hidden>連線不穩，正在重新連線…</div>
    <div class="shead"><span class="nm" id="nm"></span><span class="code">房間 <b>${code}</b></span><span class="sc" id="sc">0</span>${soundBtn()}</div>
    <div id="vLobby" class="card" hidden><h2>等待老師開始…</h2><p class="note">已加入的組別：</p><div class="tlist" id="tl"></div></div>
    <div id="vPlay" class="splay" hidden>
      <div class="stop tline"><div class="target"><span>目標</span><b id="tg">0</b></div><div class="timer" id="tmr"><span>0</span></div><div class="note" id="qn" style="margin-left:auto"></div></div>
      <div class="sboard bwrap"><div id="board"></div></div>
      <div class="srest side">
        <div class="expr idle" id="ex"></div>
        <button class="buzzbtn" id="buzz">搶答</button>
        <div class="btns"><button id="undo">復原</button><button id="clr">全部清除</button></div>
        <div id="rv"></div>
      </div>
    </div>
    <div id="vEnd" class="card" hidden><h2>最終排名</h2><div class="pod" id="pod"></div><button id="leave">回首頁</button></div>
  </div>
  <div class="pad" id="pad" hidden><div class="q">你們搶到了！一共有幾個長方形？</div><div class="timer" id="ptm" style="--tw:96px"><span>8</span></div><div class="num" id="num"></div>
    <div class="keys">${[1,2,3,4,5,6,7,8,9].map(d=>`<button data-k="${d}">${d}</button>`).join('')}<button data-k="del">⌫</button><button data-k="0">0</button><button data-k="c">清除</button><button class="pri send" data-k="ok">送出答案</button></div></div>`;
  const board=R.Board($('board'),{onMove:x=>{if(G&&G.rev&&P){$('ex').className='expr';$('ex').textContent=R.exprOf(P.g,x)}},onSelect:x=>{if(P&&G&&!G.rev&&G.state!=='count')marks.toggle(x)}});
  const marks=R.Marks(board);
  const locked=()=>!!(G&&G.locked&&G.locked[me]);
  const canBuzz=()=>G&&G.state==='play'&&!locked()&&(buzzKey!==G.qk+':'+G.openAt||Date.now()-buzzAt>1500);
  subs.push(
    Net.on(P0+'/game',v=>{if(!v){reset();KV.removeItem('cr-join');Home('老師已關閉房間');return}G=v;const src=G.puz?G.qk+'|'+G.puz.g+'|'+G.puz.t:null;if(src&&(!P||P.src!==src)){P={g:R.dec(G.puz.g),t:G.puz.t,src};P.ans=R.answers(P.g,P.t)}render()}),
    Net.on(P0+'/players',v=>{PL=v||{};if(PL[me])joined=true;else if(joined){reset();KV.removeItem('cr-join');Join(code,'你們已被老師移出房間');return}render()}),
    Net.on(P0+'/scores',v=>{SC=v||{};render()}),
    Net.on(P0+'/hb',v=>{if(typeof v==='number'){hostOff=v-Date.now();hbLocal=Date.now()}}));
  /* 用主畫面的時間來倒數（不依賴 iPad 自己的時鐘） */
  const hnow=()=>Date.now()+(hostOff!==null?hostOff:Net.offset);
  const onVis=()=>{if(document.hidden){hidAt=Date.now();return}if(hidAt&&Date.now()-hidAt>1500){lastKick=Date.now();Net.kick()}hidAt=0};
  document.addEventListener('visibilitychange',onVis);subs.push(()=>document.removeEventListener('visibilitychange',onVis));
  function render(){
    if(!G)return;
    $('nm').textContent=PL[me]?PL[me].name:'';$('sc').textContent=SC[me]||0;
    $('vLobby').hidden=G.state!=='lobby';$('vEnd').hidden=G.state!=='end';$('vPlay').hidden=G.state==='lobby'||G.state==='end';
    if(G.state==='lobby')$('tl').innerHTML=order(PL).map(([u,p])=>`<span style="padding-right:14px">${R.esc(p.name)}</span>`).join('');
    if(G.state==='end')$('pod').innerHTML=podium(PL,SC,me);
    $('qn').textContent=G.qn?`第 ${G.qn} 題`:'';
    if(P&&shownQk!==P.src){shownQk=P.src;revQk=null;typed='';board.set(P);marks.reset();$('tg').textContent=P.t;$('rv').innerHTML=''}
    if(P&&G.rev&&revQk!==G.qk){revQk=G.qk;marks.reset();$('rv').innerHTML='<div class="cnt"><b id="cn">0</b><span>個</span></div><ol class="list" id="rl"></ol>';R.reveal(board,P.ans,(x,i)=>{$('cn').textContent=i+1;$('rl').appendChild(R.li(P.g,x,i))})}
    $('undo').disabled=$('clr').disabled=!!G.rev;
    if(!(G.rev&&$('ex').className==='expr')){$('ex').className='expr idle';$('ex').textContent=G.rev?'可以拖曳看看每個長方形的加法':'自己框框看、數數看。放開會留下框線，再框一次同樣的範圍可以取消'}
    if(prevState!==G.state){if(G.state==='buzz'&&G.buzz&&G.buzz.uid===me)S.buzz();prevState=G.state}
    if(G.last&&G.last.at!==prevLast){prevLast=G.last.at;if(G.last.uid===me)G.last.ok?S.win():S.bad()}
    ui();
  }
  function ui(){
    if(!G)return;const now=hnow(),b=$('buzz'),nm=u=>u===me?'你們':nameOf(PL,u);
    let t='搶答',dis=false;
    if(G.state==='count'){t='準備…';dis=true}
    else if(G.state==='play'){if(locked()){t='這題答錯了，等下一題';dis=true}else if(!canBuzz()){t='搶答送出中…';dis=true}}
    else if(G.state==='buzz'){t=G.buzz.uid===me?'作答中':nm(G.buzz.uid)+' 搶答中…';dis=true}
    else if(G.state==='judge'){t='判定中…';dis=true}
    else if(G.state==='solved'){t=nm(G.last.uid)+'答對了';dis=true}
    else if(G.state==='over'){t='這題結束';dis=true}
    if(b.textContent!==t)b.textContent=t;b.disabled=dis;
    const showPad=G.state==='buzz'&&G.buzz&&G.buzz.uid===me&&sentQk!==G.qk;
    $('pad').hidden=!showPad;
    if(showPad){const left=Math.max(0,G.buzz.until-now),pt=$('ptm');pt.style.setProperty('--p',left/BUZZ_MS);pt.firstChild.textContent=Math.ceil(left/1000);pt.className='timer'+(left<=3000?' low':'');$('num').textContent=typed}
    if(G.state!=='lobby'&&G.state!=='end')drawTimer($('tmr'),G,now);
    /* 跟主畫面一起倒數：倒數時蓋住盤面 */
    if(G.state==='count'){let c=board.cover;if(!c){c=board.cover=document.createElement('div');c.className='cover';$('board').appendChild(c)}c.textContent=Math.max(1,Math.ceil((G.goAt-now)/1000))}
    else if(board.cover){board.cover.remove();board.cover=null}
    drawBanner(G,now,PL,me);
    /* 看門狗：超過 6 秒沒收到心跳，或畫面停在早該結束的狀態，就強制重新連線（每 5 秒最多一次） */
    const quiet=Date.now()-hbLocal>6000,
      stuck=G.state==='buzz'&&G.buzz&&now>G.buzz.until+3000||G.state==='judge'&&G.judge&&now>G.judge.at+3000||G.state==='count'&&now>G.goAt+3000;
    $('conn').hidden=!(quiet||!Net.connected);
    if((quiet||stuck)&&Date.now()-lastKick>5000){lastKick=Date.now();Net.kick()}
  }
  loop=setInterval(ui,150);
  $('buzz').onclick=()=>{if(!canBuzz())return;buzzKey=G.qk+':'+G.openAt;buzzAt=Date.now();typed='';S.tone(500,.08,'square',.08);Net.set(P0+'/buzz/'+G.qk+'/'+me,{t:Net.TS}).catch(()=>{buzzKey=null});ui()};
  $('pad').onclick=e=>{
    const b=e.target.closest('button[data-k]');if(!b||!G||G.state!=='buzz')return;const k=b.dataset.k;
    if(k==='del')typed=typed.slice(0,-1);else if(k==='c')typed='';
    else if(k==='ok'){if(!typed)return;sentQk=G.qk;Net.set(P0+'/ans/'+G.qk+'/'+me,{a:+typed,t:Net.TS}).catch(()=>{});$('pad').hidden=true}
    else if(typed.length<2)typed=(typed==='0'?'':typed)+k;
    S.tone(600,.04,'triangle',.06);ui();
  };
  $('undo').onclick=()=>marks.undo();$('clr').onclick=()=>marks.clear();
  $('leave').onclick=()=>{KV.removeItem('cr-join');Home()};
}

/* ---------- 啟動 ---------- */
(async()=>{
  await Net.init();
  if(Net.mode==='mock')KV=sessionStorage;
  const q=new URLSearchParams(location.search),room=q.get('room');
  if(Net.mode&&q.has('join')&&!room)return Join('');
  if(Net.mode&&room){
    if(KV.getItem('cr-join')===room&&await Net.get(rp(room)+'/players/'+Net.uid))return Student(room);
    return Join(room);
  }
  Home();
})();
})();
