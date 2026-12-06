const key=value=>String(value||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const rating=value=>Number.isFinite(Number(value))&&Number(value)>0&&Number(value)<=5?Number(value):null;
const round=value=>Math.round(value*10)/10;
export function applyFieldClubBaseline(card,{clubId,baselines={},profiles=[]}){
 const rows=Array.isArray(baselines[clubId])?baselines[clubId]:[];
 const own=profiles.filter(p=>p.clubId===clubId);
 const aliases=p=>[p.name,p.fullName,p.displayName,p.shortName,...(Array.isArray(p.aliases)?p.aliases:[])].map(key).filter(Boolean);
 const matching=own.filter(p=>aliases(p).includes(key(card.name)));
 const names=new Set([key(card.name)]);
 if(matching.length===1)for(const name of aliases(matching[0])){
  if(own.filter(p=>aliases(p).includes(name)).length===1)names.add(name);
 }
 const exact=rows.filter(b=>key(b.targetName)===key(card.name));
 const candidates=exact.length?exact:rows.filter(b=>names.has(key(b.targetName)));
 if(candidates.length!==1)return card;
 const baseline=candidates[0];
 const attackAvg=rating(baseline.attack),defenceAvg=rating(baseline.defence),playmakingAvg=rating(baseline.playmaking),gkAvg=rating(baseline.gk);
 const values=[attackAvg,defenceAvg,playmakingAvg,gkAvg].filter(v=>v!==null);
 if(!values.length)return card;
 const peerScore10=round(values.reduce((a,b)=>a+b,0)/values.length*2);
 const form=Number.isFinite(card.formScore10)?card.formScore10:card.statsScore10;
 const formScore10=round(form*.55+peerScore10*.45);
 const overall=round(Math.max(0,Math.min(10,card.statsScore10*.4+peerScore10*.3+formScore10*.3)));
 return {...card,attackAvg,defenceAvg,playmakingAvg,gkAvg,peerScore10,formScore10,overall,baselineSource:'Club baseline',styleLabel:'Club baseline + Field performance'};
}
