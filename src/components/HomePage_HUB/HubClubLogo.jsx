import React from "react";
import CrestImage from "../CrestImage.jsx";
export default function HubClubLogo({src,name,initials,hideInitials=false}){
 return src?<CrestImage className="hub-logo-image" src={src} alt={`${name} logo`} width="108" height="108" fetchPriority="high"/>:
  <span className="hub-logo-fallback" aria-label={`${name} has no logo`}>{hideInitials?'⚽':initials}</span>;
}
