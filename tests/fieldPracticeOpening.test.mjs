import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../src/components/VenueLiveMatchRuntime.jsx',import.meta.url),'utf8');
const start=source.indexOf('  const [liveState, setLiveState] = useState(()=>{');
const a=source.indexOf('()=>{',start)+5,b=source.indexOf('\n  });',a);
const body=source.slice(a,b);
const scope={environment:'practice',venueId:'field',seasonId:'season',practiceSessionId:'session'};
const live={...scope,status:'live',liveMatchController:{uid:'owner',deviceId:'phone'},confirmedLineupSnapshot:{a:{positions:{p1:'Player'}}}};
function seed(initial=live,options={}){const args={initialBoothState:initial,scope,canOperateMatch:true,viewerOnly:false,auth:{currentUser:{uid:'owner'}},refereeDeviceId:'phone',recoverFieldClock:value=>value,...options};return new Function(...Object.keys(args),body)(...Object.values(args));}
test('freshly started Practice match renders from its returned live data without waiting for a listener',()=>assert.equal(seed(),live));
test('another session, account, device or read-only role cannot reuse a control snapshot',()=>{for(const initial of [{...live,practiceSessionId:'other'},{...live,environment:'official'},{...live,seasonId:'other'},{...live,status:'completed'},{...live,liveMatchController:{uid:'other',deviceId:'phone'}},{...live,liveMatchController:{uid:'owner',deviceId:'other'}}])assert.equal(seed(initial),null);assert.equal(seed(live,{viewerOnly:true}),null);assert.equal(seed(live,{canOperateMatch:false}),null);});
