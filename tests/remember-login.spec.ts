import {test,expect} from '@playwright/test'
import {Client} from './ws-client.mjs'
test('remembered login survives a new browser context, ordinary login does not, logout clears it',async({browser})=>{
 const c=await new Client().open(),name='remember_'+Date.now().toString(36),password='Testing123!';const contexts:any[]=[]
 try{
  await c.call('REGISTER',{username:name,password,nickname:'保存状态测试'})
  const first=await browser.newContext();contexts.push(first);let page=await first.newPage();await page.goto('/');await page.getByLabel('用户名',{exact:true}).fill(name);await page.getByLabel('密码',{exact:true}).fill(password);await page.getByLabel('保存登录状态（30天）').check();await page.getByRole('button',{name:'登录，准备开跑 ↗'}).click();await expect(page.getByRole('heading',{name:'今天，和谁一起胡闹？'})).toBeVisible()
  const saved=await first.storageState();expect(JSON.stringify(saved)).not.toContain(password);await first.close()
  const second=await browser.newContext({storageState:saved});contexts.push(second);page=await second.newPage();await page.goto('/');await expect(page.getByRole('heading',{name:'今天，和谁一起胡闹？'})).toBeVisible()
  await page.clock.setFixedTime(Date.now()+31*60*1000);await page.reload();await expect(page.getByRole('heading',{name:'今天，和谁一起胡闹？'})).toBeVisible()
  await page.getByRole('button',{name:'退出登录',exact:true}).click();await expect(page.getByLabel('用户名',{exact:true})).toBeVisible();expect(await page.evaluate(()=>localStorage.getItem('sports-saved-session'))).toBeNull()
  await page.getByLabel('用户名',{exact:true}).fill(name);await page.getByLabel('密码',{exact:true}).fill(password);await page.getByLabel('保存登录状态（30天）').uncheck();await page.getByRole('button',{name:'登录，准备开跑 ↗'}).click();await expect(page.getByRole('heading',{name:'今天，和谁一起胡闹？'})).toBeVisible()
  const ordinary=await second.storageState();await second.close();const third=await browser.newContext({storageState:ordinary});contexts.push(third);page=await third.newPage();await page.goto('/');await expect(page.getByLabel('用户名',{exact:true})).toBeVisible()
 }finally{c.close();for(const ctx of contexts)await ctx.close()}
})
