import {adminPassword} from './admin-credentials.mjs'
import {Client} from './ws-client.mjs'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const clients=[],rooms=[],report=[];let admin
async function open(){const c=await new Client().open();clients.push(c);return c}
try{
 admin=await open();await admin.login('admin',adminPassword())
 for(const count of [6,3]){
  const players=[],prefix='rules'+count+'_'+Date.now().toString(36)
  for(let i=0;i<count;i++){const username=prefix+'_'+i;await admin.call('USER_CREATE',{username,password:'Testing123!',nickname:username,role:'USER'});const c=await open();await c.login(username,'Testing123!');players.push(c)}
  const owner=players[0],room=await owner.call('ROOM_CREATE',{name:'规则修复验收'+count});rooms.push(room.roomId)
  for(const c of players.slice(1))await c.call('ROOM_JOIN',{code:room.code})
  const members=new Map();for(const c of players){let view=await c.sync();members.set(view.room.myMemberId,c);await c.call('ROOM_READY',{ready:true},view.room.version)}
  await owner.call('ROOM_START',{},(await owner.sync()).room.version)
  const phases=new Set(),seen=new Set();let final
  for(let i=0;i<2000;i++){
   const g=(await owner.sync()).game;phases.add(g.phase);final=g
   if(i%50===0)console.log(JSON.stringify({count,step:i,phase:g.phase,race:g.race}))
   for(const e of g.events||[])if(e.type==='AbilityUseAccepted')seen.add(e.data.ability)
   assert.notEqual(g.phase,'ENGINE_PAUSED',g.pauseReason)
   if(g.phase==='MATCH_RESULT')break
   if(g.phase==='DRAFT'){const priority=['LEAPTOAD','SCOOCHER','STICKLER'];const card=priority.find(r=>g.display.includes(r))||g.display.find(r=>!['MOUTH','MASTERMIND'].includes(r))||g.display[0];await members.get(g.draftPlayer).game('PICK_DRAFT',{card})}
   else if(g.phase==='SELECT_RACERS'){for(const c of players){const own=(await c.sync()).game;if(!own.mySelection.length)await c.game('SELECT_RACERS',{cards:own.hand.slice(0,own.entrants)})}}
   else if(g.phase==='RACE_RESULT')await owner.game('NEXT_RACE')
   else if(g.waitingFor){const c=members.get(g.waitingFor),d=(await c.sync()).game.decision;const option=d.options.ROLL?'ROLL':d.options.KEEP?'KEEP':d.options.NO?'NO':Object.keys(d.options)[0];await c.game('DECIDE',{decisionId:d.id,option})}
   else await new Promise(resolve=>setTimeout(resolve,25))
  }
  assert.equal(final.phase,'MATCH_RESULT');assert.equal(final.awards.length,8);assert.equal(final.standings.length,count)
  assert.deepEqual(final.winners,final.standings.filter(r=>r.rank===1).map(r=>r.player))
  assert.equal(final.standings.reduce((sum,r)=>sum+r.podiums,0),8)
  const replay=await admin.call('REPLAY_VERIFY',{gameId:final.id});assert.equal(replay.verified,true)
  report.push({count,game:final.id,checkpoints:replay.checkpoints,standings:final.standings,abilities:[...seen]});console.log('PASS '+count+' players '+replay.checkpoints+' checkpoints')
 }
}finally{writeFileSync('.local/rules-acceptance.json',JSON.stringify(report,null,2));for(const roomId of rooms)await admin.call('ADMIN_ROOM_CLOSE',{roomId}).catch(()=>{});for(const c of clients)c.close()}
