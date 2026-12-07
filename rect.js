/* 數方形：共用模組（出題、盤面、框線、音效）
   盤面 g：二維陣列；數字 = 格子的值（0 是空格，負數只有魔鬼層、不規則層 2），null = 缺格（不規則層才有）
   出題：big = 出「大題」的機率（挑答案 blo 個以上的目標），zero = 目標出 0 的機率，neg = 每格是負數的機率 */
(function(){
const LV=[
  {id:1,name:'第一層',r:2,c:2,max:3,blank:0,lo:2,hi:4},
  {id:2,name:'第二層',r:2,c:3,max:4,blank:.15,lo:2,hi:5},
  {id:3,name:'第三層',r:3,c:3,max:5,blank:.25,lo:3,hi:12,big:.45,blo:6},
  {id:4,name:'第四層',r:3,c:4,max:6,blank:.3,lo:3,hi:14,big:.5,blo:9},
  {id:5,name:'魔鬼層',r:4,c:4,max:9,blank:.3,lo:4,hi:18,big:.6,blo:11,neg:.3,zero:.07},
  {id:6,name:'不規則層 1',r:4,c:5,max:6,blank:.3,lo:3,hi:14,holes:[4,6],zero:.2,big:.5,blo:9},
  {id:7,name:'不規則層 2',r:4,c:5,max:6,blank:.3,lo:3,hi:18,holes:[4,6],zero:.15,big:.6,blo:11,neg:.3}];
const COLORS=['#e3263c','#ff7a45','#f5c04a','#3fc1b0','#a77bf3','#5aa9f0','#ff5fa2','#9be15d'];
const rand=n=>Math.floor(Math.random()*n);
const key=x=>[x.r1,x.c1,x.r2,x.c2].join();
const area=x=>(x.r2-x.r1+1)*(x.c2-x.c1+1);
const norm=(a,b)=>({r1:Math.min(a[0],b[0]),c1:Math.min(a[1],b[1]),r2:Math.max(a[0],b[0]),c2:Math.max(a[1],b[1])});
function vals(g,x){const v=[];for(let r=x.r1;r<=x.r2;r++)for(let c=x.c1;c<=x.c2;c++)v.push(g[r][c]);return v}
const hasHole=(g,x)=>vals(g,x).some(v=>v===null);
const sumOf=(g,x)=>vals(g,x).reduce((a,b)=>a+(b||0),0);
const num=v=>v<0?'−'+(-v):String(v);
function exprOf(g,x){const v=vals(g,x),s=sumOf(g,x);return v.length>1?v.map(n=>n<0?'('+num(n)+')':n).join(' + ')+' = '+num(s):num(s)}
function allRects(g){const R=g.length,C=g[0].length,o=[];for(let r1=0;r1<R;r1++)for(let c1=0;c1<C;c1++)for(let r2=r1;r2<R;r2++)for(let c2=c1;c2<C;c2++){const x={r1,c1,r2,c2};if(hasHole(g,x))continue;x.s=sumOf(g,x);o.push(x)}return o}
const sortR=a=>a.sort((p,q)=>area(p)-area(q)||p.r1-q.r1||p.c1-q.c1);
const answers=(g,t)=>sortR(allRects(g).filter(x=>x.s===t));

/* 挖掉 k 格，剩下的格子要連在一起，每一行、每一列都至少留一格 */
function carve(g,k){
  const R=g.length,C=g[0].length;
  const ok=()=>{
    for(let r=0;r<R;r++)if(g[r].every(v=>v===null))return false;
    for(let c=0;c<C;c++)if(g.every(row=>row[c]===null))return false;
    const cells=[];for(let r=0;r<R;r++)for(let c=0;c<C;c++)if(g[r][c]!==null)cells.push([r,c]);
    const seen=new Set([cells[0].join()]),st=[cells[0]];
    while(st.length){const[r,c]=st.pop();[[1,0],[-1,0],[0,1],[0,-1]].forEach(([a,b])=>{const y=r+a,x=c+b,s=y+','+x;if(y>=0&&y<R&&x>=0&&x<C&&g[y][x]!==null&&!seen.has(s)){seen.add(s);st.push([y,x])}})}
    return seen.size===cells.length;
  };
  let n=0;
  for(let a=0;a<200&&n<k;a++){const r=rand(R),c=rand(C);if(g[r][c]===null)continue;const v=g[r][c];g[r][c]=null;if(ok())n++;else g[r][c]=v}
}
function gen(L){
  for(let a=0;a<6000;a++){
    const g=Array.from({length:L.r},()=>Array.from({length:L.c},()=>Math.random()<L.blank?0:L.neg&&Math.random()<L.neg?-1-rand(9):1+rand(L.max)));
    if(L.holes)carve(g,L.holes[0]+rand(L.holes[1]-L.holes[0]+1));
    const live=g.flat().filter(v=>v!==null);
    if(live.filter(v=>v).length<Math.ceil(live.length*.5))continue;
    if(L.neg&&!live.some(v=>v<0))continue;
    const rs=allRects(g),cnt={};rs.forEach(x=>cnt[x.s]=(cnt[x.s]||0)+1);
    const lo=a>3000?2:L.lo,fit=t=>cnt[t]>=lo&&cnt[t]<=L.hi;
    let t;
    /* 有負數的層：目標 0 至少要有 2 個答案是正負抵消（不是只框空格） */
    const zok=()=>fit(0)&&(!L.neg||rs.filter(x=>x.s===0&&vals(g,x).some(v=>v)).length>=2);
    if(L.zero&&Math.random()<L.zero&&zok())t=0;
    else{
      let ts=Object.keys(cnt).map(Number).filter(t=>t>0&&fit(t));
      if(L.big&&a<=3000){const big=Math.random()<L.big;ts=ts.filter(t=>big?cnt[t]>=L.blo:cnt[t]<L.blo)}
      if(!ts.length)continue;t=ts[rand(ts.length)]}
    return{g,t,ans:answers(g,t),lv:L.id};
  }
  const g=[[1,2],[0,1]];return{g,t:1,ans:answers(g,1),lv:1};
}
/* 傳到 Firebase 用的字串格式："12.0|3a05"（. 是缺格，a～i 是 −1～−9） */
const enc=g=>g.map(r=>r.map(v=>v===null?'.':v<0?String.fromCharCode(96-v):v).join('')).join('|');
const dec=s=>s.split('|').map(r=>[...r].map(ch=>ch==='.'?null:ch>='a'?96-ch.charCodeAt(0):+ch));

/* 音效 */
let ac=null;
const Sound={on:true,
  tone(f,d=.12,type='sine',v=.15,when=0){if(!Sound.on)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();const t=ac.currentTime+when,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d+.03)}catch(e){}},
  ok(){Sound.tone(660,.1,'triangle');Sound.tone(990,.18,'triangle',.15,.09)},
  bad(){Sound.tone(110,.3,'sawtooth',.1)},
  tick(){Sound.tone(1200,.05,'square',.05)},
  end(){Sound.tone(220,.5,'sawtooth',.14);Sound.tone(110,.8,'sawtooth',.14,.15)},
  win(){[523,659,784,1047].forEach((f,i)=>Sound.tone(f,.25,'triangle',.13,i*.12))},
  buzz(){Sound.tone(880,.08,'square',.1);Sound.tone(1320,.15,'square',.1,.08)},
  /* 公布前倒數：心跳兩下＋滴答，s = 3、2、1，越接近 1 音調越高 */
  tense(s){const k=3-s;Sound.tone(70+k*18,.2,'sine',.4);Sound.tone(60+k*18,.24,'sine',.32,.2);Sound.tone(660*Math.pow(1.26,k),.07,'square',.07,.02);if(s===1)Sound.tone(1320,.35,'triangle',.08,.45)}
};

/* 盤面元件：拖曳框選。o.onMove(x)、o.onSelect(x) */
function Board(el,o={}){
  let p=null,start=null,cur=null;
  el.classList.add('board');
  el.innerHTML='<div class="grid"></div><div class="ov"><div class="sel" hidden></div></div>';
  const grid=el.firstChild,ov=el.lastChild,sel=ov.firstChild;
  function place(d,x,ins){const R=p.g.length,C=p.g[0].length;d.style.left=`calc(${x.c1/C*100}% + ${ins}px)`;d.style.top=`calc(${x.r1/R*100}% + ${ins}px)`;d.style.width=`calc(${(x.c2-x.c1+1)/C*100}% - ${ins*2}px)`;d.style.height=`calc(${(x.r2-x.r1+1)/R*100}% - ${ins*2}px)`}
  const api={t:null,
    get puz(){return p},
    set(np){p=np;el.style.setProperty('--r',p.g.length);el.style.setProperty('--c',p.g[0].length);el.classList.toggle('irr',p.g.flat().includes(null));
      grid.innerHTML=p.g.map((row,r)=>row.map((v,c)=>`<div class="cell${v===null?' hole':v?'':' blank'}" data-r="${r}" data-c="${c}">${v?num(v):''}</div>`).join('')).join('');api.clear()},
    clear(){clearTimeout(api.t);ov.querySelectorAll('.mk').forEach(m=>m.remove())},
    mark(x,i,miss,user){const d=document.createElement('div');d.className='mk'+(miss?' miss':'')+(user?' u':'');d.style.setProperty('--k',COLORS[i%COLORS.length]);place(d,x,4+(i%3)*5);if(user)d.dataset.k=key(x);else d.innerHTML=`<i>${i+1}</i>`;ov.appendChild(d)},
    unmark(k){const d=ov.querySelector(`.mk.u[data-k="${k}"]`);if(d)d.remove()},
    flash(r,c){const cell=grid.children[r*p.g[0].length+c];cell.classList.remove('hint');void cell.offsetWidth;cell.classList.add('hint')},
    shake(){el.classList.remove('shake');void el.offsetWidth;el.classList.add('shake')}
  };
  function cellAt(e){const t=document.elementFromPoint(e.clientX,e.clientY),c=t&&t.closest?t.closest('.cell'):null;return c&&grid.contains(c)?[+c.dataset.r,+c.dataset.c]:null}
  function draw(){const x=norm(start,cur);sel.hidden=false;sel.classList.toggle('bad',hasHole(p.g,x));place(sel,x,0);o.onMove&&o.onMove(x)}
  el.addEventListener('pointerdown',e=>{if(!p||o.locked&&o.locked())return;const a=cellAt(e);if(!a||p.g[a[0]][a[1]]===null)return;e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch(_){}start=cur=a;draw()});
  el.addEventListener('pointermove',e=>{if(!start)return;const a=cellAt(e);if(a&&(a[0]!==cur[0]||a[1]!==cur[1])){cur=a;draw()}});
  el.addEventListener('pointerup',()=>{if(!start)return;const x=norm(start,cur);start=null;sel.hidden=true;o.onSelect&&o.onSelect(x)});
  el.addEventListener('pointercancel',()=>{start=null;sel.hidden=true});
  return api;
}
/* 依序框出答案 */
function reveal(board,ans,each,done){
  board.clear();const n=ans.length,step=Math.max(380,Math.min(900,6500/Math.max(n,1)));let i=0;
  (function go(){if(i>=n){done&&done();return}const x=ans[i];board.mark(x,i);each&&each(x,i);Sound.tone(392+i*45,.13,'triangle',.12);i++;board.t=setTimeout(go,step)})();
}
/* 學生自己畫的框線：不顯示總和與編號，再框一次同樣範圍就取消 */
function Marks(board){
  const m={list:[],n:0,
    reset(){m.list=[];m.n=0},
    toggle(x){if(hasHole(board.puz.g,x)){board.shake();Sound.bad();return}const k=key(x),i=m.list.findIndex(y=>key(y)===k);if(i>=0){m.list.splice(i,1);board.unmark(k);Sound.tone(300,.08,'triangle',.08)}else{m.list.push(x);board.mark(x,2+m.n++,false,true);Sound.tone(700,.06,'triangle',.08)}},
    undo(){const x=m.list.pop();if(x)board.unmark(key(x))},
    clear(){m.list.forEach(x=>board.unmark(key(x)));m.list=[]}};
  return m;
}
function li(g,x,i,miss){const l=document.createElement('li');l.style.setProperty('--k',COLORS[i%COLORS.length]);if(miss)l.className='miss';l.innerHTML=`<i>${i+1}</i><span></span>`;l.lastChild.textContent=exprOf(g,x)+(miss?'（沒找到）':'');return l}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

window.Rect={LV,num,COLORS,rand,key,norm,hasHole,sumOf,exprOf,allRects,answers,gen,enc,dec,Sound,Board,reveal,Marks,li,esc};
})();
