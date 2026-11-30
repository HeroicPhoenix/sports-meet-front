import {adminPassword} from './admin-credentials.mjs'
import {test,expect,Page} from '@playwright/test'
test('two real browsers register, join, draft, race, reconnect; mobile layout and admin',async({browser})=>{
 const desktop=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),mobile=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
 const a=await desktop.newPage(),b=await mobile.newPage();for(const page of [a,b])await page.addLocatorHandler(page.getByRole('button',{name:'开始挑选'}),async()=>{await page.getByRole('button',{name:'开始挑选'}).click()});const errors:string[]=[];for(const page of [a,b])page.on('pageerror',e=>errors.push(e.message))
 const suffix=Date.now().toString(36)
 async function register(page:Page,name:string){await page.goto('/');await page.getByRole('button',{name:'还没有账号？立即注册'}).click();await page.getByLabel('用户名',{exact:true}).fill(name);await page.getByLabel('昵称',{exact:true}).fill(name.endsWith('a')?'浏览器选手A':'浏览器选手B');await page.getByLabel('密码',{exact:true}).fill('Browser123!');await expect(page.getByRole('button',{name:'注册并登录 ↗'})).toBeEnabled();await page.getByRole('button',{name:'注册并登录 ↗'}).click();await expect(page.getByText('今天，和谁一起胡闹？')).toBeVisible()}
 await register(a,`ui_${suffix}a`);await register(b,`ui_${suffix}b`)
 await a.getByLabel('房间名称').fill('浏览器实际操作验收');await a.getByRole('button',{name:'创建房间 ↗'}).click();await expect(a.getByText('等人齐了，好戏开场。')).toBeVisible()
 const code=(await a.locator('.room-header .eyebrow').innerText()).split('/')[0].trim();await b.getByLabel('房间码',{exact:true}).fill(code);await b.getByRole('button',{name:'加入房间 →',exact:true}).click();await expect(a.locator('.player')).toHaveCount(2)
 await a.getByRole('button',{name:'我准备好了 ✓'}).click();await b.getByRole('button',{name:'我准备好了 ✓'}).click();await expect(a.getByRole('button',{name:'全员开跑 ↗'})).toBeEnabled();await a.screenshot({path:'.local/room-desktop.png',fullPage:true});await b.screenshot({path:'.local/room-mobile.png',fullPage:true});await a.getByRole('button',{name:'全员开跑 ↗'}).click()
 await expect(a.locator('.draft-section')).toBeVisible();await a.screenshot({path:'.local/draft-desktop.png',fullPage:true})
 for(let i=0;i<16;i++){
   await expect.poll(async()=>await a.locator('.role-card:not(:disabled):not(.selected)').count()+await b.locator('.role-card:not(:disabled):not(.selected)').count()).toBeGreaterThan(0)
   if(await a.locator('.draft-section .role-card:not(:disabled):not(.selected)').count())await a.locator('.draft-section .role-card:not(:disabled):not(.selected)').first().click();else await b.locator('.draft-section .role-card:not(:disabled):not(.selected)').first().click()
   await new Promise(r=>setTimeout(r,100))
 }
 for(const page of [a,b]){await expect(page.getByText('本轮，派谁上场？')).toBeVisible();await page.locator('.draft-section .role-card').nth(0).click();await page.locator('.draft-section .role-card').nth(1).click();await page.getByRole('button',{name:'锁定本轮阵容 →'}).click()}
 await expect(a.locator('.board')).toBeVisible();await expect(b.locator('.board')).toBeVisible()
 for(let i=0;i<6;i++){
   await expect.poll(async()=>await a.locator('.decision-options button:not(:disabled)').count()+await b.locator('.decision-options button:not(:disabled)').count()+await a.locator('.cell-hit.targetable:not(:disabled)').count()+await b.locator('.cell-hit.targetable:not(:disabled)').count()).toBeGreaterThan(0)
   const mapPage=await a.locator('.cell-hit.targetable:not(:disabled)').count()?a:await b.locator('.cell-hit.targetable:not(:disabled)').count()?b:null
   if(mapPage){await mapPage.locator('.cell-hit.targetable:not(:disabled)').first().click();const confirm=mapPage.getByRole('button',{name:'确认执行能力'});if(await confirm.isDisabled())await mapPage.locator('.target-choice:not(:disabled)').first().click();await confirm.click();await expect(confirm).not.toBeVisible();continue}
   const page=await a.locator('.decision-options button:not(:disabled)').count()?a:b
   const buttons=page.locator('.decision-options button:not(:disabled)');const no=buttons.filter({hasText:'放弃能力'}),roll=buttons.filter({hasText:'投掷骰子'}),keep=buttons.filter({hasText:'保留'})
   await (await no.count()?no:await roll.count()?roll:await keep.count()?keep:buttons.first()).click();await new Promise(r=>setTimeout(r,150))
 }
 await a.screenshot({path:'.local/game-desktop.png',fullPage:true});await b.screenshot({path:'.local/game-mobile.png',fullPage:true});for(const page of [a,b])expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
 await b.reload();await expect(b.locator('.board')).toBeVisible();await b.getByRole('button',{name:'角色图鉴',exact:true}).click();await expect(b.getByText('36 位选手，没有一个省心。')).toBeVisible();await b.getByLabel('搜索角色').fill('吸盘鱼');await expect(b.locator('.reference .role-card')).toHaveCount(1);await b.getByRole('button',{name:'关闭',exact:true}).click()
 a.once('dialog',d=>d.accept());await a.getByRole('button',{name:'终止本局'}).click();await expect(a.getByText('等人齐了，好戏开场。')).toBeVisible();for(const page of [b,a]){page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'退出房间',exact:true}).click();await expect(page.getByText('今天，和谁一起胡闹？')).toBeVisible()}
 await a.getByRole('button',{name:'退出登录'}).click();await a.getByLabel('用户名',{exact:true}).fill('admin');await a.getByLabel('密码',{exact:true}).fill(adminPassword());await a.getByRole('button',{name:'登录，准备开跑 ↗'}).click();await a.getByRole('button',{name:'管理',exact:true}).click();await expect(a.getByText('管理控制台')).toBeVisible();await expect(a.locator('.admin-user').first()).toBeVisible();await a.screenshot({path:'.local/admin-desktop.png',fullPage:true})
 expect(errors).toEqual([]);await desktop.close();await mobile.close()
})
