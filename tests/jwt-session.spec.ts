import {adminPassword} from './admin-credentials.mjs'
import {test,expect} from '@playwright/test'
import {Client} from './ws-client.mjs'

// Run against an isolated backend with SPORTS_JWT_EXPIRE_SECONDS=60.
test('JWT silently renews and revoked credentials cannot reconnect',async({page})=>{
 const client=await new Client().open(),probe=await new Client().open()
 const username='jwt_'+Date.now().toString(36),password='Testing123!'
 try{
  await client.call('REGISTER',{username,password,nickname:'JWT验证'})
  const login=await client.login(username,password)
  expect(login.token.split('.')).toHaveLength(3)
  test.skip(login.expiresIn!==60,'Requires test backend JWT lifetime of 60 seconds')
  await page.goto('/');await page.getByLabel('用户名',{exact:true}).fill(username);await page.getByLabel('密码',{exact:true}).fill(password);await page.getByRole('button',{name:'登录，准备开跑 ↗'}).click()
  await expect(page.getByRole('heading',{name:'今天，和谁一起胡闹？'})).toBeVisible()
  const initial=await page.evaluate(()=>sessionStorage.getItem('sports-token'))
  await expect.poll(()=>page.evaluate(()=>sessionStorage.getItem('sports-token')),{timeout:60000}).not.toBe(initial)
  await page.reload();await expect(page.getByRole('heading',{name:'今天，和谁一起胡闹？'})).toBeVisible()
  const saved=await page.evaluate(()=>({token:sessionStorage.getItem('sports-token'),refresh:sessionStorage.getItem('sports-refresh')}))
  await page.getByRole('button',{name:'退出登录',exact:true}).click();await expect(page.getByLabel('用户名',{exact:true})).toBeVisible()
  await expect.poll(async()=>{try{await probe.call('AUTH',{token:saved.token});return 'accepted'}catch(e:any){return e.code}}).toBe('UNAUTHENTICATED')
  await expect(probe.call('REFRESH',{refreshToken:saved.refresh})).rejects.toMatchObject({code:'UNAUTHENTICATED'})
  await expect.poll(()=>page.evaluate(()=>sessionStorage.getItem('sports-refresh'))).toBeNull()
  // Wait for the independent client's original JWT to expire; renewal must still work.
  await new Promise(resolve=>setTimeout(resolve,16000))
  await expect(probe.call('AUTH',{token:login.token})).rejects.toMatchObject({code:'UNAUTHENTICATED'})
  const refreshed=await client.call('REFRESH',{refreshToken:login.refreshToken});expect(refreshed.token).not.toBe(login.token)
  expect((await client.sync()).user.username).toBe(username)
  const parts=refreshed.token.split('.');parts[1]=Buffer.from(JSON.stringify({sub:'admin'})).toString('base64url')
  await expect(probe.call('AUTH',{token:parts.join('.')})).rejects.toMatchObject({code:'UNAUTHENTICATED'})
  await client.call('LOGOUT');await expect(probe.call('REFRESH',{refreshToken:login.refreshToken})).rejects.toMatchObject({code:'UNAUTHENTICATED'})
 }finally{client.close();probe.close()}
})

test('expired local access metadata renews before restoring a room',async({page})=>{
 const c=await new Client().open(),admin=await new Client().open();let room:any
 const username='jwt_room_'+Date.now().toString(36),password='Testing123!'
 try{
  await c.call('REGISTER',{username,password,nickname:'JWT恢复'})
  const login=await c.login(username,password);room=await c.call('ROOM_CREATE',{name:'JWT恢复房间'})
  await page.goto('/')
  await page.evaluate(data=>{sessionStorage.setItem('sports-token',data.token);sessionStorage.setItem('sports-refresh',data.refreshToken);sessionStorage.setItem('sports-token-expiry','1');sessionStorage.setItem('sports-activity',String(Date.now()))},login)
  await page.reload();await expect(page.getByRole('heading',{name:'JWT恢复房间',exact:true})).toBeVisible()
  await c.call('LOGOUT');await page.reload();await expect(page.getByLabel('用户名',{exact:true})).toBeVisible()
  expect(await page.evaluate(()=>sessionStorage.getItem('sports-refresh'))).toBeNull()
 }finally{if(room){await admin.login('admin',adminPassword());await admin.call('ADMIN_ROOM_CLOSE',{roomId:room.roomId})}c.close();admin.close()}
})

test('late renewal response cannot restore a logged-out identity',async({page})=>{
 const c=await new Client().open(),username='jwt_race_'+Date.now().toString(36),password='Testing123!'
 let releaseRefresh:(()=>void)|undefined,releaseLogout:(()=>void)|undefined,refreshCount=0
 await page.routeWebSocket('**/ws/game',route=>{
  const server=route.connectToServer(),types=new Map<string,string>()
  route.onMessage(message=>{const req=JSON.parse(String(message));types.set(req.requestId,req.type);if(req.type==='REFRESH')refreshCount++;server.send(message)})
  server.onMessage(message=>{const response=JSON.parse(String(message)),type=types.get(response.requestId);if(type==='REFRESH')releaseRefresh=()=>route.send(message);else if(type==='LOGOUT')releaseLogout=()=>route.send(message);else route.send(message)})
 })
 try{
  await c.call('REGISTER',{username,password,nickname:'JWT并发'})
  await page.goto('/');await page.getByLabel('用户名',{exact:true}).fill(username);await page.getByLabel('密码',{exact:true}).fill(password);await page.getByRole('button',{name:'登录，准备开跑 ↗'}).click()
  await expect(page.getByRole('heading',{name:'今天，和谁一起胡闹？'})).toBeVisible()
  await page.evaluate(()=>sessionStorage.setItem('sports-token-expiry','1'))
  await page.getByRole('button',{name:'刷新 ↻',exact:true}).click()
  await expect.poll(()=>!!releaseRefresh).toBe(true)
  await page.getByRole('button',{name:'刷新 ↻',exact:true}).click()
  expect(refreshCount).toBe(1)
  await page.getByRole('button',{name:'退出登录',exact:true}).click()
  await expect.poll(()=>!!releaseLogout).toBe(true)
  releaseRefresh!();releaseLogout!()
  await expect(page.getByLabel('用户名',{exact:true})).toBeVisible()
  await expect.poll(()=>page.evaluate(()=>sessionStorage.getItem('sports-token'))).toBeNull()
  expect(await page.evaluate(()=>sessionStorage.getItem('sports-refresh'))).toBeNull()
 }finally{c.close()}
})
