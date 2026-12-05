import React,{useEffect,useState} from "react";
import {fieldLogoStudioRequest} from "../storage/fieldLogoStudioGateway.js";
import "./ClubYearStats.css";
export default function ClubYearStats({clubId,userId}){
  const currentYear=Number(new Intl.DateTimeFormat("en-ZA",{
    timeZone:"Africa/Johannesburg",year:"numeric"
  }).format(new Date()));
  const [open,setOpen]=useState(false),[year,setYear]=useState(currentYear);
  const [loaded,setLoaded]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [search,setSearch]=useState("");
  const key=JSON.stringify([clubId,userId,year]);
  useEffect(()=>{
    if(!open)return;
    const controller=new AbortController();let active=true;
    setBusy(true);setError("");setLoaded(null);
    fieldLogoStudioRequest({action:"clubYearStats",clubId,year,environment:"official"},controller.signal)
      .then(report=>{if(active)setLoaded({key,report});})
      .catch(reason=>{if(active&&reason.name!=="AbortError")setError(reason.message);})
      .finally(()=>{if(active)setBusy(false);});
    return()=>{active=false;controller.abort();};
  },[open,key]);
  const report=loaded?.key===key?loaded.report:null;
  const years=[...new Set([currentYear,currentYear-1,currentYear-2,year,...(report?.years||[])])].sort((a,b)=>b-a);
  const leaders=(title,rows)=><section className="club-year-leaders">
    <h3>{title}</h3>{rows.length?<ol>{rows.map(row=><li key={row.id}>
      <span>{row.name}</span><strong>{row.total}</strong>
    </li>)}</ol>:<p className="muted">No recorded totals for this year.</p>}
  </section>;
  return <details className="card club-year-stats" onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary><span>Club year in numbers<small>Captain and administrator report</small></span></summary>
    {open&&<div className="club-year-content">
      <label>Calendar year <select value={year} onChange={event=>setYear(Number(event.target.value))}>
        {years.map(value=><option key={value} value={value}>{value}</option>)}
      </select></label>
      <p className="muted">Official Mini-league and Friendly matches combined.</p>
      {busy&&<p role="status">Loading Club totals…</p>}
      {error&&<p role="alert">{error}</p>}
      {report&&<>
        <div className="club-year-grid">
          {leaders("Top 5 goalscorers",report.goals)}
          {leaders("Top 5 assisters",report.assists)}
          {leaders("Top 5 clean sheets",report.cleanSheets)}
          {leaders("Top 5 attendance",report.attendance.filter(row=>row.attended>0).slice(0,5).map(row=>({...row,total:row.attended+" / "+row.totalDays+" · "+(row.percent===null?"—":row.percent+"%")})))}
        </div>
        <p className="muted">Attendance ranks recorded playing dates, not the number of individual games. Each date counts once across both formats.</p>
        <details className="club-year-attendance-all">
          <summary>View all attendance rankings</summary>
          <label>Find a player<input type="search" placeholder="Search a player, e.g. Mark" value={search} onChange={event=>setSearch(event.target.value)}/></label>
          <ol className="club-year-attendance-list">{report.attendance.map(row=>({...row,rank:1+report.attendance.filter(other=>other.attended>row.attended).length})).filter(row=>row.name.toLowerCase().includes(search.trim().toLowerCase())).map(row=><li key={row.id}>
            <details><summary><span className="club-year-attendance-rank">{row.rank}</span><span>{row.name}<small>{row.gamesPlayed} games · {row.percent===null?"No dated records":row.percent+"% of recorded Club dates"}</small></span><strong>{row.attended} / {row.totalDays}<small>dates</small></strong></summary>
            <p className="muted">Recorded dates attended</p>
            {row.dates?.length?<ul className="club-year-attendance-dates">{[...row.dates].sort().reverse().map(date=><li key={date}>{new Date(date+"T12:00:00+02:00").toLocaleDateString("en-ZA",{day:"numeric",month:"short",year:"numeric",timeZone:"Africa/Johannesburg"})}</li>)}</ul>:<p className="muted">No confirmed attendance recorded for this player in {year}.</p>}
            </details>
          </li>)}</ol>
          {!report.attendance.some(row=>row.name.toLowerCase().includes(search.trim().toLowerCase()))&&<p className="muted">No matching player.</p>}
        </details>
        {report.unmatchedAttendance?.length>0&&<details className="club-year-attendance-all"><summary>Historical names needing a member link ({report.unmatchedAttendance.length})</summary><p className="muted">These confirmed appearances could not be safely linked to a current member. They are excluded from player rankings until the name or member link is corrected.</p><ul>{report.unmatchedAttendance.map(row=><li key={row.name}>{row.name} · {row.dates.length} recorded dates</li>)}</ul></details>}
        {!report.recordedDays&&<p className="muted">No dated attendance records for this year.</p>}
        {report.undated>0&&<p className="muted">Some historical records have no usable date and are excluded from yearly totals.</p>}
      </>}
    </div>}
  </details>;
}
