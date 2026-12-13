import {BOOKING_TERMS} from './bookingTerms.js';
export const PLATFORM_TERMS_VERSION='2026-12-13-1';
export const OPERATOR={name:'5 Asides Near Me',email:'support@5asidesnearme.com'};
export const COMMON_TERMS=[
 ['Agreement and support',`Your agreement is with ${OPERATOR.name}. Use accurate details and keep your sign-in secure. Contact ${OPERATOR.email} for help or to challenge a restriction. South African law applies. These terms do not limit rights or liability that the law does not allow us to exclude.`],
 ['Content and conduct','You keep ownership of your uploads and allow us to store and display them to provide the service. Share only content you have permission to use. Impersonation, harassment, fraud and unlawful fundraising are prohibited. Administrators may moderate their spaces; FANM may restrict misuse and preserve relevant evidence.'],
 ['Football and service availability','Football can cause injury. Follow venue rules and use suitable equipment. Match records and ratings may be corrected. Availability depends partly on network and third-party services. Fields remain responsible for legally required venue safety measures.'],
 ['Changes and complaints','Contact support about a complaint or disputed decision. Material changes to these terms will be presented for fresh acceptance before they apply to continued use.'],
];
export const PRIVACY_TERMS=[
 ['Information we use','We process account and contact details, verification profile photos, Club and Field memberships, match records, shared media, verification evidence and payment status to provide services, verify authority, support users and prevent misuse. Applicants confirm sharing of their request with the selected Field verifier and authorised FANM reviewers, including their photo and relevant contact, playing or booking details. We retain verification decisions, reviewer notes, callback outcomes and reminders for review, security and dispute handling. Administrators see information needed for their role; other users see published profiles, match data and content you share.'],
 ['Location, providers and payments','Location permission helps find nearby Clubs; you may decline it. Technical logs support operation and security. Payment providers process payment details under their own notices. Hosting, authentication, messaging and storage providers may process information outside South Africa with applicable safeguards.'],
 ['Retention and your rights',`We retain information only for its purpose, lawful obligations or legitimate disputes, then delete or de-identify it. Retention periods differ by record. Contact our Information Officer at ${OPERATOR.email} to request access or correction, applicable deletion, or to object to processing. You may complain to South Africa’s Information Regulator.`],
 ['Security and communications','We use role-based access controls and investigate suspected misuse. Essential account, match and safety messages support the service. Acceptance does not subscribe you to marketing: promotional communications require a separate lawful basis and an available opt-out.'],
];
export const VERIFICATION_TERMS=[
 ['Club applicants','Club verification is for established groups that play regularly. Applicants must use their verified sign-in account, provide accurate names, contact and playing-address details, and upload a clear, recent photo of themselves. Keep these details current and apply only if authorised to represent the Club.'],
 ['Field confirmation','With your confirmation at submission, FANM shares your name, photo, Club and relevant playing or booking details with the selected Field management and authorised FANM reviewers. An independently approved Field manager normally receives an in-app notification to confirm that they recognise you, know the Club plays regularly and recognise your authority to represent it. They may add factual notes or choose an office reminder to check records. FANM may instead document a callback to the Field’s independently checked management number.'],
 ['Pending checks, conflicts and alternatives','Submitting an application does not itself verify authority. Setup and submission of merchant details may continue while a check is pending. No one may approve their own application or a Club they represent; these cases need independent FANM review. If a Field cannot confirm you, or the Club uses free community grounds, send alternative contacts, references or evidence for independent review, such as a league, association or municipal sports contact. A declined or incomplete check may be challenged through support.'],
 ['Payment approval is separate','FANM confirmation records a recognised Club relationship and representative; it does not establish legal ownership, verify a bank account or guarantee conduct. PayFast applies its own merchant, identity and bank-account checks. Entering PayFast details or receiving FANM confirmation does not activate PayFast payments. Live PayFast collection requires provider approval and FANM receiving-account activation. Submit provider identity and bank documents through PayFast’s approved verification channels, not public posts.'],
];
const clubSpecific=[
 ['Club responsibilities','Club organisers manage signup, squads and communications, and must keep their information accurate. Before paying, check the named supplier, full price, receiving account and cancellation policy.'],
];
const fieldSpecific=[
 ['Field authority and staff','Field managers must be authorised to represent their venue, appoint staff and publish its information. Club members do not become Field staff by joining a competition. Officials record authorised matches; the Field handles sporting decisions and communicates competition rules.'],
 ['Field verification responsibilities','Fields must provide an accurate address and a reachable management phone number, and keep both current. Only independently approved Field owners or authorised active managers may confirm Club relationships they know. Check the applicant’s photo and relevant records, give an honest decision and factual notes, and disclose conflicts of interest. Use an office reminder or request more information if unsure. Verification information must be used only for this check and related review. Fields remain responsible for their prices, availability and booking terms.'],
];
export const LEGAL={
 club:{version:`club-${PLATFORM_TERMS_VERSION}`,title:'Club Terms of Service and Privacy Notice',sections:[...COMMON_TERMS,...clubSpecific,...VERIFICATION_TERMS,...BOOKING_TERMS,...PRIVACY_TERMS]},
 field:{version:`field-${PLATFORM_TERMS_VERSION}`,title:'Field Terms of Service and Privacy Notice',sections:[...COMMON_TERMS,...fieldSpecific,...VERIFICATION_TERMS,...BOOKING_TERMS,...PRIVACY_TERMS]},
};
// Public pages show shared text once. Each signed role agreement remains self-contained.
export function publicLegalGroups(){return [
 {id:'club-verification',open:true,title:'Club identity and authority verification',sections:VERIFICATION_TERMS},
 {title:'General platform terms',sections:COMMON_TERMS},
 {title:'Club responsibilities',sections:clubSpecific},
 {title:'Field responsibilities',sections:fieldSpecific},
 {title:'Privacy notice',sections:PRIVACY_TERMS},
];}
export function legalText(scope){const document=LEGAL[scope];return [document.title,document.version,...document.sections.flat()].join('\n');}
