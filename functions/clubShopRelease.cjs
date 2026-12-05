const releaseRef=db=>db.doc("kitShopConfig/release");
async function readRelease(db,tx){const ref=releaseRef(db);return (await (tx?tx.get(ref):ref.get())).data()||{};}
async function requireRelease(db,tx){if((await readRelease(db,tx)).released!==true)throw Error("The Club Shop is not released. New orders and payments are closed.");const config=await (tx?tx.get(db.doc("kitShopConfig/store")):db.doc("kitShopConfig/store").get());if(config.data()?.enabled!==true)throw Error("The shop is not accepting orders yet.");}
async function publicRelease(db){const [release,config]=await Promise.all([readRelease(db),db.doc("kitShopConfig/store").get()]);return {released:release.released===true&&config.data()?.enabled===true};}
module.exports={releaseRef,readRelease,requireRelease,publicRelease};
