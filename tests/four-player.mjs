import {adminPassword} from './admin-credentials.mjs'
import {Client} from './ws-client.mjs'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const clients=[],report={started:new Date().toISOString(),accounts:[],checks:[],games:[]}
const connect=async()=>{const c=await new Client().open();clients.push(c);return c}
try{
 const admin=await connect();await admin.login('admin',adminPassword())
 const prefix='four_'+Date.now().toString(36)
 const players=[]
 for(let i=1;i<=4;i++){const username=prefix+'_'+i,password=process.env.MULTIPLAYER_TEST_PASSWORD||'FourPlayer123!';await admin.call('USER_CREATE',{username,password,nickname:'四人验收'+i,role:'USER'});const c=await connect();await c.login(username,password);players.push(c);report.accounts.push({username})}
 const config=await admin.call('SPEECH_GET');assert.equal(config.roles.SCOOCHER.other,'带我一个！');assert.equal(config.roles.DICEMONGER.other,'谢谢惠顾')
 await assert.rejects(()=>players[0].call('SPEECH_SAVE',config),e=>e.code==='FORBIDDEN')
 const changed=await admin.call('SPEECH_SAVE',config);assert.equal(changed.version,config.version+1);await assert.rejects(()=>admin.call('SPEECH_SAVE',config),e=>e.code==='VERSION_CONFLICT');report.checks.push('speech defaults, administrator authorization, optimistic version conflict')
 const created=await players[0].call('ROOM_CREATE',{name:'四账户完整四轮验收 '+prefix});for(const c of players.slice(1))await c.call('ROOM_JOIN',{code:created.code})
 const map=new Map();for(const c of players){const v=await c.sync();map.set(v.room.myMemberId,c)}
 for(let attempt=0;attempt<4;attempt++){
  for(const c of players){const v=await c.sync();await c.call('ROOM_READY',{ready:true},v.room.version)}let v=await players[0].sync();await players[0].call('ROOM_START',{},v.room.version)
  let steps=0;const phases=new Set(),races=new Set();
  while(steps++<2500){
   v=await players[0].sync();const g=v.game;phases.add(g.phase);races.add(g.race)
   if(['ENGINE_PAUSED','MATCH_RESULT'].includes(g.phase))break
   if(g.phase==='DRAFT'){await map.get(g.draftPlayer).game('PICK_DRAFT',{card:g.display[0]});continue}
   if(g.phase==='SELECT_RACERS'){for(const c of players){const own=(await c.sync()).game;if(!own.mySelection.length)await c.game('SELECT_RACERS',{cards:own.hand.slice(0,own.entrants)})}continue}
   if(g.phase==='RACE_RESULT'){await players[0].game('NEXT_RACE');continue}
   if(!g.waitingFor){await new Promise(r=>setTimeout(r,50));continue}
   const c=map.get(g.waitingFor),d=(await c.sync()).game.decision
   const option=d.options.LEGS?'LEGS':d.options.ROLL?'ROLL':d.options.KEEP?'KEEP':d.options.NO?'NO':Object.keys(d.options)[0]
   await c.game('DECIDE',{decisionId:d.id,option})
  }
  assert.ok(steps<2500);v=await players[0].sync();const g=v.game;const entry={id:g.id,phase:g.phase,reason:g.pauseReason,version:g.version,steps,scores:g.scores};report.games.push(entry)
  const verified=await admin.call('REPLAY_VERIFY',{gameId:g.id});assert.equal(verified.verified,true);entry.checkpoints=verified.checkpoints
  let cursor=-1,more=true,count=0,lastVersion=-1;const replayTurns=new Set()
  while(more){const page=await players[1].call('REPLAY_FRAMES',{gameId:g.id,afterVersion:cursor});for(const frame of page.frames){assert.ok(frame.version>lastVersion);lastVersion=frame.version;count++;replayTurns.add(frame.race+':'+frame.turn);for(const secret of ['deck','frames','rngCursor','draws','selections'])assert.ok(!(secret in frame))}cursor=page.throughVersion;more=page.hasMore}
  assert.equal(count,verified.checkpoints);entry.replayFrames=count;entry.turns=replayTurns.size
  console.log(JSON.stringify(entry))
  if(g.phase==='MATCH_RESULT'){assert.equal(races.size,4);assert.equal(g.racers.length,4);report.checks.push('four authenticated players completed all four rounds','every checkpoint deterministic replay verified','entire match paginated replay has no hidden engine state');break}
  assert.match(g.pauseReason,/RULE_GAP/);await players[0].call('ROOM_ABORT',{reason:'记录规则缺口后重开四人验收'},v.room.version)
 }
 assert.ok(report.games.some(g=>g.phase==='MATCH_RESULT'))
 const outsider=await connect();await outsider.login('demo1','Runner123!');await assert.rejects(()=>outsider.call('REPLAY_FRAMES',{gameId:report.games.at(-1).id}),e=>e.code==='FORBIDDEN');report.checks.push('unrelated user cannot read replay')
 report.completed=new Date().toISOString();report.room=created;console.log('PASS four-player full match')
}catch(e){report.error=e.stack;console.error(e);process.exitCode=1}finally{writeFileSync('.local/four-player-report.json',JSON.stringify(report,null,2));clients.forEach(c=>c.close())}
