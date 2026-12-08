function nextFieldMatchNotice(season, clubId = '', matchDayId = '') {
  const fixtures = (season?.fixtures || []).filter(f => f.status === 'scheduled' &&
    (!clubId || [f.clubAId, f.clubBId].includes(clubId)) &&
    (!matchDayId || f.matchDayId === matchDayId) && season?.liveMatches?.[f.id]?.status !== 'live');
  const local = f => {
    const day = (season?.matchDays || []).find(d => d.id === f.matchDayId);
    const stamp = String(f.scheduledLocal || '');
    return {date: /^\d{4}-\d{2}-\d{2}/.test(stamp) ? stamp.slice(0, 10) : String(day?.dateLocal || ''),
      time: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(stamp) ? stamp.slice(11, 16) : ''};
  };
  fixtures.sort((a,b) => {const x=local(a),y=local(b);return `${x.date || '9999'}T${x.time || '99:99'}`.localeCompare(`${y.date || '9999'}T${y.time || '99:99'}`);});
  if (!fixtures.length) return '';
  const {date,time} = local(fixtures[0]);
  const parsed = new Date(`${date}T12:00:00Z`);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10) === date;
  const day = validDate ? new Intl.DateTimeFormat('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(parsed) : 'Date TBC';
  const kickoff = /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? `${time} SAST` : 'Kickoff TBC';
  return `${day} · ${kickoff}`;
}
module.exports = {nextFieldMatchNotice};
