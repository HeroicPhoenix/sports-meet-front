import {adminPassword} from './admin-credentials.mjs'
import {test,expect} from '@playwright/test'
import {Client} from './ws-client.mjs'
test('switch rooms from UI, preserve room on failure, configure cleanup and dissolve one room',async({page})=>{
 await page.addInitScript(()=>{const Native=window.WebSocket;(window as any).gameSockets=[];window.WebSocket=class extends Native{constructor(url:string|URL,protocols?:string|string[]){super(url,protocols);if(String(url).includes('/ws/game'))(window as any).gameSockets.push(this)}}})
 const admin=await new Client().open(),a=await new Client().open(),b=await new Client().open();let first:any,second:any
 try{
  await admin.login('admin',adminPassword());const suffix=Date.now().toString(36),username='rooms_'+suffix+'a',other='rooms_'+suffix+'b'
  for(const name of [username,other])await admin.call('USER_CREATE',{username:name,password:'Rooms123!',nickname:name,role:'USER'})
  await a.login(username,'Rooms123!');await b.login(other,'Rooms123!');first=await a.call('ROOM_CREATE',{name:'换房起点 '+suffix});second=await b.call('ROOM_CREATE',{name:'换房终点 '+suffix})
  await page.goto('/');await page.getByLabel('用户名',{exact:true}).fill(username);await page.getByLabel('密码',{exact:true}).fill('Rooms123!');await page.getByRole('button',{name:'登录，准备开跑 ↗'}).click()
  await page.getByText('切换房间',{exact:true}).click();await page.getByLabel('目标房间码').fill(second.code);await page.getByRole('button',{name:'加入并退出原房间'}).click();await expect(page.getByRole('heading',{name:'换房终点 '+suffix})).toBeVisible()
  expect((await a.sync()).room.id).toBe(second.roomId);expect((await admin.call('ROOM_LIST')).some((r:any)=>r.id===first.roomId)).toBe(false)
  await page.getByLabel('目标房间码').fill('ZZZZZZZZ');await page.getByRole('button',{name:'加入并退出原房间'}).click();await expect(page.getByRole('alert')).toContainText('房间不存在');expect((await a.sync()).room.id).toBe(second.roomId)
  await page.evaluate(()=>sessionStorage.clear());await page.reload();await page.getByLabel('用户名',{exact:true}).fill('admin');await page.getByLabel('密码',{exact:true}).fill(adminPassword());await page.getByRole('button',{name:'登录，准备开跑 ↗'}).click();await page.getByRole('button',{name:'管理',exact:true}).click();await page.getByRole('button',{name:'房间',exact:true}).click()
  const policy=await admin.call('ROOM_POLICY');await expect(page.getByLabel('自动解散时限（分钟）')).toHaveValue(String(policy.idleMinutes));await page.getByRole('button',{name:'保存并立即生效'}).click();await expect(page.getByText(/配置已生效，本次解散/)).toBeVisible()
  page.once('dialog',dialog=>dialog.dismiss());await page.getByRole('button',{name:'解散全部房间',exact:true}).click();expect((await a.sync()).room.id).toBe(second.roomId)
  page.once('dialog',dialog=>dialog.accept());await page.locator('.admin-user').filter({hasText:'换房终点 '+suffix}).getByRole('button',{name:'解散房间',exact:true}).click();await expect.poll(async()=>(await a.sync()).room).toBeNull();expect((await b.sync()).room).toBeNull()
  const stale=await admin.sync();await page.getByRole('button',{name:'← 返回游戏',exact:true}).click();await page.getByRole('button',{name:'退出登录',exact:true}).click();await expect(page.getByLabel('用户名',{exact:true})).toBeVisible()
  await page.evaluate(data=>{const socket=(window as any).gameSockets.at(-1);socket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({type:'SYNC',data})}))},stale);await expect(page.getByLabel('用户名',{exact:true})).toBeVisible()
 }finally{for(const room of [first,second])if(room)await admin.call('ADMIN_ROOM_CLOSE',{roomId:room.roomId}).catch(()=>{});for(const c of [admin,a,b])c.close()}
})
