import {before,after,test} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc} from 'firebase/firestore';
import {ref,uploadBytes,getBytes} from 'firebase/storage';
let env;
before(async()=>{
 env=await initializeTestEnvironment({projectId:'demo-field-rules-release',firestore:{rules:readFileSync('firestore.rules','utf8')},storage:{rules:readFileSync('storage.rules','utf8')}});
 await env.withSecurityRulesDisabled(async context=>{
  await setDoc(doc(context.firestore(),'leagueVenues/field-one'),{id:'field-one',name:'Field One',ownerUid:'owner',createdByUid:'creator',adminUids:['owner']});
 });
});
after(async()=>env?.cleanup());
const image=new Uint8Array([137,80,78,71]);
const upload=(uid,metadata={contentType:'image/png'},claims={})=>uploadBytes(ref(env.authenticatedContext(uid,claims).storage(),'leagueVenues/field-one/branding/logo.png'),image,metadata);
test('Field owner and creator can upload branding',async()=>{await assertSucceeds(upload('owner'));await assertSucceeds(upload('creator'));});
test('Other accounts and camera sessions cannot change Field branding',async()=>{await assertFails(upload('stranger'));await assertFails(upload('owner',{contentType:'image/png'},{cameraSession:true,dataScope:'official',clubId:'club',matchId:'match'}));});
test('Logo must be an image',async()=>{await assertFails(upload('owner',{contentType:'application/pdf'}));});
test('Field logos remain visible before sign-in',async()=>{await assertSucceeds(getBytes(ref(env.unauthenticatedContext().storage(),'leagueVenues/field-one/branding/logo.png')));});
