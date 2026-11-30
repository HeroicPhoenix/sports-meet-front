import {adminPassword} from './admin-credentials.mjs'
import {test,expect} from '@playwright/test'
import {readFileSync,existsSync} from 'node:fs'
import {Client} from './ws-client.mjs'
test('HTTP-compatible IDs allow demo2 login; admin edits bubbles; whole-game turn replay works',async({page})=>{
 // Demo accounts are test fixtures, not production startup defaults.
 const setup=await new Client().open()
 try{await setup.login('admin',adminPassword());const users=await setup.call('USER_LIST');if(!users.some((u:any)=>u.username==='demo2'))await setup.call('USER_CREATE',{username:'demo2',password:'Runner123!',nickname:'登录测试',role:'USER'})}finally{setup.close()}
 await page.addInitScript(()=>Object.defineProperty(Crypto.prototype,'randomUUID',{value:undefined,configurable:true}))
 await page.goto('/');await page.getByLabel('用户名',{exact:true}).fill('demo2');await page.getByLabel('密码',{exact:true}).fill('Runner123!');await page.getByRole('button',{name:'登录，准备开跑 ↗'}).click();await expect(page.locator('.avatar-button')).toBeVisible();await expect(page.locator('.toast.error')).toHaveCount(0)
 await page.evaluate(()=>sessionStorage.clear());await page.reload();await page.getByLabel('用户名',{exact:true}).fill('admin');await page.getByLabel('密码',{exact:true}).fill(adminPassword());await page.getByRole('button',{name:'登录，准备开跑 ↗'}).click();await page.getByRole('button',{name:'管理',exact:true}).click();await page.getByRole('button',{name:'角色气泡',exact:true}).click();await expect(page.getByLabel('蹭蹭狗别人触发',{exact:true})).toHaveValue('带我一个！')
 await page.getByLabel('骰子商人别人触发',{exact:true}).fill('谢谢惠顾');await page.getByRole('button',{name:'保存气泡设置'}).click();await expect(page.getByText('已保存，仅对之后新建的房间生效')).toBeVisible()
 await page.evaluate(()=>sessionStorage.clear());await page.goto('/#/');await page.reload()
 const reportPath=existsSync('.local/multiplayer-report.json')?'.local/multiplayer-report.json':'.local/four-player-report.json'
 const report=JSON.parse(readFileSync(reportPath,'utf8')),account=(report.games?.find((game:any)=>game.phase==='MATCH_RESULT')??report).accounts[1]
 await page.getByLabel('用户名',{exact:true}).fill(account.username);await page.getByLabel('密码',{exact:true}).fill(process.env.MULTIPLAYER_TEST_PASSWORD||(reportPath.includes('multiplayer')?'MultiPlayer123!':'FourPlayer123!'));await page.getByRole('button',{name:'登录，准备开跑 ↗'}).click();await page.getByRole('button',{name:'回合回放',exact:true}).click()
 await expect(page.locator('.replay-position')).toContainText('步骤 1 /');await expect(page.getByRole('button',{name:'下一回合',exact:true})).toBeEnabled();await page.getByRole('button',{name:'下一回合',exact:true}).click();await expect(page.locator('.replay-panel .board')).toBeVisible()
 await page.getByLabel('回放速度').selectOption('4');await page.getByRole('button',{name:'播放',exact:true}).click();await expect(page.getByRole('button',{name:'暂停',exact:true})).toBeVisible();await page.getByRole('button',{name:'暂停',exact:true}).click();await page.getByRole('button',{name:'回到开始',exact:true}).click();await expect(page.locator('.replay-position')).toContainText('步骤 1 /')
 await page.setViewportSize({width:360,height:800});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:'.local/replay-mobile.png',fullPage:true})
})
