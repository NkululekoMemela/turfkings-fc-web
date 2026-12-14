import {activeFirebaseProjectId} from '../firebaseConfig.js';
// Scouting is available in the production and DEV applications.
export const guestScoutingEnabled=['five-asides-near-me','five-asides-near-me-staging'].includes(activeFirebaseProjectId)||import.meta.env.VITE_GUEST_SCOUTING==='1';
