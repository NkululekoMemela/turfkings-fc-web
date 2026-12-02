async function requireClubShopLeader({db,user,clubId,tx}){
 const context=await require('./kitBulk.cjs').context(db,user,clubId,tx);
 if(!context.captain)throw Error('Only Club admins and captains can access the shop and place bulk orders.');
 return context;
}
module.exports={requireClubShopLeader};
