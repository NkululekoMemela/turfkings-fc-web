import React,{useEffect,useState} from "react";
import {kitShopRequest} from "../storage/kitShopGateway.js";
export default function ClubShopReleaseControl(){
 const [release,setRelease]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const load=()=>kitShopRequest({action:"releaseView"}).then(result=>setRelease(result.release));
 useEffect(()=>{let active=true;kitShopRequest({action:"releaseView"}).then(result=>{if(active)setRelease(result.release);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[]);
 async function toggle(){if(busy||!release)return;setBusy(true);setError("");try{const result=await kitShopRequest({action:"setRelease",released:!release.released,expectedRevision:release.revision});setRelease(result.release);window.dispatchEvent(new Event("club-shop-release"));}catch(e){setError(e.message);await load().catch(()=>{});}finally{setBusy(false);}}
 return <section className="card" aria-label="Club Shop release"><h2>Club Shop release</h2><p>{release?.released?"Released: captains and admins can open the Club Shop and purchase packs.":"Not released: the Club Shop button and new purchases are hidden."}</p><p>Existing orders and customer protections remain available. Public policy availability updates with this switch.</p><button type="button" className={release?.released?"secondary-btn":"primary-btn"} disabled={busy||!release} onClick={toggle}>{busy?"Saving…":release?.released?"Close Club Shop":"Release Club Shop"}</button>{error&&<p role="alert">{error}</p>}</section>;
}
