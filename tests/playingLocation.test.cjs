const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const draft={clubName:'Town FC',venueName:'Open community ground',address:'Open ground, Main Road',suburb:'Wynberg',city:'Cape Town',country:'South Africa',playDay:'Wednesday',playTime:'17:30',playEndTime:'19:00',timezone:'Africa/Johannesburg',founderFirstName:'Sam',founderSurname:'Captain',captainEmail:'captain@example.test',captainWhatsApp:'+27760000000'};
test('A typed Club playing address advances signup without a registered Field or Google pin',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../src/components/HomePage_HUB/HomePage_HUB_SignupModal.jsx'),'utf8');
 const code=source.slice(source.indexOf('  function validateStep(stepNumber) {'),source.indexOf('  function validateBeforeSubmit()'));
 const validate=new Function('clubDraft','clubId','isValidEmail',code+';return validateStep(1)');
 assert.equal(validate({...draft,venueName:''},'town-fc',()=>true),'');assert.match(validate({...draft,venueName:'',address:''},'town-fc',()=>true),/address/);
});
