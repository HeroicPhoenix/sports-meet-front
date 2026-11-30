import {adminPassword} from './admin-credentials.mjs'
import {Client} from './ws-client.mjs'
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {openSync,writeFileSync} from 'node:fs'
const backendScript=process.env.BACKEND_START_SCRIPT
if(!backendScript)throw new Error('请设置独立后端的绝对启动脚本路径 BACKEND_START_SCRIPT；此测试会重启本机 8080 后端')
const sleep=n=>new Promise(r=>setTimeout(r,n))
const admin=await new Client().open();await admin.login('admin',adminPassword());const suffix=Date.now().toString(36)
const players=[]
for(const i of [1,2]){const name=`restart_${suffix}_${i}`;await admin.call('USER_CREATE',{username:name,password:'Restart123!',nickname:`重启验证${i}`,role:'USER'});const c=await new Client().open();await c.login(name,'Restart123!');players.push(c)}
const [a,b]=players;const room=await a.call('ROOM_CREATE',{name:'进程重启恢复验证'});await b.call('ROOM_JOIN',{code:room.code});for(const c of players){let v=await c.sync();await c.call('ROOM_READY',{ready:true},v.room.version)}let v=await a.sync();await a.call('ROOM_START',{},v.room.version)
const member=new Map();for(const c of players){v=await c.sync();member.set(v.room.myMemberId,c)}
while(true){v=await a.sync();const g=v.game;if(g.phase==='DRAFT')await member.get(g.draftPlayer).game('PICK_DRAFT',{card:g.display[0]});else if(g.phase==='SELECT_RACERS'){for(const c of players){const d=await c.sync();if(!d.game.mySelection.length)await c.game('SELECT_RACERS',{cards:d.game.hand.slice(0,2)})}}else break}
v=await a.sync();const controller=member.get(v.game.waitingFor),before=await controller.sync();assert.ok(before.game.decision)
const originalToken=controller.token;const oldPid=execFileSync('lsof',['-t','-iTCP:8080','-sTCP:LISTEN'],{encoding:'utf8'}).trim().split('\n')[0];process.kill(Number(oldPid),'SIGTERM');for(const c of [...players,admin])c.close();await sleep(800)
const log=openSync('.local/backend.log','a');const child=spawn(backendScript,[],{cwd:process.cwd(),detached:true,stdio:['ignore',log,log]});child.unref();writeFileSync('.local/backend.pid',String(child.pid))
let restored
for(let i=0;i<40;i++){try{restored=await new Client().open();break}catch{await sleep(250)}}assert.ok(restored,'backend should restart');await restored.call('AUTH',{token:originalToken});const after=await restored.sync();assert.equal(after.game.id,before.game.id);assert.equal(after.game.version,before.game.version);assert.deepEqual(after.game.decision,before.game.decision)
const d=after.game.decision,option=d.options.NO?'NO':d.options.ROLL?'ROLL':Object.keys(d.options)[0];await restored.game('DECIDE',{decisionId:d.id,option});const progressed=await restored.sync();assert.equal(progressed.game.version,after.game.version+1)
const admin2=await new Client().open();await admin2.login('admin',adminPassword());const replay=await admin2.call('REPLAY_VERIFY',{gameId:before.game.id});assert.equal(replay.verified,true)
const result={passed:true,gameId:before.game.id,restoredDecision:d.kind,versionBefore:before.game.version,versionAfter:progressed.game.version,replay};writeFileSync('.local/restart-report.json',JSON.stringify(result,null,2));console.log(result)
const rooms=await admin2.call('ROOM_LIST');const target=rooms.find(r=>r.id===room.roomId);await admin2.call('ROOM_ABORT',{roomId:room.roomId,reason:'重启恢复验收完成'},target.version)
restored.close();admin2.close();setTimeout(()=>process.exit(0),100)
