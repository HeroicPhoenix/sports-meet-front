import {adminPassword} from './admin-credentials.mjs'
import {test,expect} from '@playwright/test'
import {Client} from './ws-client.mjs'

test('refresh and reconnect restore authoritative room, game or lobby',async({page,context})=>{
 const admin=await new Client().open(),a=await new Client().open(),b=await new Client().open();const rooms:any[]=[]
 const suffix=Date.now().toString(36),username='restore_'+suffix,password='Restore123!'
 await page.addInitScript(()=>{const Native=window.WebSocket;(window as any).gameSockets=[];window.WebSocket=class extends Native{constructor(url:string|URL,protocols?:string|string[]){super(url,protocols);(window as any).gameSockets.push(this)}}})
 const disconnect=async()=>{await context.setOffline(true);await page.evaluate(()=>(window as any).gameSockets.at(-1).close());await expect(page.getByRole('heading',{name:'正在恢复房间与比赛…'})).toBeVisible()}
 try{
  await admin.login('admin',adminPassword())
  for(const name of [username,username+'b'])await admin.call('USER_CREATE',{username:name,password,nickname:name,role:'USER'})
  await a.login(username,password);await b.login(username+'b',password)
  const first=await a.call('ROOM_CREATE',{name:'恢复原房 '+suffix});rooms.push(first)
  const second=await b.call('ROOM_CREATE',{name:'恢复新房 '+suffix});rooms.push(second)
  await page.goto('/');await page.getByLabel('用户名',{exact:true}).fill(username);await page.getByLabel('密码',{exact:true}).fill(password);await page.getByRole('button',{name:'登录，准备开跑 ↗'}).click()
  await expect(page.getByRole('heading',{name:'恢复原房 '+suffix})).toBeVisible()
  await page.reload();await expect(page.getByRole('heading',{name:'恢复原房 '+suffix})).toBeVisible();await expect(page.getByLabel('用户名',{exact:true})).toHaveCount(0)
  await disconnect();await a.call('ROOM_JOIN',{code:second.code});await context.setOffline(false)
  await expect(page.getByRole('heading',{name:'恢复新房 '+suffix})).toBeVisible()
  await a.call('ROOM_READY',{ready:true},(await a.sync()).room.version);await b.call('ROOM_READY',{ready:true},(await b.sync()).room.version);await b.call('ROOM_START',{},(await b.sync()).room.version)
  await expect(page.locator('.draft-section')).toBeVisible()
  const before=await a.sync();await page.reload();await expect(page.locator('.draft-section')).toBeVisible();expect((await a.sync()).game.id).toBe(before.game.id)
  await disconnect();await context.setOffline(false);await expect(page.locator('.draft-section')).toBeVisible();expect((await a.sync()).game.version).toBe(before.game.version)
  const members=new Map([[(await a.sync()).room.myMemberId,a],[(await b.sync()).room.myMemberId,b]])
  for(let i=0;i<36;i++){const g=(await a.sync()).game;if(g.phase!=='DRAFT')break;await members.get(g.draftPlayer)!.game('PICK_DRAFT',{card:g.display[0]})}
  for(const c of [a,b]){const g=(await c.sync()).game;await c.game('SELECT_RACERS',{cards:g.hand.slice(0,g.entrants)})}
  await expect(page.locator('.track-stage')).toBeVisible()
  const racing=(await a.sync()).game
  await page.reload();await expect(page.locator('.track-stage')).toBeVisible()
  await disconnect();await context.setOffline(false);await expect(page.locator('.track-stage')).toBeVisible()
  const restored=(await a.sync()).game;expect(restored.id).toBe(racing.id);expect(restored.version).toBe(racing.version);expect(restored.decision).toEqual(racing.decision)
  await disconnect();await admin.call('ADMIN_ROOM_CLOSE',{roomId:second.roomId});await context.setOffline(false)
  await expect(page.getByRole('heading',{name:'今天，和谁一起胡闹？'})).toBeVisible();await page.reload();await expect(page.getByRole('heading',{name:'今天，和谁一起胡闹？'})).toBeVisible();expect((await a.sync()).room).toBeNull()
 }finally{await context.setOffline(false);for(const r of rooms)await admin.call('ADMIN_ROOM_CLOSE',{roomId:r.roomId}).catch(()=>{});for(const c of [admin,a,b])c.close()}
})
