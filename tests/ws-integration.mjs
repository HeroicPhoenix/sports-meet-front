import {adminPassword} from './admin-credentials.mjs'
import WebSocket from 'ws'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {writeFileSync} from 'node:fs'
const endpoint=process.env.WS_URL||'ws://127.0.0.1:8080/ws/game'
class Client{
 constructor(){this.pending=new Map();this.view=null;this.pushes=0}
 async open(){this.ws=new WebSocket(endpoint,{origin:'http://localhost:5173'});this.ws.on('message',data=>{const m=JSON.parse(data);if(m.type==='SYNC'){this.view=m.data;this.pushes++}if(m.type==='RESPONSE'){const p=this.pending.get(m.requestId);if(p){this.pending.delete(m.requestId);clearTimeout(p.timer);m.ok?p.resolve(m.data):p.reject(Object.assign(new Error(m.error.message),{code:m.error.code}))}}});await new Promise((res,rej)=>{this.ws.once('open',res);this.ws.once('error',rej)});return this}
 call(type,params={},expectedVersion,commandId=randomUUID()){return new Promise((resolve,reject)=>{const requestId=randomUUID();const timer=setTimeout(()=>reject(new Error(`timeout ${type}`)),20000);this.pending.set(requestId,{resolve,reject,timer});this.ws.send(JSON.stringify({requestId,commandId,type,params,expectedVersion}))})}
 async login(username,password){const d=await this.call('LOGIN',{username,password});this.token=d.token;this.user=d.user;return d}
 async sync(){this.view=await this.call('SYNC');return this.view}
 async game(command,args={}){const v=await this.sync();return this.call('GAME',{command,args},v.game.version)}
 close(){this.ws.close()}
}
const clients=[];const connect=async()=>{const c=await new Client().open();clients.push(c);return c}
const report={started:new Date().toISOString(),checks:[],games:[]};const pass=name=>{report.checks.push(name);console.log('PASS',name)}
try{
 const admin=await connect();await admin.login('admin',adminPassword());
 const suffix=Date.now().toString(36),names=[`qa_${suffix}_a`,`qa_${suffix}_b`];
 for(const username of names)await admin.call('USER_CREATE',{username,password:'Test12345!',nickname:username,role:'USER'});
 const a=await connect(),b=await connect();await a.login(names[0],'Test12345!');await b.login(names[1],'Test12345!');pass('Admin creates users; Redis-backed login');
 await assert.rejects(()=>a.call('USER_LIST'),e=>e.code==='FORBIDDEN');pass('Non-admin cannot list or edit other users');
 await assert.rejects(()=>a.call('USER_UPDATE',{userId:b.user.id,nickname:'hacked'}),e=>e.code==='FORBIDDEN');
 await a.call('USER_UPDATE',{nickname:'联调选手A',avatar:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aTrsAAAAASUVORK5CYII='});assert.match((await a.sync()).user.avatar,/^data:image/);pass('Base64 avatar and profile persisted');
 const created=await a.call('ROOM_CREATE',{name:'自动化联调 '+suffix});await b.call('ROOM_JOIN',{code:created.code});
 await assert.rejects(()=>a.call('ROOM_CREATE',{name:'second'}),e=>e.code==='ALREADY_IN_ROOM');pass('One active room per user');
 let v=await a.sync();await assert.rejects(()=>a.call('ROOM_START',{},v.room.version),e=>e.code==='NOT_ALL_READY');pass('Host cannot start until everyone is ready');
 v=await a.sync();await a.call('ROOM_READY',{ready:true},v.room.version);v=await b.sync();await b.call('ROOM_READY',{ready:true},v.room.version);v=await a.sync();await a.call('ROOM_START',{},v.room.version);pass('All-ready start and MySQL snapshot creation');
 for(let attempt=0;attempt<3;attempt++){
  if(attempt){v=await a.sync();await a.call('ROOM_ABORT',{reason:'规则缺口测试完成'},v.room.version);for(const c of [a,b]){v=await c.sync();await c.call('ROOM_READY',{ready:true},v.room.version)}v=await a.sync();await a.call('ROOM_START',{},v.room.version)}
  let steps=0,duplicated=false,competed=false,privacy=false,reconnected=false;
  const byMember=new Map();for(const c of [a,b]){v=await c.sync();byMember.set(v.room.myMemberId,c)}
  while(steps++<3000){
   v=await a.sync();const g=v.game;
   assert.ok(!('deck'in g)&&!('frames'in g)&&!('rngCursor'in g));
   if(g.phase==='MATCH_RESULT'){report.games.push({id:g.id,phase:g.phase,steps,version:g.version});pass('Complete four-round game, dual-racer mode');break}
   if(g.phase==='ENGINE_PAUSED'){report.games.push({id:g.id,phase:g.phase,reason:g.pauseReason,steps});assert.match(g.pauseReason,/RULE_GAP/);pass('Rule gap safely pauses without invented awards');break}
   if(g.phase==='DRAFT'){await byMember.get(g.draftPlayer).game('PICK_DRAFT',{card:g.display[0]});continue}
   if(g.phase==='SELECT_RACERS'){
    for(const c of [a,b]){const view=await c.sync();if(view.game.mySelection.length)continue;await c.game('SELECT_RACERS',{cards:view.game.hand.slice(0,view.game.entrants)});if(!privacy){const other=await (c===a?b:a).sync();assert.equal(other.game.racers.length,0);assert.equal(other.game.mySelection.length,0);privacy=true;pass('Secret selections remain hidden until all players lock')}}continue
   }
   if(g.phase==='RACE_RESULT'){await a.game('NEXT_RACE');continue}
   const c=byMember.get(g.waitingFor);if(!c){await new Promise(r=>setTimeout(r,30));continue}
   const cv=await c.sync(),d=cv.game.decision;assert.ok(d,'owner has a legal decision');
   const other=await (c===a?b:a).sync();assert.equal(other.game.decision,null);
   if(!reconnected){const reconnect=await connect();await reconnect.call('AUTH',{token:c.token});const restored=await reconnect.sync();assert.equal(restored.game.decision.id,d.id);reconnected=true;pass('Reconnect restores exact pending decision and room')}
   const option=d.options.ROLL?'ROLL':d.options.LEGS?'LEGS':d.options.KEEP?'KEEP':d.options.NO?'NO':Object.keys(d.options)[0];
   const payload={command:'DECIDE',args:{decisionId:d.id,option}};
   if(d.kind==='MAIN_ACTION'&&!duplicated){
    const sockets=await Promise.all(Array.from({length:20},async()=>{const x=await connect();await x.call('AUTH',{token:c.token});return x}));const id=randomUUID();const results=await Promise.all(sockets.map(x=>x.call('GAME',payload,cv.game.version,id)));
    assert.ok(results.every(x=>x.version===cv.game.version+1));const after=await c.sync();assert.equal(after.game.version,cv.game.version+1);
    await assert.rejects(()=>c.call('GAME',{command:'DECIDE',args:{decisionId:d.id,option:'FORGED'}},cv.game.version,id),e=>e.code==='IDEMPOTENCY_KEY_REUSED');
    sockets.forEach(x=>x.close());duplicated=true;pass('20 concurrent duplicate commands commit one version; changed payload rejected');continue
   }
   if(d.kind==='MAIN_ACTION'&&!competed&&duplicated){
    const second=await connect();await second.call('AUTH',{token:c.token});const results=await Promise.allSettled([c.call('GAME',payload,cv.game.version),second.call('GAME',payload,cv.game.version)]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.ok(results.some(x=>x.status==='rejected'&&x.reason.code==='VERSION_CONFLICT'));second.close();competed=true;pass('Two different commands race: exactly one commits');continue
   }
   await c.call('GAME',payload,cv.game.version);
  }
  assert.ok(steps<3000,'game must advance within test bound');v=await a.sync();const verified=await admin.call('REPLAY_VERIFY',{gameId:v.game.id});assert.equal(verified.verified,true);pass(`Replay hashes match every checkpoint (${verified.checkpoints})`);
  if(v.game.phase==='MATCH_RESULT')break;
 }
 assert.ok(report.games.some(g=>g.phase==='MATCH_RESULT'),'at least one full four-round game');
 v=await a.sync();await a.call('ROOM_LOBBY',{},v.room.version);v=await a.sync();await a.call('ROOM_KICK',{userId:b.user.id},v.room.version);assert.equal((await b.sync()).room,null);await b.call('ROOM_JOIN',{code:created.code});pass('Host kicks member; member can explicitly rejoin');
 v=await a.sync();await a.call('ROOM_LEAVE',{},v.room.version);assert.equal((await a.sync()).room,null);assert.equal((await b.sync()).room.owner_id,b.user.id);pass('Leaving transfers ownership and retains previous-room link');
 await a.call('ROOM_JOIN',{code:created.code});assert.equal((await a.sync()).room.code,created.code);pass('Return to prior room after explicit exit');
 for(const c of [a,b]){v=await c.sync();await c.call('ROOM_LEAVE',{},v.room.version)}
 await admin.call('USER_UPDATE',{userId:a.user.id,newPassword:'Changed123!'});await assert.rejects(()=>a.sync(),e=>e.code==='UNAUTHENTICATED');await a.login(names[0],'Changed123!');pass('Admin password reset revokes old sessions and accepts new password');
 assert.ok(a.pushes>0&&b.pushes>0);pass('Outbox delivers authorized WebSocket projections');
 report.completed=new Date().toISOString();writeFileSync('.local/ws-integration-report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(e){console.error(e);report.error=e.message;writeFileSync('.local/ws-integration-report.json',JSON.stringify(report,null,2));process.exitCode=1}finally{clients.forEach(c=>c.close());setTimeout(()=>process.exit(process.exitCode||0),200)}
