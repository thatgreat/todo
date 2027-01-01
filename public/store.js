// Lớp dữ liệu: Firebase Authentication + Cloud Firestore.
// Mỗi người có một vùng riêng: users/{uid}/tasks, users/{uid}/tops, users/{uid}/left, users/{uid}/prefs.
// Cấu hình lấy từ /__/firebase/init.json do Firebase Hosting tự cung cấp, nên repo không chứa khóa nào.
import{initializeApp}from'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import{getAuth,connectAuthEmulator,GoogleAuthProvider,onAuthStateChanged,signInWithPopup,signInWithRedirect,signInWithCredential,getRedirectResult,signOut}from'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import{initializeFirestore,connectFirestoreEmulator,persistentLocalCache,persistentMultipleTabManager,collection,doc,query,where,onSnapshot,getDocs,setDoc,updateDoc,deleteDoc,writeBatch}from'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

// Đăng nhập chuyển trang chỉ chạy ổn trên iPhone khi trang nằm ở tên miền firebaseapp.com.
if(location.hostname.endsWith('.web.app')){location.replace(location.href.replace('.web.app','.firebaseapp.com'));await new Promise(()=>{})}

const local=['localhost','127.0.0.1'].includes(location.hostname);
const config=local?{projectId:'demo-todo',apiKey:'demo',authDomain:'localhost'}:await(await fetch('/__/firebase/init.json')).json();
const app=initializeApp(config),auth=getAuth(app);
const db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
if(local){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8080)}

// Biểu tượng trên iPhone có vùng đăng nhập riêng và có thể không nhận được kết quả từ Google.
// Khi đó người dùng lấy mã (ID token của Google, hết hạn sau 1 giờ) trong Safari rồi dán vào biểu tượng.
export const codeOf=r=>r&&GoogleAuthProvider.credentialFromResult(r)?.idToken||'';
export const signIn=()=>(local?signInWithPopup:signInWithRedirect)(auth,new GoogleAuthProvider).then(codeOf);
export const signInWithCode=c=>signInWithCredential(auth,GoogleAuthProvider.credential(c));
export const redirected=local?Promise.resolve({code:''}):getRedirectResult(auth).then(r=>({code:codeOf(r)}),error=>({code:'',error}));
export const signOutUser=()=>signOut(auth);
export const onUser=fn=>onAuthStateChanged(auth,u=>fn(u?{...open(u.uid),email:u.email||''}:null));

function open(uid){
  const col=n=>collection(db,'users',uid,n),ref=(n,id)=>doc(db,'users',uid,n,id);
  const read=s=>s.docs.map(d=>({...d.data(),id:d.id}));
  return{
    watch:(n,from,to,next,fail)=>onSnapshot(query(col(n),where('date','>=',from),where('date','<=',to)),{includeMetadataChanges:true},s=>next(read(s),s.metadata.fromCache),fail),
    add:t=>setDoc(doc(col('tasks')),t),
    update:(id,v)=>updateDoc(ref('tasks',id),v),
    remove:id=>deleteDoc(ref('tasks',id)),
    restore:({id,...t})=>setDoc(ref('tasks',id),t),
    // list: [[id, thứ tự]], ghi cùng lúc để máy khác không thấy trạng thái dở dang.
    reorder(list){const b=writeBatch(db);list.forEach(([id,order])=>b.update(ref('tasks',id),{order}));return b.commit()},
    // Nền đã chọn: {color} hoặc {photo}, dùng chung cho mọi máy của người đó.
    watchBg:next=>onSnapshot(ref('prefs','bg'),s=>next(s.data()||{}),()=>{}),
    setBg:v=>setDoc(ref('prefs','bg'),v),
    setTop:t=>setDoc(ref('tops',t.group+'_'+t.date),{date:t.date,group:t.group,task:t.id}),
    async importAll(d){
      const all=['tasks','tops','left'].flatMap(n=>(d[n]||[]).map(({id,...v})=>[ref(n,String(id)),v]));
      for(let i=0;i<all.length;i+=400){const b=writeBatch(db);all.slice(i,i+400).forEach(([r,v])=>b.set(r,v));await b.commit()}
      return d.tasks.length;
    },
    // Chuyển việc chưa xong của các ngày trước sang `today`, để lại dấu ở ngày cũ cho phần chấm điểm.
    async rollover(today){
      const q=await getDocs(query(col('tasks'),where('done','==',false)));
      if(q.metadata.fromCache)return 0; // chưa có mạng: không quyết định dựa trên bản lưu cũ
      const old=read(q).filter(t=>t.date<today);if(!old.length)return 0;
      const min=old.reduce((a,t)=>t.date<a?t.date:a,today);
      const tops=Object.fromEntries(read(await getDocs(query(col('tops'),where('date','>=',min),where('date','<',today)))).map(d=>[d.id,d.task]));
      for(let i=0;i<old.length;i+=200){const b=writeBatch(db);
        for(const t of old.slice(i,i+200)){
          b.set(ref('left',t.id+'_'+t.date),{date:t.date,group:t.group,task:t.id,title:t.title,top:tops[t.group+'_'+t.date]===t.id});
          b.update(ref('tasks',t.id),{date:today,from:t.from||t.date,moves:(t.moves||0)+1})}
        await b.commit()}
      return old.length;
    }};
}
