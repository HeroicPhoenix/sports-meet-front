import {test,expect} from '@playwright/test'
for(const width of [360,390])test(`ten-seat draft and board fit phone ${width}`,async({page})=>{
 await page.route('**/config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.__APP_CONFIG__={ICP_FOOTER_VISIBLE:true,ICP_TEXT:"测试备案号00000000"}'}))
 await page.setViewportSize({width:390,height:844});await page.goto('/')
 await page.evaluate(async()=>{
  const catalog=await import('/src/roleCatalog.ts' as string);catalog.setRoleCatalog((await import('/tests/fixtures/roles.json' as string)).default)
  const vue=await import('/node_modules/.vite/deps/vue.js' as string),pinia=await import('/node_modules/.vite/deps/pinia.js' as string),router=await import('/node_modules/.vite/deps/vue-router.js' as string),App=(await import('/src/App.vue' as string)).default,{useSession}=await import('/src/stores/session.ts' as string)
  const p=pinia.createPinia(),s=useSession(p);s.connect=()=>{};s.status='connected';s.user={id:'u1',nickname:'选手一',role:'USER'}
  s.room={id:'screen',code:'SCREEN',owner_id:'u1',myMemberId:'p1',members:Array.from({length:10},(_,i)=>({memberId:'p'+(i+1),userId:'u'+(i+1),nickname:'选手'+(i+1),ready:true}))}
  s.game={id:'screen',race:1,seq:1,version:1,phase:'RACING',players:s.room.members.map((m:any)=>m.memberId),racers:s.room.members.map((m:any,i:number)=>({id:'r1-'+(i+1),player:m.memberId,template:['MAGICIAN','BANANA','LEGS','GUNK','BLIMP','COACH'][i%6],position:i,status:'ACTIVE',trip:false})),scores:Object.fromEntries(s.room.members.map((m:any)=>[m.memberId,3])),track:{},finish:30,events:[{seq:1}],active:'r1-1',decision:{id:'d',kind:'MAIN_ACTION',actor:'r1-1',prompt:'请选择本次行动',options:{ROLL:'投掷骰子'}},awards:[],hand:[],entrants:1}
  ;(window as any).raceStore=s;(window as any).scrollCalls=0;Element.prototype.scrollIntoView=function(){(window as any).scrollCalls++}
  const route=(document.querySelector('#app') as any).__vue_app__.config.globalProperties.$router;await route.push('/');await route.isReady();const host=document.createElement('div');document.body.replaceChildren(host);vue.createApp(App).use(p).use(route).mount(host)
 })

 await page.setViewportSize({width,height:width===360?640:844})
 await page.evaluate(async()=>{const s=(window as any).raceStore;const roles=(await import('/tests/fixtures/roles.json' as string)).default;const cards=roles.slice(0,20).map((r:any)=>r.id);s.game={...s.game,phase:'DRAFT',draftPlayer:'p2',mode:'LARGE',draftStage:2,race:3,draftBatch:1,draftDisplay:cards,display:cards.slice(1),draftOwners:{[cards[0]]:'p10'},rosters:[{player:'p1',used:[cards[0]]}],hand:[],lockedPlayers:[],mySelection:[],events:[]}})
 await expect(page.locator('.draft-section .role-card')).toHaveCount(20)
 await expect(page.locator('.draft-section .role-card').first()).toContainText('选手10')
 for(const box of await page.locator('.draft-section .role-card').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,right:r.right,y:r.y,bottom:r.bottom}}))){expect(box.x).toBeGreaterThanOrEqual(0);expect(box.right).toBeLessThanOrEqual(width);expect(box.bottom).toBeLessThanOrEqual(width===360?640:844)}
 await page.screenshot({path:`.local/ten-draft-${width}.png`})
 await page.locator('.draft-section .role-card').first().click();await expect(page.locator('.role-details')).toBeVisible();await page.getByRole('button',{name:'关闭角色详情'}).click()
 await page.evaluate(()=>{const s=(window as any).raceStore;s.game={...s.game,id:'ten-board',phase:'RACING',race:1,seq:1,events:[],racers:s.game.racers.map((r:any)=>({...r,position:10})),decision:null}})
 await expect(page.locator('.runner-piece')).toHaveCount(10)
 const cell=(await page.locator('[data-cell="10"]').boundingBox())!
 for(const piece of await page.locator('.runner-piece').all()){const r=(await piece.boundingBox())!;expect(r.x).toBeGreaterThanOrEqual(cell.x-1);expect(r.x+r.width).toBeLessThanOrEqual(cell.x+cell.width+1);expect(r.y+r.height).toBeLessThanOrEqual(cell.y+cell.height+1)}
 const colors=await page.locator('.player').evaluateAll(es=>es.map(e=>(e as HTMLElement).style.getPropertyValue('--player-color')));expect(new Set(colors).size).toBe(10)
 expect(await page.evaluate(()=>scrollY)).toBe(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
 await page.screenshot({path:`.local/ten-board-${width}.png`})
 await page.evaluate(()=>{const s=(window as any).raceStore;s.game=null;s.room={...s.room,members:[{...s.room.members[0],ready:true,enabled:true}]}})
 await expect(page.getByRole('button',{name:'开始双角色练习 ↗'})).toBeEnabled()

})
