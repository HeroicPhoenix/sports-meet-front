import {adminPassword} from './admin-credentials.mjs'
import {test,expect} from '@playwright/test'
import {Client} from './ws-client.mjs'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
test('history and replay download full gzip JSON diagnostic records',async({page})=>{
 await page.setViewportSize({width:390,height:844})
 const admin=await new Client().open(),a=await new Client().open(),b=await new Client().open();let room:any
 const suffix=Date.now().toString(36),name='export_'+suffix,password='Testing123!'
 try{
  await admin.login('admin',adminPassword());for(const username of [name,name+'b'])await admin.call('USER_CREATE',{username,password,nickname:username,role:'USER'})
  await a.login(name,password);await b.login(name+'b',password);room=await a.call('ROOM_CREATE',{name:'导出验收'});await b.call('ROOM_JOIN',{code:room.code});for(const c of [a,b])await c.call('ROOM_READY',{ready:true},(await c.sync()).room.version);await a.call('ROOM_START',{},(await a.sync()).room.version);const game=(await a.sync()).game
  await expect(a.call('GAME_DEBUG_EXPORT_START',{gameId:game.id})).rejects.toMatchObject({code:'FORBIDDEN'})
  await a.call('ROOM_ABORT',{reason:'导出故障现场'},(await a.sync()).room.version);await admin.call('ADMIN_ROOM_CLOSE',{roomId:room.roomId})
  await page.goto('/');await page.getByLabel('用户名',{exact:true}).fill(name);await page.getByLabel('密码',{exact:true}).fill(password);await page.getByRole('button',{name:'登录，准备开跑 ↗'}).click();await page.getByRole('button',{name:'历史比赛',exact:true}).click();await page.locator('.modal select').selectOption(game.id)
  await expect(page.getByRole('button',{name:'下载调试记录',exact:true})).toHaveCount(0)
  for(const type of ['GAME_DEBUG_EXPORT_START','GAME_DEBUG_EXPORT_CHUNK','GAME_DEBUG_EXPORT_CLOSE'])await expect(a.call(type,{gameId:game.id,exportId:'fake',index:0})).rejects.toMatchObject({code:'FORBIDDEN'})
  await page.getByRole('button',{name:'关闭',exact:true}).click();await page.getByRole('button',{name:'回合回放',exact:true}).click();await expect(page.locator('.replay-panel')).toBeVisible();await expect(page.getByRole('button',{name:'下载调试记录',exact:true})).toHaveCount(0)
  await page.getByRole('button',{name:'关闭回放',exact:true}).click();await page.getByRole('button',{name:'退出登录',exact:true}).click();await expect(page.getByLabel('用户名',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'登录，准备开跑 ↗'})).toBeEnabled()
  await page.getByLabel('用户名',{exact:true}).fill('admin');await page.getByLabel('密码',{exact:true}).fill(adminPassword());await page.getByRole('button',{name:'登录，准备开跑 ↗'}).click();await page.getByRole('button',{name:'历史比赛',exact:true}).click();await page.locator('.modal select').selectOption(game.id)
  async function download(){const pending=page.waitForEvent('download');await page.getByRole('button',{name:'下载调试记录',exact:true}).click();const file=await pending;expect(file.suggestedFilename()).toBe(`sports-meet-debug-${game.id}.json.gz`);return JSON.parse(gunzipSync(readFileSync((await file.path())!)).toString('utf8'))}
  const first=await download();expect(first.format).toBe('sports-meet-debug');expect(first.game.id).toBe(game.id);expect(first.events.length).toBeGreaterThan(0);expect(first.checkpoints.length).toBeGreaterThan(0);expect(first.randomDraws.length).toBeGreaterThan(0);expect(first.members).toHaveLength(2);expect(first.game.seed_cipher).toBeUndefined();expect(JSON.stringify(first)).not.toContain(password);expect(JSON.stringify(first)).not.toContain('password_hash')
  await page.getByRole('button',{name:'关闭',exact:true}).click();await page.getByRole('button',{name:'回合回放',exact:true}).click();await expect(page.locator('.replay-panel')).toBeVisible();const second=await download();expect(second.checkpoints).toEqual(first.checkpoints);expect(second.events).toEqual(first.events)
 }finally{if(room)await admin.call('ADMIN_ROOM_CLOSE',{roomId:room.roomId}).catch(()=>{});for(const c of [admin,a,b])c.close()}
})
