const test=require('node:test'),fs=require('node:fs'),path=require('node:path');
test('Production applicant portraits require verified ownership and immutable images',async()=>{
 const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
 const {ref,uploadBytes,getBytes}=require('firebase/storage');
 const env=await initializeTestEnvironment({projectId:'demo-authority-storage',storage:{rules:fs.readFileSync(path.join(__dirname,'storage.rules'),'utf8')}});
 try{
 const image=new Uint8Array([255,216,255]),meta={contentType:'image/jpeg',customMetadata:{ownerUid:'applicant'}};
 const store=env.authenticatedContext('applicant',{email_verified:true}).storage(),target=ref(store,'clubAuthorityPhotos/applicant/portrait.jpg');
 await assertSucceeds(uploadBytes(target,image,meta));await assertSucceeds(getBytes(target));
 await assertFails(uploadBytes(target,new Uint8Array([1,2,3,4]),meta));
 await assertFails(uploadBytes(ref(env.authenticatedContext('stranger',{email_verified:true}).storage(),'clubAuthorityPhotos/applicant/other.jpg'),image,meta));
 await assertFails(uploadBytes(ref(env.authenticatedContext('applicant',{email_verified:false}).storage(),'clubAuthorityPhotos/applicant/unverified.jpg'),image,meta));
 await assertFails(uploadBytes(ref(store,'clubAuthorityPhotos/applicant/text.jpg'),image,{...meta,contentType:'text/plain'}));
 await assertFails(uploadBytes(ref(store,'clubAuthorityPhotos/applicant/forged.jpg'),image,{...meta,customMetadata:{ownerUid:'other'}}));
 }finally{await env.cleanup();}
});
