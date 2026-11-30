import {test,expect} from '@playwright/test'
test('selected cards open full details without picking again; lineup can be deselected explicitly',async({page})=>{
 await page.setViewportSize({width:320,height:568})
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

 await page.getByRole('button',{name:'开始挑选'}).click()
 await page.evaluate(async()=>{const roles=(await import('/src/roleCatalog.ts' as string)).default;roles[0].description='完整技能说明。'.repeat(180);(window as any).picks=[];(window as any).polishStore.act=async(...args:any[])=>{(window as any).picks.push(args)}})
 const first=page.locator('.draft-section .role-card').first()
 await expect(page.locator('.draft-section .selection-seat')).toHaveCount(12)
 await first.click();const dialog=page.getByRole('dialog',{name:'炼金术士的详细介绍'});await expect(dialog).toBeVisible()
 await expect(dialog.locator('.role-details-content p')).toHaveText('完整技能说明。'.repeat(180))
 expect(await page.evaluate(()=>(window as any).picks.length)).toBe(0)
 const bounds=(await dialog.boundingBox())!;expect(bounds.y).toBeGreaterThanOrEqual(0);expect(bounds.y+bounds.height).toBeLessThanOrEqual(568)
 expect(await dialog.locator('.role-details-content').evaluate(el=>el.scrollHeight>el.clientHeight)).toBeTruthy()
 await dialog.locator('.role-details-content').evaluate(el=>el.scrollTop=el.scrollHeight)
 await expect(dialog.getByRole('button',{name:'关闭介绍'})).toBeInViewport()
 await page.screenshot({path:'.local/role-details-mobile.png'})
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);expect(await page.evaluate(()=>scrollY)).toBe(0)
 await page.evaluate(()=>{const s=(window as any).polishStore;s.game={...s.game,phase:'SELECT_RACERS',hand:['ALCHEMIST','BLIMP'],entrants:2,mySelection:[],lockedPlayers:[]}})
 await first.click();await expect(first).toHaveAttribute('aria-pressed','true');await expect(dialog).toHaveCount(0)
 await first.click();await expect(dialog).toBeVisible();await expect(first).toHaveAttribute('aria-pressed','true')
 await dialog.getByRole('button',{name:'关闭角色详情'}).click();await expect(first).toHaveAttribute('aria-pressed','true')
 await first.click();await dialog.getByRole('button',{name:'取消选择此角色'}).click();await expect(first).toHaveAttribute('aria-pressed','false')
 await page.evaluate(()=>{const s=(window as any).polishStore;s.game={...s.game,mySelection:['ALCHEMIST'],lockedPlayers:['p1']}})
 await first.click();await expect(dialog).toBeVisible();await expect(dialog.getByRole('button',{name:'取消选择此角色'})).toHaveCount(0)
 expect(await page.evaluate(()=>(window as any).picks.length)).toBe(0)
})
