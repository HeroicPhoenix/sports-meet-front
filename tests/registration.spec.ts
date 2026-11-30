import {adminPassword} from './admin-credentials.mjs'
import {test,expect} from '@playwright/test'
import {Client} from './ws-client.mjs'
test('admin page controls registration and tracks single-use codes on mobile',async({page,browser})=>{
 const admin=await new Client().open(),guest=await new Client().open();const ctx=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true}),visitor=await ctx.newPage();let original:any
 const name='invite_'+Date.now().toString(36),password='Testing123!'
 try{
  await admin.login('admin',adminPassword());original=await admin.call('REGISTRATION_POLICY')
  await page.setViewportSize({width:360,height:800});await page.goto('/');await page.getByLabel('用户名',{exact:true}).fill('admin');await page.getByLabel('密码',{exact:true}).fill(adminPassword());await page.getByRole('button',{name:'登录，准备开跑 ↗'}).click();await page.getByRole('button',{name:'管理',exact:true}).click()
  await expect(page).toHaveURL(/#\/admin$/);await expect(page.locator('main.admin-page')).toBeVisible();await expect(page.locator('.modal-backdrop')).toHaveCount(0);await expect(page.locator('.lobby-layout')).toHaveCount(0)
  await page.reload();await expect(page.locator('main.admin-page')).toBeVisible()
  await page.getByRole('button',{name:'注册管理',exact:true}).click();await page.getByLabel('开放注册',{exact:true}).uncheck();await page.getByLabel('注册时必须提供注册码').check();await page.getByRole('button',{name:'保存注册设置'}).click();await expect(page.getByRole('status')).toContainText('立即生效')
  await page.getByLabel('生成数量').fill('3');await page.getByRole('button',{name:'生成注册码',exact:true}).click();await expect(page.getByLabel('本次生成的注册码')).not.toHaveValue('');const codes=(await page.getByLabel('本次生成的注册码').inputValue()).split('\n');expect(codes).toHaveLength(3)
  await visitor.goto('/');await expect(visitor.getByText('注册暂未开放，请联系管理员。',{exact:true})).toBeVisible();await expect(visitor.getByRole('button',{name:'还没有账号？立即注册'})).toHaveCount(0)
  await expect(guest.call('REGISTER',{username:name,password,nickname:name,registrationCode:codes[0]})).rejects.toMatchObject({code:'REGISTRATION_CLOSED'})
  await page.getByLabel('开放注册',{exact:true}).check();await page.getByRole('button',{name:'保存注册设置'}).click();await expect.poll(async()=>(await admin.call('REGISTRATION_POLICY')).enabled).toBe(true)
  await visitor.reload();await visitor.getByRole('button',{name:'还没有账号？立即注册'}).click();await visitor.getByLabel('用户名',{exact:true}).fill(name);await visitor.getByLabel('昵称',{exact:true}).fill('注册码玩家');await visitor.getByLabel('密码',{exact:true}).fill(password);await visitor.getByLabel('注册码',{exact:true}).fill('invalid');await visitor.getByRole('button',{name:'注册并登录 ↗'}).click();await expect(visitor.getByRole('alert')).toContainText('注册码无效或已使用')
  await visitor.getByLabel('注册码',{exact:true}).fill(codes[0]);await visitor.getByRole('button',{name:'注册并登录 ↗'}).click();await expect(visitor.getByRole('heading',{name:'今天，和谁一起胡闹？'})).toBeVisible()
  await expect(guest.call('REGISTER',{username:name+'b',password,nickname:name,registrationCode:codes[0]})).rejects.toMatchObject({code:'INVALID_REGISTRATION_CODE'})
  await page.getByLabel('使用状态').selectOption('used');const used=page.locator('.code-entry').filter({hasText:codes[0]});await expect(used).toContainText('注册码玩家');await expect(used).toContainText(name);await expect(used).toContainText('使用时间：');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  await page.screenshot({path:'.local/registration-admin-mobile.png',fullPage:true})
  await guest.login(name,password);await expect(guest.call('REGISTRATION_CODES',{})).rejects.toMatchObject({code:'FORBIDDEN'});await expect(guest.call('REGISTRATION_CODES_GENERATE',{count:1})).rejects.toMatchObject({code:'FORBIDDEN'})
  await visitor.goto('/#/admin');await expect(visitor.getByRole('heading',{name:'需要管理员权限'})).toBeVisible();await expect(visitor.locator('.registration-admin')).toHaveCount(0)
  await page.getByRole('button',{name:'← 返回游戏'}).click();await expect(page.getByRole('heading',{name:'今天，和谁一起胡闹？'})).toBeVisible()
 }finally{if(original){const now=await admin.call('REGISTRATION_POLICY');await admin.call('ADMIN_REGISTRATION_POLICY',{...original,version:now.version})}admin.close();guest.close();await ctx.close()}
})
