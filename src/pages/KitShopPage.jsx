import useClubShopRelease from "../hooks/useClubShopRelease.js";
import {auth} from "../firebaseConfig.js";
import {bindShopClub} from "../storage/kitShopGateway.js";
import ClubPageRibbon from '../components/ClubPageRibbon.jsx';
import ClubBibOrders from "../components/ClubBibOrders.jsx";
import React,{useEffect,useLayoutEffect,useState} from "react";
import ShopShowcase from "../components/ShopShowcase.jsx";
import ShopOrderWorkspace from "./ShopOrderWorkspace.jsx";
import "./KitShopPage.css";
import "../components/ShopShowcase.css";

export default function KitShopPage({onBack,preferredColor="",isPracticeMode=false,club=null,canCreatePoll=false,onCreatePoll,clubId="",canManageShop=false}) {
  const released=useClubShopRelease();
  useLayoutEffect(()=>canManageShop?bindShopClub(clubId,auth.currentUser?.uid):undefined,[clubId,canManageShop]);
  const [ordersOpen,setOrdersOpen]=useState(()=>typeof window!=="undefined"&&new URLSearchParams(window.location.search).has("shopOrder"));
  const [initialOrder,setInitialOrder]=useState(null);
  const [workspaceTab,setWorkspaceTab]=useState("orders");
  const [orderColour,setOrderColour]=useState(preferredColor);
  const [scrolled,setScrolled]=useState(false);
  useEffect(()=>{const scroll=()=>setScrolled(window.scrollY>6);scroll();window.addEventListener("scroll",scroll,{passive:true});return()=>window.removeEventListener("scroll",scroll);},[]);
  if(!canManageShop)return <main className="page"><section className="card"><h2>Club bulk orders</h2><p>Only Club captains and admins can open the shop. Ask your captain about an assigned Club bib.</p><button type="button" className="secondary-btn" onClick={onBack}>Back to Club</button></section></main>;
  if(!released&&!ordersOpen)return <main className="page"><section className="card"><h2>Return to your Club</h2><button type="button" className="primary-btn" onClick={onBack}>Home page</button></section></main>;
  return <main className="page kit-shop-page shop-preview-page">
    <ClubPageRibbon title={<>FANM Shop</>} onHome={onBack} meta={<><div className="shop-header-context">Kit &amp; merchandise</div></>}/>
    <div className="shop-opening-corner" role="status"><strong>Club bulk orders</strong></div>
    {!ordersOpen&&<div id="club-bib-order-panel"><ClubBibOrders preferredColor={orderColour} clubId={clubId} isPracticeMode={isPracticeMode} onOrderPlaced={order=>{setInitialOrder(order);setWorkspaceTab("orders");setOrdersOpen(true);window.scrollTo(0,0);}}/></div>}
    {ordersOpen?<ShopOrderWorkspace initialOrder={initialOrder} initialTab={workspaceTab} onBack={()=>{setOrdersOpen(false);window.scrollTo(0,0);}} preferredColor={preferredColor} isPracticeMode={isPracticeMode}/>:<ShopShowcase canCreatePoll={canCreatePoll} onCreatePoll={onCreatePoll} club={club} preferredColor={preferredColor} onViewOrders={intent=>{if(intent?.kind==="bibs"){setOrderColour(intent.color||"");document.getElementById("club-bib-order-panel")?.scrollIntoView({behavior:"smooth",block:"start"});}else{setWorkspaceTab("orders");setOrdersOpen(true);window.scrollTo(0,0);}}}/>}
  </main>;
}
