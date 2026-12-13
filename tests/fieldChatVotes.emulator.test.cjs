const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const {initializeTestEnvironment, assertFails, assertSucceeds} = require('@firebase/rules-unit-testing');
const {doc, setDoc, deleteDoc, getDoc, serverTimestamp} = require('firebase/firestore');
let env;
const venue = 'chat-vote-field', club = 'chat-vote-club', uid = 'PlayerABC';
const match = `venue__${venue}__season__1`;
const account = {email: 'player@example.test', email_verified: true, name: 'Google Name'};
test.before(async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw Error('Use the Firestore emulator.');
  env = await initializeTestEnvironment({projectId: 'demo-fanm-social', firestore: {
    rules: fs.readFileSync(path.resolve(__dirname, '../firestore.rules'), 'utf8')
  }});
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, `leagueVenues/${venue}`), {ownerUid: 'owner', league: {activeSeason: {id: 'season'}}});
    await setDoc(doc(db, `clubs/${club}`), {name: 'Home Club'});
    await setDoc(doc(db, `leagueVenues/${venue}/video_highlights/${match}/raw/clip`), {status:'approved'});
    await setDoc(doc(db, `clubFieldMemberships/${club}`), {status: 'active', venueId: venue});
    await setDoc(doc(db, `clubs/${club}/members/member`), {uid, email: account.email, status: 'active', displayName: 'Player Name'});
  });
});
test.after(async () => env?.cleanup());
const message = senderName => ({text: 'Good match', senderUid: uid, senderName,
  senderRole: 'club_member', clubId: club, clubName: 'Home Club',
  createdAt: serverTimestamp(), createdAtMs: Date.now(), reactionsByUser: {}});
test('A verified member with a displayName can enter Field chat and post under that stored name', async () => {
  const db = env.authenticatedContext(uid, account).firestore();
  await assertSucceeds(setDoc(doc(db, `leagueVenues/${venue}/chatParticipants/${uid}`), {clubId: club, memberId: 'member'}));
  await assertSucceeds(setDoc(doc(db, `leagueVenues/${venue}/chatMessages/good`), message('Player Name')));
  await assertFails(setDoc(doc(db, `leagueVenues/${venue}/chatMessages/impersonate`), message('Somebody Else')));
  await assertSucceeds(getDoc(doc(db, `leagueVenues/${venue}/chatMessages/good`)));
});
test('Fallback name does not let another account claim the member or a spectator send messages', async () => {
  const db = env.authenticatedContext('outsider', account).firestore();
  await assertFails(setDoc(doc(db, `leagueVenues/${venue}/chatParticipants/outsider`), {clubId: club, memberId: 'member'}));
  await assertFails(setDoc(doc(db, `leagueVenues/${venue}/chatMessages/outsider`), {...message('Player Name'), senderUid: 'outsider'}));
});
test('A signed-in viewer can keep and remove their own Field vote without match-operator rights', async () => {
  const db = env.authenticatedContext(uid, account).firestore();
  const votePath = `leagueVenues/${venue}/video_highlights/${match}/likes/clip__${uid.toLowerCase()}`;
  const vote = {matchId: match, clipId: 'clip', userId: uid.toLowerCase(), userName: 'Player Name', clubId: venue, category: 'goal', likedAtISO: new Date().toISOString(), likedAtServer: serverTimestamp()};
  await assertSucceeds(setDoc(doc(db, votePath), vote));
  const saved = await assertSucceeds(getDoc(doc(db, votePath)));
  if (!saved.exists()) throw Error('Vote was not persisted.');
  await assertFails(deleteDoc(doc(env.authenticatedContext('other', account).firestore(), votePath)));
  await assertSucceeds(deleteDoc(doc(db, votePath)));
  await assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), votePath), vote));
  await assertFails(setDoc(doc(env.authenticatedContext(uid, {...account, email_verified: false}).firestore(), votePath), vote));
  await assertFails(setDoc(doc(db, votePath), {...vote, userId: 'other'}));
});

test('The actual Field and Club vote writers keep an explicit like on a repeated request', async () => {
  const db = env.authenticatedContext(uid, account).firestore();
  for (const file of ['venueVideoHighlightsRepository.js', 'VideoHighlightsRepository.js']) {
    const source = fs.readFileSync(path.resolve(__dirname, '../src/storage', file), 'utf8');
    const start = source.indexOf('export async function toggleHighlightLike');
    const end = source.indexOf('/**', start + 10);
    const fragment = source.slice(start, end).replace('export ', '');
    const target = doc(db, `leagueVenues/${venue}/video_highlights/${match}/likes/clip__${uid.toLowerCase()}`);
    const toggle = Function('highlightLikeDoc', 'DEFAULT_CLUB_ID', 'getDoc', 'setDoc', 'deleteDoc', 'serverTimestamp', 'cleanFirestorePayload',
      fragment + '; return toggleHighlightLike;')(() => target, venue, getDoc, setDoc, deleteDoc, serverTimestamp, value => value);
    const input = {matchId: match, clipId: 'clip', userId: uid.toLowerCase(), userName: 'Player', clubId: venue, desiredLiked: true};
    await toggle(input);
    await toggle(input);
    if (!(await getDoc(target)).exists()) throw Error(file + ': repeating like removed the vote');
    await toggle({...input, desiredLiked: false});
    await toggle({...input, desiredLiked: false});
    if ((await getDoc(target)).exists()) throw Error(file + ': unlike was not persisted');
  }
});

test('Scoped legacy Field fixture votes work without manufacturing a second match bucket',async()=>{
 const db=env.authenticatedContext(uid,account).firestore(),legacy='match-12';
 await env.withSecurityRulesDisabled(async context=>setDoc(doc(context.firestore(),`leagueVenues/${venue}/video_highlights/${legacy}/raw/clip`),{status:'approved'}));
 const target=doc(db,`leagueVenues/${venue}/video_highlights/${legacy}/likes/clip__${uid.toLowerCase()}`);
 await assertSucceeds(setDoc(target,{matchId:legacy,clipId:'clip',userId:uid.toLowerCase(),userName:'Player',clubId:venue,category:'goal'}));
 await assertSucceeds(deleteDoc(target));
 await assertFails(setDoc(target,{matchId:legacy,clipId:'missing',userId:uid.toLowerCase(),userName:'Player',clubId:venue,category:'goal'}));
});
