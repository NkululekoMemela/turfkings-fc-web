export const defaultFieldTheme="pearl";
export function readFieldTheme(storage,venueId){
 try{const value=venueId&&storage.getItem("fanm-field-theme:"+venueId);return ["dark","pearl","sandstone"].includes(value)?value:defaultFieldTheme;}catch{return defaultFieldTheme;}
}
export function saveFieldTheme(storage,venueId,value){
 if(!venueId||!["dark","pearl","sandstone"].includes(value))return;
 try{storage.setItem("fanm-field-theme:"+venueId,value);}catch{/* Optional local preference. */}
}
