import {adminPassword} from './admin-credentials.mjs'
import {test,expect} from '@playwright/test'
import {Client} from './ws-client.mjs'
test('database role edits and speech apply only to newly created rooms, including replay',async({page,browser})=>{
 const admin=await new Client().open(),old=await new Client().open(),fresh=await new Client().open(),guest=await new Client().open();const clients=[admin,old,fresh,guest],rooms:string[]=[]
 const suffix=Date.now().toString(36);let original:any,lines:any;const ctx=await browser.newContext();const memberPage=await ctx.newPage()
 async function login(p:any,name:string,password:string){await p.goto('/');await p.getByLabel('用户名',{exact:true}).fill(name);await p.getByLabel('密码',{exact:true}).fill(password);await p.getByRole('button',{name:'登录，准备开跑 ↗'}).click();await expect(p.locator('.avatar-button')).toBeVisible()}
 try{
  await admin.login('admin',adminPassword());original=await admin.call('ROLE_GET');lines=await admin.call('SPEECH_GET')
  for(const [i,c] of [old,fresh,guest].entries()){const name='catalog_'+suffix+'_'+i;await admin.call('USER_CREATE',{username:name,password:'Testing123!',nickname:name,role:'USER'});await c.login(name,'Testing123!')}
  const oldRoom=await old.call('ROOM_CREATE',{name:'旧配置房间'});rooms.push(oldRoom.roomId);const before=(await old.sync()).presentation
  await login(memberPage,'catalog_'+suffix+'_0','Testing123!');await memberPage.getByRole('button',{name:'角色图鉴',exact:true}).click();await expect(memberPage.getByRole('button',{name:'炼金术士',exact:true})).toBeVisible()
  await login(page,'admin',adminPassword());await page.getByRole('button',{name:'管理',exact:true}).click();await page.getByRole('button',{name:'角色资料',exact:true}).click()
  await page.getByLabel('ALCHEMIST名称',{exact:true}).fill('测试炼金大师');await page.getByLabel('ALCHEMIST描述',{exact:true}).fill('数据库中的新版技能描述');await page.getByRole('button',{name:'保存角色资料',exact:true}).click();await expect(page.getByRole('status')).toContainText('仅对之后新建的房间生效')
  await page.getByRole('button',{name:'角色气泡',exact:true}).click();await page.getByLabel('测试炼金大师自己触发',{exact:true}).fill('我来施法');await page.getByLabel('测试炼金大师别人触发',{exact:true}).fill('一起施法');await page.getByLabel('测试炼金大师被绊倒',{exact:true}).fill('哎呦喂');await page.getByRole('button',{name:'保存气泡设置',exact:true}).click();await expect(page.getByRole('status')).toContainText('仅对之后新建的房间生效')
  expect((await old.sync()).presentation).toEqual(before);await memberPage.reload();await memberPage.getByRole('button',{name:'角色图鉴',exact:true}).click();await expect(memberPage.getByRole('button',{name:'炼金术士',exact:true})).toBeVisible();await expect(memberPage.getByRole('button',{name:'测试炼金大师',exact:true})).toHaveCount(0)
  const newRoom=await fresh.call('ROOM_CREATE',{name:'新配置房间'});rooms.push(newRoom.roomId);const updated=(await fresh.sync()).presentation
  expect(updated.roles.find((r:any)=>r.id==='ALCHEMIST')).toMatchObject({name:'测试炼金大师',description:'数据库中的新版技能描述'});expect(updated.speech.roles.ALCHEMIST).toEqual({self:'我来施法',other:'一起施法',trip:'哎呦喂'})
  await memberPage.evaluate(()=>sessionStorage.clear());await memberPage.reload();await login(memberPage,'catalog_'+suffix+'_1','Testing123!');await memberPage.getByRole('button',{name:'角色图鉴',exact:true}).click();await expect(memberPage.getByRole('button',{name:'测试炼金大师',exact:true})).toContainText('数据库中的新版技能描述')
  await guest.call('ROOM_JOIN',{code:newRoom.code});for(const c of [fresh,guest])await c.call('ROOM_READY',{ready:true},(await c.sync()).room.version);await fresh.call('ROOM_START',{},(await fresh.sync()).room.version);const game=(await fresh.sync()).game
  const edit=await admin.call('ROLE_GET');edit.roles.find((r:any)=>r.id==='ALCHEMIST').name='再改一次';await admin.call('ROLE_SAVE',edit)
  expect((await fresh.sync()).game.presentation).toEqual(updated);const frames=await fresh.call('REPLAY_FRAMES',{gameId:game.id});expect(frames.frames[0].presentation).toEqual(updated)
  await expect(guest.call('ROLE_SAVE',edit)).rejects.toMatchObject({code:'FORBIDDEN'})
 }finally{
  if(original){const current=await admin.call('ROLE_GET');await admin.call('ROLE_SAVE',{...original,version:current.version})}
  if(lines){const current=await admin.call('SPEECH_GET');await admin.call('SPEECH_SAVE',{...lines,version:current.version})}
  for(const roomId of rooms)await admin.call('ADMIN_ROOM_CLOSE',{roomId}).catch(()=>{})
  for(const c of clients)c.close();await ctx.close()
 }
})
