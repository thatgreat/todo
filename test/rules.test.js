import test from'node:test';
import{readFileSync}from'node:fs';
import{initializeTestEnvironment,assertSucceeds,assertFails}from'@firebase/rules-unit-testing';
import{doc,getDoc,setDoc}from'firebase/firestore';

test('mỗi người chỉ truy cập được dữ liệu của mình',async()=>{
  const env=await initializeTestEnvironment({projectId:'demo-todo',firestore:{rules:readFileSync('firestore.rules','utf8')}});
  const a=env.authenticatedContext('a').firestore(),b=env.authenticatedContext('b').firestore(),x=env.unauthenticatedContext().firestore();
  const path='users/a/tasks/t1';
  await assertSucceeds(setDoc(doc(a,path),{title:'việc'}));
  await assertSucceeds(getDoc(doc(a,path)));
  for(const other of[b,x]){await assertFails(getDoc(doc(other,path)));await assertFails(setDoc(doc(other,path),{title:'x'}))}
  await assertFails(setDoc(doc(a,'khac/t1'),{title:'x'}));
  await env.cleanup();
});
