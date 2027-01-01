import{onUser,signIn,signInWithCode,signOutUser,redirected}from'./store.js';

const $=i=>document.getElementById(i),p2=n=>String(n).padStart(2,'0');
const key=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const day=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const plus=(k,n)=>{const d=day(k);d.setDate(d.getDate()+n);return key(d)};
const monday=k=>plus(k,-((day(k).getDay()+6)%7));
const today=()=>key(new Date()),dm=k=>+k.slice(8)+'/'+ +k.slice(5,7);
const weekNo=m=>{const t=day(plus(m,3));return 1+Math.round((day(plus(m,0))-day(monday(t.getFullYear()+'-01-04')))/6048e5)};
const NAMES=['Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7','Chủ nhật'],SHORT=['T2','T3','T4','T5','T6','T7','CN'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const CHECK='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M7.8 12.3l3 3 5.5-6"/></svg>',STAR='<svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/></svg>',NEXT='<svg viewBox="0 0 24 24"><path d="M4 12h12M11 7l5 5-5 5M20 5v14"/></svg>',GRIP='<svg viewBox="0 0 24 24"><path d="M5 9h14M5 15h14"/></svg>';
let drag=null,group='cty',date=today(),showDone=false,tasks=[],tops={},left=[],store=null,rolling=false,loaded=0,stop=[],wk='',timer,err='',editing=null,seen=today();
try{if(localStorage.getItem('nhom')==='canhan')group='canhan'}catch{}

const topOf=(g,k)=>{const id=tops[g+'_'+k];return id&&tasks.some(t=>t.id===id&&t.group===g&&t.date===k)?id:null};
// Việc chưa từng sắp xếp thì theo lúc tạo. Việc quan trọng nhất chưa sắp xếp thì nằm đầu.
const pos=t=>t.order??(topOf(t.group,t.date)===t.id?-Infinity:t.created);
const byPos=(a,b)=>{const x=pos(a),y=pos(b);return x<y?-1:x>y?1:a.created-b.created||(a.id<b.id?-1:1)};
const nextName=k=>k===today()?'ngày mai':dayName(plus(k,1));
const dayName=k=>NAMES[(day(k).getDay()+6)%7].toLowerCase()+' '+dm(k);
const inDay=k=>tasks.filter(t=>t.group===group&&t.date===k);
// việc từng nằm ở ngày k nhưng chưa xong và đã được chuyển đi
const movedFrom=(g,k)=>left.filter(x=>x.group===g&&x.date===k&&!tasks.some(t=>t.id===x.task&&t.date===k));
function stats(gs,k){ // việc quan trọng nhất tính gấp đôi
  let all=0,done=0,w=0,got=0,top='none';
  for(const g of gs){const id=topOf(g,k);
    for(const t of tasks)if(t.group===g&&t.date===k){const v=t.id===id?2:1;all++;w+=v;if(t.done){done++;got+=v}if(v===2)top=t.done?'done':'open'}
    for(const x of movedFrom(g,k)){all++;w+=x.top?2:1;if(x.top&&top==='none')top='open'}}
  return{all,done,top,pct:w?Math.round(got/w*100):0}}
const verdict=p=>p>=90?'Xuất sắc':p>=70?'Tốt':p>=50?'Đạt':'Cần cải thiện';

function render(){
  if(drag)return; // đang kéo thì chờ thả tay rồi mới vẽ lại
  const f=document.activeElement?.dataset?.k,mon=monday(date),now=today();
  document.body.className=group;
  document.querySelectorAll('#groups [data-g]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.g===group));
  $('wt').innerHTML=`Tuần ${weekNo(mon)} <span>${dm(mon)} – ${dm(plus(mon,6))}/${plus(mon,6).slice(0,4)}</span>`;
  if($('go')!==document.activeElement)$('go').value=date;
  $('days').innerHTML=NAMES.map((n,i)=>{const k=plus(mon,i),l=inDay(k),o=l.filter(t=>!t.done).length,id=topOf(group,k),mv=movedFrom(group,k),t=l.find(t=>t.id===id)||mv.find(x=>x.top);
    const c=k<now&&l.length+mv.length?stats([group],k).pct+'%':!l.length?'':o?o+'<span class="l"> việc</span>':'Xong';
    return `<button data-k="d${i}" data-d="${k}" class="${k===now?'now':''}" aria-pressed="${k===date}"${k===now?' aria-current="date"':''}><small><span class="l">${n}</span><span class="s">${SHORT[i]}</span></small><b>${+k.slice(8)}</b><small>${c}</small>${t?`<em class="${t.done?'done':''}" title="Quan trọng nhất: ${esc(t.title)}"><span>${esc(t.title)}</span></em>`:o?'<em class="no" title="Chưa chọn việc quan trọng nhất"><span>Chưa chọn sao</span></em>':''}</button>`}).join('');
  $('title').textContent=(date===now?'Hôm nay, ':'')+(date===now?NAMES[(day(date).getDay()+6)%7].toLowerCase():NAMES[(day(date).getDay()+6)%7])+' '+dm(date);
  const l=inDay(date),id=topOf(group,date);
  l.sort(byPos);
  const o=l.filter(t=>!t.done),d=l.filter(t=>t.done);
  const row=(t,i)=>{const s=t.id===id,n=esc(t.title);return `<li data-id="${esc(t.id)}" class="${t.done?'done ':''}${s?'top':''}">${t.done?'':`<b class="n">${i+1}</b>`}<button class="ic chk" data-a="done" data-k="c${esc(t.id)}" role="checkbox" aria-checked="${!!t.done}" aria-label="Đã xong: ${n}">${CHECK}</button><button class="t" data-a="edit" data-k="t${esc(t.id)}"><span>${n}</span>${t.from&&!t.done?`<small>Chuyển từ ${dm(String(t.from))}${t.moves>1?`, đã dời ${+t.moves} lần`:''}</small>`:''}${t.note?`<small>${esc(t.note)}</small>`:''}</button><button class="ic star" data-a="top" data-k="s${esc(t.id)}" aria-pressed="${s}" aria-label="Việc quan trọng nhất: ${n}" title="Việc quan trọng nhất trong ngày">${STAR}</button>${t.done?'':`<button class="ic next" data-a="next" data-k="n${esc(t.id)}" aria-label="Chuyển sang ${nextName(t.date)}: ${n}" title="Chuyển sang ${nextName(t.date)}">${NEXT}</button><button class="ic grip" data-k="g${esc(t.id)}" aria-label="Di chuyển, đang ở vị trí ${i+1}/${o.length}: ${n}" title="Kéo để đổi vị trí">${GRIP}</button>`}</li>`};
  $('open').innerHTML=o.map(row).join('');$('done').innerHTML=d.map(row).join('');
  $('dt').hidden=!d.length;$('dt').setAttribute('aria-expanded',showDone);$('dt').lastElementChild.textContent='Đã xong '+d.length;$('done').hidden=!showDone;
  const s=stats([group],date),both=stats(['cty','canhan'],date),mv=movedFrom(group,date),past=date<now;
  $('rate').hidden=loaded<3||!s.all||date>now;
  $('pct').textContent=s.pct+'%';$('bar').firstElementChild.style.width=s.pct+'%';
  $('verdict').textContent=past||s.pct>=50?verdict(s.pct):`Còn ${s.all-s.done} việc`;
  $('facts').textContent=`Xong ${s.done}/${s.all} việc. Việc quan trọng nhất: ${{done:'đã xong',open:'chưa xong',none:'chưa chọn'}[s.top]}.`;
  $('how').textContent=(past?'Kết quả cuối ngày.':'Tạm tính đến lúc này, chốt khi hết ngày.')+(both.all>s.all?` Cả hai nhóm: ${both.pct}%.`:'')+' Việc quan trọng nhất tính gấp đôi.';
  $('moved').hidden=!mv.length;$('moved').lastElementChild.innerHTML=mv.map(x=>`<li class="${x.top?'top':''}">${esc(x.title)}</li>`).join('');
  $('sum').textContent=date>now&&l.length?`Xong ${d.length}/${l.length} việc`:'';
  $('ask').hidden=!!id||!o.length||past;
  $('msg').textContent=err||(loaded<3?'Đang tải việc…':mv.length&&!l.length?'':!l.length?'Chưa có việc nào trong ngày này. Gõ tên việc ở ô trên rồi nhấn Enter.':!o.length&&!mv.length?'Đã xong hết việc trong ngày.':'');
  $('msg').hidden=!$('msg').textContent;
  if(f&&document.activeElement===document.body)document.querySelector(`[data-k="${CSS.escape(f)}"]`)?.focus();
}

function watch(){ // theo dõi đúng tuần đang xem
  const m=monday(date);if(!store||m===wk)return;
  wk=m;stop.forEach(s=>s());tasks=[];tops={};left=[];loaded=0;err='';clearTimeout(timer);
  const got=new Set;
  const fail=()=>{clearTimeout(timer);err='Không đọc được dữ liệu. Hãy tải lại trang.';render()};
  // Mất mạng: hiện bản lưu trên máy, thay đổi được gửi đi khi có mạng lại
  timer=setTimeout(()=>{loaded=3;err='Đang ngoại tuyến. Thay đổi được lưu trên máy này và sẽ đồng bộ khi có mạng.';render()},5000);
  const sub=(col,put)=>store.watch(col,m,plus(m,6),(docs,cached)=>{put(docs);
    if(!cached){got.add(col);if(got.size===3){clearTimeout(timer);err='';loaded=3}}render()},fail);
  stop=[sub('tasks',ds=>tasks=ds),sub('tops',ds=>tops=Object.fromEntries(ds.map(d=>[d.id,d.task]))),sub('left',ds=>left=ds)];
}
const go=k=>{if(!/^\d{4}-\d\d-\d\d$/.test(k))return;date=k;showDone=false;watch();render()};

// Firestore áp dụng thay đổi trên máy ngay và tự gửi lại khi có mạng, nên không chờ máy chủ.
const save=p=>p.catch(()=>toast('Chưa lưu được thay đổi. Hãy thử lại.'));
let tt;function toast(m,undo){clearTimeout(tt);const b=$('toast').lastElementChild;$('toast').firstElementChild.textContent=m;b.hidden=!undo;b.onclick=()=>{$('toast').hidden=true;undo()};$('toast').hidden=false;tt=setTimeout(()=>$('toast').hidden=true,7000)}

// Chuyển mọi việc chưa xong của các ngày trước sang hôm nay. Ghi dấu ở ngày cũ trước để còn chấm điểm ngày đó.
async function rollover(){
  if(!store||rolling)return;rolling=true;
  try{const n=await store.rollover(today());if(n)toast(`Đã chuyển ${n} việc chưa xong sang hôm nay.`)}
  catch{toast('Chưa chuyển được việc chưa xong sang hôm nay. Sẽ thử lại khi mở lại trang.')}
  finally{rolling=false}
}

$('groups').onclick=e=>{const g=e.target.dataset.g;if(!g)return;group=g;showDone=false;try{localStorage.setItem('nhom',g)}catch{}render()};
$('days').onclick=e=>{const b=e.target.closest('[data-d]');if(b)go(b.dataset.d)};
$('prev').onclick=()=>go(plus(date,-7));$('next').onclick=()=>go(plus(date,7));$('now').onclick=()=>go(today());
$('go').onchange=e=>e.target.value&&go(e.target.value);
$('dt').onclick=()=>{showDone=!showDone;render()};
let newest={}; // gõ nhiều việc liên tiếp: việc trước có thể chưa kịp vào danh sách
$('add').onsubmit=e=>{e.preventDefault();const title=$('new').value.trim();if(!title||!store)return;
  $('new').value='';$('new').focus();
  // Việc mới lên đầu danh sách
  const l=inDay(date).filter(t=>!t.done).sort(byPos),first=l[0],k=group+date;let min=Math.min(1,...(newest.k===k?[newest.order]:[]),...l.map(pos).filter(Number.isFinite));
  if(first&&!Number.isFinite(pos(first))){first.order=--min;save(store.reorder([[first.id,min]]))}
  save(store.add({title,note:'',group,date,done:false,created:Date.now(),order:min-1}));newest={k,order:min-1}};
document.querySelector('main').addEventListener('click',e=>{
  const b=e.target.closest('[data-a]');if(!b)return;const t=tasks.find(t=>t.id===b.closest('li').dataset.id);if(!t)return;
  if(b.dataset.a==='done')save(store.update(t.id,{done:!t.done}));
  else if(b.dataset.a==='edit')openEdit(t,t);
  else if(b.dataset.a==='next'){const k=plus(t.date,1);save(store.update(t.id,{date:k,order:Date.now()}));moved(t,`Đã chuyển sang ${t.date===today()?'ngày mai, ':''}${dayName(k)}.`)}
  else if(topOf(t.group,t.date)===t.id)toast('Mỗi ngày cần có 1 việc quan trọng nhất. Muốn đổi, nhấn ngôi sao ở việc khác.');
  else{save(store.setTop(t));tops[t.group+'_'+t.date]=t.id;const ids=openIds();arrange([t.id,...ids.filter(x=>x!==t.id)])}
});

// Sắp xếp việc chưa xong: kéo tay cầm ở cuối dòng, hoặc dùng phím mũi tên lên/xuống khi đang chọn tay cầm
const openIds=()=>inDay(date).filter(t=>!t.done).sort(byPos).map(t=>t.id);
function arrange(ids){
  const ch=ids.map((id,i)=>[id,i]).filter(([id,i])=>tasks.find(t=>t.id===id)?.order!==i);
  ch.forEach(([id,i])=>tasks.find(t=>t.id===id).order=i);
  render();if(ch.length)save(store.reorder(ch));
}
const move=(id,to)=>{const ids=openIds(),i=ids.indexOf(id);if(i<0||to<0||to>=ids.length)return;ids.splice(to,0,...ids.splice(i,1));arrange(ids)};
$('open').addEventListener('keydown',e=>{const g=e.target.closest('.grip'),d={ArrowUp:-1,ArrowDown:1}[e.key];if(!g||!d)return;
  e.preventDefault();const id=g.closest('li').dataset.id;move(id,openIds().indexOf(id)+d);$('open').querySelector(`[data-k="${CSS.escape('g'+id)}"]`)?.focus()});
$('open').addEventListener('pointerdown',e=>{
  const g=e.target.closest('.grip');if(!g||e.button||drag)return;e.preventDefault();
  const li=g.closest('li'),rows=[...$('open').children],from=rows.indexOf(li);
  const box=rows.map(r=>({y:r.offsetTop,h:r.offsetHeight})),step=box[from].h+4;
  drag={li,rows,from,to:from,box,step,y:e.clientY,start:e.clientY+scrollY,id:e.pointerId};
  g.setPointerCapture(e.pointerId);li.classList.add('drag');requestAnimationFrame(follow);
});
function follow(){
  const d=drag;if(!d)return;
  const edge=d.y<70?d.y-70:d.y>innerHeight-70?d.y-innerHeight+70:0;if(edge)scrollBy(0,edge/6);
  const first=d.box[0],last=d.box.at(-1),me=d.box[d.from];
  const dy=Math.max(first.y-me.y,Math.min(last.y+last.h-me.y-me.h,d.y+scrollY-d.start)),mid=me.y+dy+(dy>0?me.h:0);
  d.to=d.from;d.box.forEach((b,i)=>{const c=b.y+b.h/2;if(i<d.from&&mid<c)d.to=Math.min(d.to,i);if(i>d.from&&mid>c)d.to=i});
  d.rows.forEach((r,i)=>{const s=i===d.from?0:i>d.from&&i<=d.to?-1:i<d.from&&i>=d.to?1:0;
    r.style.transform=`translateY(${i===d.from?dy:s*d.step}px)`;r.querySelector('.n').textContent=(i===d.from?d.to:i+s)+1});
  requestAnimationFrame(follow);
}
addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)drag.y=e.clientY});
const drop=ok=>e=>{const d=drag;if(!d||e.pointerId!==d.id)return;drag=null;
  if(ok&&d.to!==d.from){const ids=d.rows.map(r=>r.dataset.id);ids.splice(d.to,0,...ids.splice(d.from,1));
    const now=openIds();arrange([...ids.filter(x=>now.includes(x)),...now.filter(x=>!ids.includes(x))])}
  else render()};
addEventListener('pointerup',drop(true));addEventListener('pointercancel',drop(false));
const moved=(t,m)=>{const old={date:t.date,group:t.group,order:t.order??t.created};toast(m,()=>save(store.update(t.id,old)))};
function openEdit(t,v){editing=t;$('eTitle').value=v.title;$('eDate').value=v.date;$('eGroup').value=v.group;$('eNote').value=v.note||'';if(!$('dlg').open)$('dlg').showModal()}
const vals=()=>({title:$('eTitle').value.trim(),date:$('eDate').value,group:$('eGroup').value,note:$('eNote').value.trim()});
$('edit').onsubmit=e=>{e.preventDefault();const t=editing,v=vals();if(!v.title||!v.date)return;$('dlg').close();
  const old={title:t.title,date:t.date,group:t.group,note:t.note||''};if(JSON.stringify(old)===JSON.stringify({title:v.title,date:v.date,group:v.group,note:v.note}))return;
  const away=v.date!==t.date||v.group!==t.group;if(away)v.order=Date.now(); // sang ngày hoặc nhóm khác thì nằm cuối
  save(store.update(t.id,v));if(away)moved(t,`Đã chuyển sang ${v.group==='cty'?'Công ty':'Cá nhân'}, ngày ${dm(v.date)}.`)};
$('eDel').onclick=()=>{const t=editing;$('dlg').close();save(store.remove(t.id));toast('Đã xóa việc.',()=>save(store.restore(t)))};
$('eCancel').onclick=()=>$('dlg').close();$('dlg').onclose=()=>editing=null;
function tick(){const n=today();if(n===seen)return;const was=seen;seen=n;if(date===was)go(n);else render();rollover()}
setInterval(tick,30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();rollover()}});

// Nền: mỗi màu đi kèm giao diện sáng hoặc tối để chữ luôn dễ đọc. 'auto' theo cài đặt của máy.
const BGS=[['auto','Theo máy'],['vang','Vàng nhạt','#fff4c7'],['xanhla','Xanh lá','#dff1de'],['xanhduong','Xanh dương','#dcebfa'],['hong','Hồng','#fbe3ea'],['den','Đen','#000000',1],['xanhdem','Xanh đêm','#12233d',1],['rung','Rừng đêm','#12291f',1]];
let bg={},stopBg=null;
function paint(){
  const r=document.documentElement,b=BGS.find(x=>x[0]===bg.color),photo=/^data:image\/jpeg;base64,[\w+/=]+$/.test(bg.photo||'');
  r.classList.toggle('photo',photo);
  if(photo){r.dataset.theme='dark';r.style.removeProperty('--bg');r.style.setProperty('--photo',`url(${bg.photo})`)}
  else{r.style.removeProperty('--photo');
    if(b?.[2]){r.dataset.theme=b[3]?'dark':'light';r.style.setProperty('--bg',b[2])}
    else{delete r.dataset.theme;r.style.removeProperty('--bg')}}
  $('tc').content=getComputedStyle(document.body).backgroundColor;
  const on=photo?'':b?b[0]:'auto';
  $('sw').innerHTML=BGS.map(([id,n,c])=>`<button data-bg="${id}" aria-pressed="${id===on}"><i style="background:${c||'linear-gradient(135deg,#f4f4f3 50%,#1c1c1c 50%)'}"></i>${n}</button>`).join('');
}
const setBg=v=>{bg=v;paint();save(store.setBg(v))};
// Thu nhỏ ảnh để vừa giới hạn 1 MB cho mỗi bản ghi của Firestore
async function shrink(file){
  const url=URL.createObjectURL(file);
  try{const im=new Image;im.src=url;await im.decode();
    for(let max=1600,q=.8;max>300;max*=.8,q=Math.max(.5,q-.1)){
      const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));
      c.getContext('2d').drawImage(im,0,0,c.width,c.height);const d=c.toDataURL('image/jpeg',q);if(d.length<7e5)return d}
    throw new Error('Ảnh quá lớn')}
  finally{URL.revokeObjectURL(url)}
}
$('set').onclick=()=>$('setd').showModal();$('setx').onclick=()=>$('setd').close();
$('sw').onclick=e=>{const id=e.target.closest('[data-bg]')?.dataset.bg;if(!id||!store)return;setBg({color:id});$('sw').querySelector(`[data-bg=${id}]`).focus()};
$('pick').onclick=()=>$('pic').click();
$('pic').onchange=async e=>{const f=e.target.files[0],s=store;e.target.value='';if(!f||!s)return;
  try{const photo=await shrink(f);if(store===s)setBg({photo})}catch{$('setd').close();toast('Không mở được ảnh này. Hãy chọn ảnh khác.')}};
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',paint);
paint();

// Trang /ma trong Safari: đăng nhập Google để lấy mã dán vào biểu tượng trên iPhone
const MA=new URLSearchParams(location.search).has('ma');
$('maurl').textContent=location.host+'/ma';
const showCode=c=>{if(!c)return;$('maget').hidden=true;$('macopy').hidden=false;$('mat').textContent='Mã dùng được trong 1 giờ. Sao chép, mở lại biểu tượng Todo rồi dán vào. Đừng gửi mã này cho ai.';
  $('macopy').onclick=async()=>{try{await navigator.clipboard.writeText(c);$('maerr').textContent='Đã sao chép. Giờ bạn mở biểu tượng Todo và dán mã.'}catch{$('maerr').textContent='Chưa sao chép được. Hãy nhấn lại.'}}};
$('maget').onclick=async()=>{$('maerr').textContent='';try{showCode(await signIn())}catch(e){$('maerr').textContent=why(e)}};
// Ghi nhớ đã bấm đăng nhập, để khi quay về mà vẫn chưa vào được thì chỉ ngay cách khác
const tried=v=>{try{if(v)localStorage.setItem('dangnhap',v);else{const t=+localStorage.getItem('dangnhap');localStorage.removeItem('dangnhap');return Date.now()-t<36e5}}catch{}return false};
const why=e=>`Chưa đăng nhập được${e?.code?` (${e.code})`:''}. Hãy kiểm tra mạng rồi thử lại.`;
async function stuck(){const{error}=await redirected;if(store)return;const t=tried(null);if(!error&&!t)return;
  $('alt').open=true;$('lerr').textContent=error?why(error):'Todo chưa nhận được kết quả đăng nhập từ Google. Hãy làm theo cách bên dưới.'}
$('byc').onsubmit=async e=>{e.preventDefault();const c=$('cin').value.replace(/\s/g,'');if(!c)return;$('lerr').textContent='Đang đăng nhập…';
  try{await signInWithCode(c);$('cin').value='';$('lerr').textContent=''}
  catch(e){$('lerr').textContent=e?.code==='auth/network-request-failed'?why(e):'Mã không đúng hoặc đã hết hạn. Hãy lấy mã mới trong Safari.'}};

// Đăng nhập xong mới mở dữ liệu của người đó; đăng xuất thì dọn sạch màn hình
onUser(s=>{
  stop.forEach(f=>f());stop=[];stopBg?.();stopBg=null;bg={};paint();clearTimeout(timer);wk='';store=s;tasks=[];tops={};left=[];err='';
  $('ma').hidden=!MA;if(MA)return;
  $('login').hidden=!!s;document.querySelector('main').hidden=!s;
  if(!s){for(const d of[$('dlg'),$('setd')])if(d.open)d.close();stuck();return}
  tried(null);stopBg=s.watchBg(v=>{bg=v;paint()});
  $('who').textContent=s.email;watch();render();rollover();
});
$('signin').onclick=async()=>{$('lerr').textContent='';tried(Date.now());try{await signIn()}catch(e){tried(null);
  if(!/popup-closed|cancelled-popup/.test(e?.code))$('lerr').textContent=e?.code==='auth/popup-blocked'?'Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép rồi thử lại.':why(e)}};
$('user').onclick=()=>signOutUser();
redirected.then(r=>{if(!MA)return;showCode(r.code);if(r.error)$('maerr').textContent=why(r.error)});

// Nhập file sao lưu {tasks,tops,left}. Giữ nguyên mã từng việc nên nhập lại không tạo bản trùng.
$('imp').onclick=()=>$('file').click();
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||!store)return;$('setd').close();
  let d;try{d=JSON.parse(await f.text());if(!Array.isArray(d.tasks))throw 0}catch{return toast('File này không đúng định dạng.')}
  try{const n=await store.importAll(d);toast(`Đã nhập ${n} việc.`);rollover()}catch{toast('Chưa nhập được. Hãy kiểm tra mạng rồi thử lại.')}};
