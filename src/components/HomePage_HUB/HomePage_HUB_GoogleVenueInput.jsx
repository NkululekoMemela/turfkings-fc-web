import React,{useEffect,useId,useRef,useState} from 'react';
const KEY=import.meta.env.VITE_GOOGLE_MAPS_API_KEY||'';
let placesPromise=null;
export function loadGooglePlaces(){
 if(window.google?.maps?.places)return Promise.resolve(window.google.maps.places);
 if(!KEY)return Promise.reject(Error('Address search needs the Google Maps key configured.'));
 if(placesPromise)return placesPromise;
 placesPromise=new Promise((resolve,reject)=>{
  let script=document.querySelector('script[data-google-places="true"]'),owned=false;
  const finish=()=>{clearTimeout(timer);script?.removeEventListener('load',loaded);script?.removeEventListener('error',failed);};
  const loaded=()=>{finish();if(window.google?.maps?.places)resolve(window.google.maps.places);else reject(Error('Google address search could not start. Check Maps and Places access.'));};
  const failed=()=>{finish();script?.remove();reject(Error('Address search could not connect. Check your connection, then retry.'));};
  const timer=setTimeout(failed,12000);
  if(!script){owned=true;script=document.createElement('script');script.src=`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY)}&libraries=places&v=weekly`;script.async=true;script.defer=true;script.dataset.googlePlaces='true';}
  script.addEventListener('load',loaded,{once:true});script.addEventListener('error',failed,{once:true});if(owned)document.head.appendChild(script);
 }).catch(error=>{placesPromise=null;throw error;});
 return placesPromise;
}
function part(components,type){const item=(components||[]).find(row=>row.types?.includes(type));return item?.long_name||item?.longText||'';}
export default function HomePage_HUB_GoogleVenueInput({value='',onTextChange,onPlaceSelected}){
 const input=useRef(null),callbacks=useRef({onTextChange,onPlaceSelected}),generation=useRef(0),library=useRef(null),token=useRef(null);
 const [suggestions,setSuggestions]=useState([]),[query,setQuery]=useState(''),[ready,setReady]=useState(false),[hint,setHint]=useState(''),[focused,setFocused]=useState(false),[retry,setRetry]=useState(0);
 const listId=useId();callbacks.current={onTextChange,onPlaceSelected};
 const choose=async prediction=>{
  const request=++generation.current;setSuggestions([]);setHint('');
  try{
   let place;
   if(prediction.toPlace){place=prediction.toPlace();await place.fetchFields({fields:['id','displayName','formattedAddress','location','addressComponents']});}
   else place=await new Promise((resolve,reject)=>new library.current.PlacesService(document.createElement('div')).getDetails({placeId:prediction.place_id,fields:['name','place_id','formatted_address','geometry','address_components'],sessionToken:token.current},(result,status)=>status==='OK'?resolve(result):reject(Error('No details'))));
   if(request!==generation.current)return;
   const location=place.geometry?.location||place.location,latitude=location?.lat?.(),longitude=location?.lng?.(),address=place.formatted_address||place.formattedAddress;
   if(!address||!Number.isFinite(latitude)||!Number.isFinite(longitude))throw Error('Incomplete location');
   const components=place.address_components||place.addressComponents;
   callbacks.current.onPlaceSelected?.({venueName:place.displayName||place.name||address,address,placeId:place.id||place.place_id||'',latitude,longitude,suburb:part(components,'sublocality_level_1')||part(components,'neighborhood'),city:part(components,'locality')||part(components,'postal_town'),province:part(components,'administrative_area_level_1'),country:part(components,'country')});
   token.current=null;setQuery('');setFocused(false);
  }catch{if(request===generation.current)setHint('You can keep your typed address and continue.');}
 };
 useEffect(()=>{let active=true;
  loadGooglePlaces().then(places=>{if(!active)return;library.current=places;setReady(true);setHint('');}).catch(()=>{if(active){setReady(false);setHint('Suggestions are unavailable. Your typed address can still be saved.');}});
  return()=>{active=false;generation.current++;};
 },[retry]);
 useEffect(()=>{
  const request=++generation.current;
  if(!ready||!focused||query.trim().length<3){setSuggestions([]);return;}
  const timer=setTimeout(async()=>{
   try{
    const places=library.current;if(!token.current&&places.AutocompleteSessionToken)token.current=new places.AutocompleteSessionToken();
    let predictions;
    if(places.AutocompleteSuggestion?.fetchAutocompleteSuggestions){const result=await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({input:query,sessionToken:token.current});predictions=result.suggestions.map(s=>s.placePrediction).filter(Boolean);}
    else if(places.AutocompleteService){predictions=await new Promise((resolve,reject)=>new places.AutocompleteService().getPlacePredictions({input:query,sessionToken:token.current},(rows,status)=>status==='OK'||status==='ZERO_RESULTS'?resolve(rows||[]):reject(Error('Unavailable'))));}
    else throw Error('Unavailable');
    if(request===generation.current){setSuggestions(predictions.slice(0,5));setHint('');}
   }catch{if(request===generation.current){setSuggestions([]);setHint('Keep your typed address, or try suggestions again.');}}
  },350);return()=>clearTimeout(timer);
 },[query,ready,focused,retry]);
 return <div className="hub-google-address"><input ref={input} value={value} onChange={event=>{generation.current++;callbacks.current.onTextChange?.(event.target.value);setQuery(event.target.value);setFocused(true);setSuggestions([]);}} onFocus={()=>{setFocused(true);if(value)setQuery(value);}} onBlur={event=>{if(!event.currentTarget.parentElement?.contains(event.relatedTarget)){generation.current++;setFocused(false);setSuggestions([]);}}} onKeyDown={event=>{if(event.key==='Escape'){generation.current++;setSuggestions([]);setFocused(false);}}} placeholder="Street, ground or landmark where you play" autoComplete="off" aria-label="Playing address" role="combobox" aria-expanded={suggestions.length>0} aria-controls={listId} aria-autocomplete="list"/>
 {suggestions.length>0&&<div className="hub-address-suggestions" id={listId} role="listbox" aria-label="Address suggestions">{suggestions.map((prediction,index)=><button type="button" role="option" aria-selected={false} key={prediction.placeId||prediction.place_id||index} onMouseDown={event=>event.preventDefault()} onClick={()=>choose(prediction)}>{prediction.text?.toString()||prediction.description}</button>)}<small>Powered by Google</small></div>}
 <small className="hub-field-hint">{hint||'Type your playing address. Google suggestions are optional.'}</small>{hint&&<button type="button" className="hub-address-retry" onClick={()=>setRetry(v=>v+1)}>Retry suggestions</button>}
 </div>;
}
