import {useEffect,useState} from "react";
import {getActiveFirebaseFunctionsBaseUrl} from "../firebaseConfig.js";
export default function useClubShopRelease(){
 const [released,setReleased]=useState(false);
 useEffect(()=>{
  let active=true,controller=null;
  async function load(){
   controller?.abort();controller=new AbortController();
   try{const response=await fetch(getActiveFirebaseFunctionsBaseUrl()+"/kitShop",{cache:"no-store",signal:controller.signal});const value=await response.json();if(active)setReleased(response.ok&&value.released===true);}
   catch(error){if(active&&error.name!=="AbortError")setReleased(false);}
  }
  load();const timer=setInterval(()=>{if(!document.hidden)load();},30000);
  window.addEventListener("focus",load);window.addEventListener("club-shop-release",load);
  return()=>{active=false;controller?.abort();clearInterval(timer);window.removeEventListener("focus",load);window.removeEventListener("club-shop-release",load);};
 },[]);
 return released;
}
