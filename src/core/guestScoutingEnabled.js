import {activeFirebaseProjectId} from '../firebaseConfig.js';
// Enable the production rollout explicitly only after its services/rules are promoted.
export const guestScoutingEnabled=activeFirebaseProjectId==='five-asides-near-me-staging'||import.meta.env.VITE_GUEST_SCOUTING==='1';
