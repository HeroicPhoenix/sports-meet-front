import {adminPassword} from './admin-credentials.mjs'
import {chromium,expect} from '@playwright/test'
import {Client} from './ws-client.mjs'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const roles=JSON.parse(readFileSync('tests/fixtures/roles.json','utf8')),roleName=id=>roles.find(r=>r.id===id)?.name||id
const counts=process.argv.slice(2).map(Number);if(!counts.length)counts.push(6,3)
assert.ok(counts.every(n=>Number.isInteger(n)&&n>=2&&n<=6),'Player counts must be integers from 2 to 6')
mkdirSync('.local',{recursive:true})
const report={started:new Date().toISOString(),games:[],errors:[]};const clients=[],contexts=[]
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})
const connect=async()=>{const c=await new Client().open();clients.push(c);return c}
try{
 const admin=await connect();await admin.login('admin',adminPassword())
 for(const count of counts){
  const result={players:count,accounts:[],actions:0,phases:[],races:[],turnOrderChoices:0};report.games.push(result)
  const prefix=`qa${count}_`+Date.now().toString(36),players=[]
  for(let i=0;i<count;i++){
   const username=prefix+'_'+(i+1),password=process.env.MULTIPLAYER_TEST_PASSWORD||'MultiPlayer123!';await admin.call('USER_CREATE',{username,password,nickname:`${count}人选手${i+1}`,role:'USER'});result.accounts.push({username})
   const c=await connect();await c.login(username,password)
   const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});contexts.push(context);const page=await context.newPage();page.on('pageerror',e=>report.errors.push(e.message))
   await page.goto('http://localhost:5173');await page.getByLabel('用户名',{exact:true}).fill(username);await page.getByLabel('密码',{exact:true}).fill(password);await page.getByRole('button',{name:'登录，准备开跑 ↗'}).click();await expect(page.locator('.avatar-button')).toBeVisible()
   players.push({c,page})
  }
  const owner=players[0];await owner.page.getByLabel('房间名称').fill(`${count}人完整联机验收`);await owner.page.getByRole('button',{name:'创建房间 ↗'}).click();await expect(owner.page.locator('.waiting-room')).toBeVisible();const room=(await owner.c.sync()).room;result.room=room.code
  for(const {page} of players.slice(1)){await page.getByLabel('房间码',{exact:true}).fill(room.code);await page.getByRole('button',{name:'加入房间 →',exact:true}).click();await expect(page.locator('.waiting-room')).toBeVisible()}
  for(const {page} of players){await page.getByRole('button',{name:'我准备好了 ✓'}).click();await expect(page.getByRole('button',{name:'取消准备',exact:true})).toBeVisible()}
  await owner.page.getByRole('button',{name:'全员开跑 ↗'}).click();const member=new Map();for(const p of players)member.set((await p.c.sync()).room.myMemberId,p)
  let reconnected=false
  for(let step=0;step<2500;step++){
   const g=(await owner.c.sync()).game;result.gameId=g.id;result.phase=g.phase;result.actions=step
   if(!result.phases.includes(g.phase))result.phases.push(g.phase);if(!result.races.includes(g.race))result.races.push(g.race)
   if(step%25===0)console.log(JSON.stringify({players:count,step,phase:g.phase,race:g.race}))
   if(g.phase==='ENGINE_PAUSED')throw new Error(`Game paused: ${g.pauseReason}`)
   if(g.phase==='MATCH_RESULT'){
    for(const {page,c} of players){await expect(page.getByText('胡闹落幕，快乐不散场。',{exact:true})).toBeVisible();assert.deepEqual((await c.sync()).game.scores,g.scores)}
    const verified=await admin.call('REPLAY_VERIFY',{gameId:g.id});assert.equal(verified.verified,true);result.checkpoints=verified.checkpoints;result.scores=g.scores;assert.equal(result.races.length,4);assert.equal(g.racers.length,6)
    let cursor=-1,frames=0;while(true){const replay=await owner.c.call('REPLAY_FRAMES',{gameId:g.id,afterVersion:cursor});frames+=replay.frames.length;if(!replay.hasMore)break;cursor=replay.throughVersion}assert.equal(frames,verified.checkpoints);result.replayFrames=frames
    await owner.page.screenshot({path:`.local/${count}-player-result.png`});console.log('PASS '+count+' players '+verified.checkpoints+' checkpoints');break
   }
   if(g.phase==='DRAFT'){
    const {page}=member.get(g.draftPlayer);
    await page.locator('.draft-section').getByRole('button',{name:roleName(g.display[0]),exact:true}).click()
   }else if(g.phase==='SELECT_RACERS'){
    for(const {c,page} of players){const own=(await c.sync()).game;if(own.mySelection.length)continue;for(const id of own.hand.slice(0,own.entrants))await page.locator('.draft-section').getByRole('button',{name:roleName(id),exact:true}).click();await page.getByRole('button',{name:'锁定本轮阵容 →'}).click()}
   }else if(g.phase==='RACE_RESULT')await owner.page.getByRole('button',{name:/进入下一轮|查看最终成绩/}).click()
   else{
    if(!g.waitingFor){await new Promise(r=>setTimeout(r,30));continue}
    if(!reconnected){await owner.page.reload();await expect(owner.page.locator('.track-stage')).toBeVisible();await owner.page.screenshot({path:`.local/${count}-player-race.png`});assert.equal((await owner.c.sync()).game.id,g.id);reconnected=true}
    const {c,page}=member.get(g.waitingFor),d=(await c.sync()).game.decision
    const option=d.kind==='TURN_ORDER'?(result.turnOrderChoices++,Object.keys(d.options).at(-1)):d.options.NO?'NO':d.options.LEGS?'LEGS':d.options.ROLL?'ROLL':d.options.KEEP?'KEEP':Object.keys(d.options)[0]
    const ui=await page.evaluate(async({option,d,g})=>{const p=await import('/src/presentation.ts');const target=p.mapTargets({...g,decision:d}).find(t=>t.key===option);return {target:target?.position,label:option==='KEEP'?`保留 ${g.die} 点`:p.readable(d.options[option],g)}},{option,d,g})
    if(ui.target!==undefined){await page.getByRole('button',{name:'在地图上选择目标',exact:true}).click();await page.locator(`[data-cell="${ui.target}"]`).click();const confirm=page.getByRole('button',{name:'确认执行能力',exact:true});await expect(confirm).toBeVisible();if(await confirm.isDisabled())await page.locator('.target-choice:not(:disabled)').first().click();await confirm.click()}
    else await page.locator('.decision-options').getByRole('button',{name:ui.label,exact:true}).click()
   }
   await expect.poll(async()=>(await owner.c.sync()).game.version,{timeout:10000}).toBeGreaterThan(g.version)
  }
  assert.equal(result.phase,'MATCH_RESULT');if(count===3)assert.ok(result.turnOrderChoices>0);assert.deepEqual(report.errors,[])
  for(const p of players){p.c.close();await p.page.context().close()}
  writeFileSync('.local/multiplayer-report.json',JSON.stringify(report,null,2))
 }
 report.completed=new Date().toISOString()
}catch(e){report.failure=e.stack;for(let i=0;i<contexts.length;i++)for(const page of contexts[i].pages())await page.screenshot({path:`.local/multiplayer-failure-${i}.png`}).catch(()=>{});console.error(e);process.exitCode=1}
finally{writeFileSync('.local/multiplayer-report.json',JSON.stringify(report,null,2));for(const c of clients)c.close();await browser.close()}
