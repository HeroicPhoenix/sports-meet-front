import {adminPassword} from './admin-credentials.mjs'
import {test,expect} from '@playwright/test'
import {Client} from './ws-client.mjs'
test('draft cards stay on one screen; public roster, scores and five-column map',async({page})=>{
 await page.route('**/config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.__APP_CONFIG__={ICP_FOOTER_VISIBLE:true,ICP_TEXT:"测试备案号00000000"}'}))
 await page.goto('/')
 await page.evaluate(async()=>{
  const catalog=await import('/src/roleCatalog.ts' as string);catalog.setRoleCatalog((await import('/tests/fixtures/roles.json' as string)).default)
  const vue=await import('/node_modules/.vite/deps/vue.js' as string),pinia=await import('/node_modules/.vite/deps/pinia.js' as string),App=(await import('/src/App.vue' as string)).default,{useSession}=await import('/src/stores/session.ts' as string),roles=(await import('/tests/fixtures/roles.json' as string)).default
  const p=pinia.createPinia(),s=useSession(p);s.connect=()=>{};s.query=async()=>[];s.status='connected';s.user={id:'u1',nickname:'选手一',role:'USER'}
  s.room={id:'polish',code:'POLISH',name:'手机选秀',owner_id:'u1',myMemberId:'p1',members:Array.from({length:6},(_,i)=>({memberId:'p'+(i+1),userId:'u'+(i+1),nickname:'选手'+(i+1),ready:true}))}
  const cards=roles.slice(0,12).map((r:any)=>r.id)
  s.game={id:'polish',race:1,seq:1,version:1,phase:'DRAFT',draftBatch:1,draftPlayer:'p1',draftDisplay:cards,display:cards.slice(1),hand:[cards[0]],players:s.room.members.map((m:any)=>m.memberId),racers:[],scores:Object.fromEntries(s.room.members.map((m:any)=>[m.memberId,0])),rosters:[{player:'p1',active:[],remaining:[cards[0]],used:[]}],track:{5:'MOVE:2',15:'MOVE:-2',20:'TRIP:1',25:'SCORE:1'},finish:30,events:[{seq:1}],awards:[],entrants:1,lockedPlayers:[],mySelection:[]}
  ;(window as any).polishStore=s
  const route=(document.querySelector('#app') as any).__vue_app__.config.globalProperties.$router;const host=document.createElement('div');document.body.replaceChildren(host);vue.createApp(App).use(p).use(route).mount(host)
 })
 await expect(page.getByRole('dialog',{name:'轮到你选角色'})).toBeVisible()
 await page.getByRole('button',{name:'开始挑选'}).click()
 await expect(page.locator('.draft-section .role-card').first()).toContainText('选手1')
 for(const [width,height] of [[320,568],[360,640],[390,844],[430,932],[1280,800]]){
  await page.setViewportSize({width,height});await expect(page.locator('.draft-section .role-card')).toHaveCount(12)
  const first=page.locator('.draft-section .role-card').first();await expect(first).toBeEnabled();await expect(first).toContainText('✓ 已选')
  const bounds=await page.locator('.draft-section .role-card').evaluateAll(els=>els.map(el=>{const b=el.getBoundingClientRect();return {x:b.x,y:b.y,bottom:b.bottom,right:b.right}}))
  for(const b of bounds){expect(b.y).toBeGreaterThan(0);expect(b.bottom).toBeLessThanOrEqual(height);expect(b.x).toBeGreaterThanOrEqual(0);expect(b.right).toBeLessThanOrEqual(width)}
  expect(await page.evaluate(()=>document.querySelector('.single-screen-selection')!.getBoundingClientRect().height)).toBeLessThanOrEqual(height)
 }
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(150);await page.screenshot({path:'.local/selection-single-screen.png'})
 await page.getByRole('button',{name:'查看选手1的角色',exact:true}).click();const dialog=page.getByRole('dialog',{name:'选手1的角色'});await expect(dialog).toBeVisible();await expect(dialog.getByRole('heading',{name:/尚未上场/})).toBeVisible();await expect(dialog.locator('.role-card p')).not.toBeEmpty();await page.getByRole('button',{name:'关闭角色信息'}).click()
 await page.evaluate(()=>{const s=(window as any).polishStore;s.game={...s.game,phase:'RACING',racers:[{id:'r1',player:'p1',template:'LEGS',position:0,status:'ACTIVE'}],active:'r1',decision:null,rosters:[{player:'p1',active:['LEGS'],remaining:['BANANA'],used:['MAGICIAN']}],scores:{...s.game.scores,p1:3}}})
 await expect(page.locator('.score-gain')).toHaveText('+3')
 const rects=await page.locator('[data-position] rect').evaluateAll(els=>els.map(el=>({x:+el.getAttribute('x')!,y:+el.getAttribute('y')!,fill:el.getAttribute('fill')})))
 expect(new Set(rects.slice(1).map(r=>r.x)).size).toBe(5);expect(rects[0].y).toBeLessThan(Math.min(...rects.slice(1).map(r=>r.y)))
 for(let i=1;i<30;i++)expect(rects[i].fill).toBe([5,15,20,25].includes(i)?'#f3b1a2':'#f4db89')
 expect(rects[0].fill).toBe('#dce0df');expect(rects[30].fill).toBe('#dce0df');await expect(page.locator('.map-effect-icon')).toHaveCount(4)
 await page.getByRole('button',{name:'查看选手1的角色',exact:true}).click();await expect(dialog.locator('.role-card')).toHaveCount(3);await expect(dialog.getByRole('heading',{name:/已经用完/})).toBeVisible();await page.getByRole('button',{name:'关闭角色信息'}).click()
 await page.screenshot({path:'.local/five-column-map.png'})
})

test('30-minute idle expiry survives refresh, user action renews and heartbeats do not',async({page})=>{
 const username='idle_'+Date.now().toString(36),setup=await new Client().open();try{await setup.login('admin',adminPassword());await setup.call('USER_CREATE',{username,password:'Runner123!',nickname:'超时测试',role:'USER'})}finally{setup.close()}
 await page.goto('/');await page.getByLabel('用户名',{exact:true}).fill(username);await page.getByLabel('密码',{exact:true}).fill('Runner123!');await page.getByRole('button',{name:'登录，准备开跑 ↗'}).click();await expect(page.locator('.avatar-button')).toBeVisible()
 const original=Date.now();await page.clock.setFixedTime(new Date(original+29*60*1000));await page.getByTitle('规则图鉴').click();await page.getByRole('button',{name:'关闭',exact:true}).click()
 await page.clock.setFixedTime(new Date(original+31*60*1000));await page.reload();await expect(page.locator('.avatar-button')).toBeVisible()
 await page.getByTitle('规则图鉴').click();await page.clock.setFixedTime(new Date(original+62*60*1000));await expect(page.getByLabel('用户名',{exact:true})).toBeVisible({timeout:5000});await expect(page.getByRole('alert')).toContainText('30 分钟未操作')
})
