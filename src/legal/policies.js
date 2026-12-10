import {BOOKING_TERMS} from './bookingTerms.js';
export const OPERATOR={name:'5 Asides Near Me',email:'support@5asidesnearme.com'};
export const COMMON_TERMS=[
 ['Agreement and support',`Your agreement is with ${OPERATOR.name}. Use accurate details and keep your sign-in secure. Contact ${OPERATOR.email} for help or to challenge a restriction. South African law applies. These terms do not limit rights or liability that the law does not allow us to exclude.`],
 ['Content and conduct','You keep ownership of your uploads and allow us to store and display them to provide the service. Share only content you have permission to use. Impersonation, harassment, fraud and unlawful fundraising are prohibited. Administrators may moderate their spaces; FANM may restrict misuse and preserve relevant evidence.'],
 ['Football and service availability','Football can cause injury. Follow venue rules and use suitable equipment. Match records and ratings may be corrected. Availability depends partly on network and third-party services. Fields remain responsible for legally required venue safety measures.'],
 ['Changes and complaints','Contact support about a complaint or disputed decision. Material changes to these terms will be presented for fresh acceptance before they apply to continued use.'],
];
export const PRIVACY_TERMS=[
 ['Information we use','We process account and contact details, verification profile photos, Club and Field memberships, match records, shared media, verification evidence and payment status to provide services, verify authority, support users and prevent misuse. Verification applicants share their request with the selected verifier or FANM reviewer. Administrators see information needed for their role; other users see published profiles, match data and content you share.'],
 ['Location, providers and payments','Location permission helps find nearby Clubs; you may decline it. Technical logs support operation and security. Payment providers process payment details under their own notices. Hosting, authentication, messaging and storage providers may process information outside South Africa with applicable safeguards.'],
 ['Retention and your rights',`We retain information only for its purpose, lawful obligations or legitimate disputes, then delete or de-identify it. Retention periods differ by record. Contact our Information Officer at ${OPERATOR.email} to request access or correction, applicable deletion, or to object to processing. You may complain to South Africa’s Information Regulator.`],
 ['Security and communications','We use role-based access controls and investigate suspected misuse. Essential account, match and safety messages support the service. Acceptance does not subscribe you to marketing: promotional communications require a separate lawful basis and an available opt-out.'],
];
const clubSpecific=[
 ['Club authority and verification','Club setup can continue while the organiser’s identity check is pending. Pending setup does not mean the Club or organiser has been independently verified. An independently approved Field manager normally receives an in-app request to confirm the playing relationship. FANM may alternatively record a verification call to the Field’s approved management number. Clubs using free community grounds may apply for FANM review through an independently checked league, association or municipal sports contact. Creating an application, sending a message or obtaining teammate votes does not itself verify authority.'],
 ['Club responsibilities and payments','Club organisers manage signup, squads, communications and the accuracy of their information. Authority confirmation does not verify a bank account or enable payments. Payment-provider verification and the approved receiving-account process remain separate. Check the named supplier, full price and cancellation policy before paying.'],
];
const fieldSpecific=[
 ['Field authority and staff','Field managers must be authorised to represent their venue, appoint staff and publish its information. Club members do not become Field staff by joining a competition. Officials record authorised matches; the Field handles sporting decisions and communicates competition rules.'],
 ['Field confirmations and services','Only independently approved Field owners or active managers may confirm Club relationships they know. They must not verify themselves or a Club they represent. Confirmations record a playing relationship and recognised organiser, not financial approval. Fields must provide a reachable management phone number and keep it current. This supports independent checks and fallback calls; app notifications are the usual confirmation route. Fields remain responsible for their location, prices, availability and venue-specific booking terms.'],
];
export const LEGAL={
 club:{version:'club-2026-12-10-1',title:'Club Terms of Service and Privacy Notice',sections:[...COMMON_TERMS,...clubSpecific,...BOOKING_TERMS,...PRIVACY_TERMS]},
 field:{version:'field-2026-12-09-1',title:'Field Terms of Service and Privacy Notice',sections:[...COMMON_TERMS,...fieldSpecific,...BOOKING_TERMS,...PRIVACY_TERMS]},
};
// Public pages show shared text once. Each signed role agreement remains self-contained.
export function publicLegalGroups(){return [
 {title:'General platform terms',sections:COMMON_TERMS},
 {title:'Club responsibilities',sections:clubSpecific},
 {title:'Field responsibilities',sections:fieldSpecific},
 {title:'Privacy notice',sections:PRIVACY_TERMS},
];}
export function legalText(scope){const document=LEGAL[scope];return [document.title,document.version,...document.sections.flat()].join('\n');}
