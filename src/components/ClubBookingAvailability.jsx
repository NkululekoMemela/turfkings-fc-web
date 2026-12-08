import "./ClubBookingAvailability.css";
import React,{useEffect,useState} from "react";
import {doc,runTransaction,serverTimestamp} from "firebase/firestore";
import {db} from "../firebaseConfig.js";

function monthOf(date){
  return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0");
}
export default function ClubBookingAvailability({clubId,settings,weeklyDay=3}){
  const [override,setOverride]=useState("");
  const [month,setMonth]=useState(()=>monthOf(new Date()));
  const [blocked,setBlocked]=useState([]);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
  useEffect(()=>{
    const value=settings?.signupMonthOverride || "";
    setOverride(value);
    setMonth(value || monthOf(new Date()));
    setBlocked(Array.isArray(settings?.blockedSignupDates)?settings.blockedSignupDates:[]);
  },[clubId,settings]);
  const validMonth=/^\d{4}-(0[1-9]|1[0-2])$/.test(month);
  const dates=[];
  if(validMonth){
    const [year,number]=month.split("-").map(Number);
    for(let day=1;day<=31;day++){
      const date=new Date(year,number-1,day,12);
      if(date.getMonth()!==number-1)break;
      if(date.getDay()===Number(weeklyDay)){
        dates.push({id:month+"-"+String(day).padStart(2,"0"),
          label:date.toLocaleDateString("en-ZA",{weekday:"long",day:"numeric",month:"long"})});
      }
    }
  }
  async function save(event){
    event.preventDefault();setBusy(true);setMessage("");
    try{
      if(override && !/^\d{4}-(0[1-9]|1[0-2])$/.test(override))
        throw Error("Choose a valid booking month.");
      const ref=doc(db,"clubs",clubId);
      await runTransaction(db,async tx=>{
        const snap=await tx.get(ref);
        if(!snap.exists())throw Error("Club could not be found.");
        tx.update(ref,{bookingSettings:{
          ...(snap.data().bookingSettings || {}),
          signupMonthOverride:override,
          blockedSignupDates:[...new Set(blocked)].sort()
        },updatedAt:serverTimestamp()});
      });
      setMessage("Booking month and available weeks saved.");
    }catch(error){setMessage(error.message);}
    finally{setBusy(false);}
  }
  const monthLabel=value=>{
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(value))return "";
    const [year,number]=value.split("-").map(Number);
    return new Date(year,number-1,1,12).toLocaleDateString("en-ZA",{
      month:"long",year:"numeric"
    });
  };
  const available=dates.filter(date=>!blocked.includes(date.id)).length;
  return <form onSubmit={save}
    className="club-booking-settings__form fanm-booking-availability">
    <section className="club-booking-settings__tile">
      <div className="fanm-booking-availability__heading">
        <div>
          <span className="fanm-booking-availability__eyebrow">Signup calendar</span>
          <h3>Choose when your Club plays</h3>
        </div>
        <span className="fanm-booking-availability__badge">
          {override?"Selected month":"Automatic"}
        </span>
      </div>
      <p>Open a future month early and hide weeks when your Club is taking a break.</p>

      <label className="fanm-booking-availability__field">
        Booking month shown to players
        <input type="month" value={override} disabled={busy}
          onChange={event=>{
            setOverride(event.target.value);
            if(event.target.value)setMonth(event.target.value);
          }}/>
      </label>
      <div className="fanm-booking-availability__notice">
        {override
          ? "After saving, players will see "+monthLabel(override)+"."
          : "Automatic calendar: next month opens from the 24th."}
      </div>
      <button type="button" className="secondary-btn"
        disabled={busy || !override} onClick={()=>setOverride("")}>
        Use automatic calendar
      </button>

      <div className="fanm-booking-availability__weeks">
        <label className="fanm-booking-availability__field">
          Manage playing dates in
          <input type="month" required value={month} disabled={busy}
            onChange={event=>setMonth(event.target.value)}/>
        </label>
        <p className="fanm-booking-availability__count">
          {available} of {dates.length} regular playing dates available
        </p>
        <div className="fanm-booking-availability__dates">
          {dates.map(date=>{
            const open=!blocked.includes(date.id);
            return <label key={date.id}
              className={"fanm-booking-availability__date"+(open?" is-open":"")}>
              <input type="checkbox" disabled={busy} checked={open}
                onChange={event=>setBlocked(previous=>event.target.checked
                  ?previous.filter(id=>id!==date.id):[...previous,date.id])}/>
              <span>{date.label}</span>
              <strong>{open?"Open":"Closed"}</strong>
            </label>;
          })}
        </div>
      </div>
      <p>Untick a date to hide it from new signups. Existing bookings are retained.
        Special challenge fixtures keep their own schedule.</p>
      <button className="primary-btn fanm-booking-availability__save"
        type="submit" disabled={busy} aria-busy={busy}>
        {busy?"Saving calendar…":"Save booking calendar"}
      </button>
      {message&&<p role="status" className="fanm-booking-availability__notice">
        {message}
      </p>}
    </section>
  </form>;
}
