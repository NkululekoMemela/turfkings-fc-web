import React,{useEffect,useRef,useState} from 'react';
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
 const input=useRef(null),host=useRef(null),callbacks=useRef({value,onTextChange,onPlaceSelected}),[error,setError]=useState(''),[ready,setReady]=useState(false),[modern,setModern]=useState(false),[retry,setRetry]=useState(0),[classic,setClassic]=useState(false);
 callbacks.current={value,onTextChange,onPlaceSelected};
 useEffect(()=>{let active=true,listener,element,removeModern;setError('');setReady(false);
  const select=place=>{
   const location=place.geometry?.location||place.location,latitude=location?.lat?.(),longitude=location?.lng?.(),address=place.formatted_address||place.formattedAddress||'',components=place.address_components||place.addressComponents;
   if(!(place.place_id||place.id)||!Number.isFinite(latitude)||!Number.isFinite(longitude)||!address){setError('Choose a full address or venue from the suggestions.');return;}
   callbacks.current.onPlaceSelected?.({venueName:place.name||place.displayName||address,address,suburb:part(components,'sublocality')||part(components,'sublocality_level_1')||part(components,'neighborhood'),city:part(components,'locality')||part(components,'postal_town')||part(components,'administrative_area_level_2'),province:part(components,'administrative_area_level_1'),country:part(components,'country'),placeId:place.place_id||place.id||'',latitude,longitude});setError('');
  };
  loadGooglePlaces().then(places=>{if(!active)return;
   // Existing Maps customers keep the established widget; initialise once, never per keystroke.
   if((classic||!places.PlaceAutocompleteElement)&&places.Autocomplete){try{const widget=new places.Autocomplete(input.current,{fields:['name','formatted_address','geometry','address_components','place_id']});listener=widget.addListener('place_changed',()=>select(widget.getPlace()));setModern(false);setReady(true);return;}catch{/* New customers use the supported widget below. */}}
   if(!places.PlaceAutocompleteElement)throw Error('Places autocomplete is unavailable for this Maps configuration.');
   element=new places.PlaceAutocompleteElement();element.placeholder=callbacks.current.value?`Search: ${callbacks.current.value}`:'Search your address or football venue';element.style.colorScheme='light';
   const changed=async event=>{try{const place=event.placePrediction.toPlace();await place.fetchFields({fields:['id','displayName','formattedAddress','location','addressComponents']});if(active)select(place);}catch{if(active)setError('Could not read that address. Please choose it again.');}};
   const failed=()=>{if(!active)return;if(!classic&&places.Autocomplete){setClassic(true);return;}setError('Google rejected address search. Check Places access, billing and this app’s key restrictions.');};
   const editing=()=>callbacks.current.onTextChange?.('');element.addEventListener('input',editing);element.addEventListener('gmp-select',changed);element.addEventListener('gmp-error',failed);removeModern=()=>{element.removeEventListener('input',editing);element.removeEventListener('gmp-select',changed);element.removeEventListener('gmp-error',failed);element.remove();};host.current?.appendChild(element);setModern(true);setReady(true);
  }).catch(problem=>active&&setError(problem.message));
  return()=>{active=false;listener?.remove?.();removeModern?.();};
 },[retry,classic]);
 return <div className="hub-google-address"><div ref={host}/><input ref={input} hidden={modern} value={value} onChange={event=>callbacks.current.onTextChange?.(event.target.value)} placeholder="Search your address or football venue" autoComplete="off" aria-label="Search address with Google"/>{modern&&value&&<small>Selected: {value}</small>}{error?<><small role="alert">{error}</small><button type="button" onClick={()=>setRetry(value=>value+1)}>Retry address search</button></>:<small className="hub-field-hint">{ready?'Choose a Google suggestion to save the exact location.':'Connecting address search…'}</small>}</div>;
}
