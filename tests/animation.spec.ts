import {test,expect} from '@playwright/test'
test('authoritative roll, per-space travel, duplicate delivery, theme and reduced motion',async({page})=>{
 await page.goto('/')
 await page.evaluate(async()=>{
  const catalog=await import('/src/roleCatalog.ts' as string);catalog.setRoleCatalog((await import('/tests/fixtures/roles.json' as string)).default)
  const vue=await import('/node_modules/.vite/deps/vue.js' as string),pinia=await import('/node_modules/.vite/deps/pinia.js' as string)
  const Board=(await import('/src/components/RaceBoard.vue' as string)).default
  const {useSession}=await import('/src/stores/session.ts' as string);const store=pinia.createPinia();useSession(store).status='connected'
  const g=vue.ref({id:'visual-test',race:1,version:1,finish:30,players:['p1'],track:{},racers:[{id:'r1-1',template:'ALCHEMIST',player:'p1',position:0,status:'ACTIVE'}],events:[{seq:1}],active:'r1-1'})
  const host=document.createElement('div');document.body.replaceChildren(host)
  vue.createApp({render:()=>vue.h(Board,{game:g.value,members:[],self:'p1'})}).use(store).mount(host)
  ;(window as any).fixture=g
 })
 const runner=page.locator('.runner-piece'),initial=await runner.getAttribute('style')
 await page.evaluate(()=>{const g=(window as any).fixture;g.value={...g.value,version:2,racers:[{...g.value.racers[0],position:4}],events:[{seq:2,race:1,type:'RollFinalized',data:{die:4}},{seq:3,race:1,type:'MoveCommitted',actor:'r1-1',text:'前进四格',data:{from:0,to:4}}]}})
 await expect(page.locator('.dice-stage')).toHaveClass(/rolling/)
 expect(await runner.getAttribute('style')).toBe(initial)
 await expect(runner).toHaveClass(/moving/)
 await expect.poll(async()=>runner.getAttribute('title')).toContain('第4格')
 await expect(runner).not.toHaveClass(/moving/)
 await expect(page.locator('.dice-stage')).toHaveAttribute('aria-label','骰子：4')
 await page.evaluate(()=>{const g=(window as any).fixture;g.value={...g.value}})
 await expect(page.locator('.dice-stage')).not.toHaveClass(/rolling/)
 await page.getByLabel('赛场主题').selectOption('lava');await expect(page.locator('.board')).toHaveClass(/lava/)
 await page.setViewportSize({width:360,height:800});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.evaluate(()=>{const g=(window as any).fixture;g.value={...g.value,version:3,racers:[{...g.value.racers[0],position:9}],events:[{seq:4,race:1,type:'MoveCommitted',actor:'r1-1',text:'前进五格',data:{from:4,to:9}}]}})
 await expect.poll(async()=>runner.getAttribute('title')).toContain('第9格')
})
test('trip and role speech follow events, retain trip state and honor custom trigger mode',async({page})=>{
 await page.goto('/')
 await page.evaluate(async()=>{
  const catalog=await import('/src/roleCatalog.ts' as string);catalog.setRoleCatalog((await import('/tests/fixtures/roles.json' as string)).default)
  const vue=await import('/node_modules/.vite/deps/vue.js' as string),pinia=await import('/node_modules/.vite/deps/pinia.js' as string),Board=(await import('/src/components/RaceBoard.vue' as string)).default,{useSession}=await import('/src/stores/session.ts' as string)
  const store=pinia.createPinia();useSession(store).speech={version:1,roles:{DICEMONGER:{self:'自己试试',other:'谢谢惠顾',trip:'哎呀！'},SCOOCHER:{self:'带我一个！',other:'带我一个！',trip:'哎呀！'}}}
  const g=vue.ref({id:'bubble-test',race:1,seq:1,version:1,finish:30,players:['p1','p2'],track:{},racers:[{id:'r1-1',template:'DICEMONGER',ability:'DICEMONGER',player:'p1',position:4,status:'ACTIVE',trip:false},{id:'r1-2',template:'SCOOCHER',ability:'SCOOCHER',player:'p2',position:9,status:'ACTIVE',trip:false}],events:[{seq:1}],active:'r1-2'})
  g.value.presentation={roles:catalog.default,speech:JSON.parse(JSON.stringify(useSession(store).speech))};useSession(store).speech={version:999,roles:{}}
  const host=document.createElement('div');document.body.replaceChildren(host);vue.createApp({render:()=>vue.h(Board,{game:g.value,members:[],self:'p1'})}).use(store).mount(host);(window as any).fixture=g
 })
 await page.evaluate(()=>{const g=(window as any).fixture;g.value={...g.value,seq:4,version:2,racers:g.value.racers.map((r:any)=>({...r,trip:r.id==='r1-1'})),events:[{seq:2,race:1,type:'Tripped',actor:'r1-1',data:{}},{seq:3,race:1,type:'AbilityUseAccepted',actor:'r1-1',data:{ability:'DICEMONGER',triggerMode:'OTHER'}},{seq:4,race:1,type:'AbilityUseAccepted',actor:'r1-2',data:{ability:'SCOOCHER',triggerMode:'OTHER'}}]}})
 await expect(page.locator('.speech-bubble')).toHaveText('哎呀！');await expect(page.locator('.trip-badge')).toHaveText('绊倒');await expect(page.locator('.speech-bubble')).toHaveText('谢谢惠顾');await expect(page.locator('.speech-bubble')).toHaveText('带我一个！');await expect(page.locator('.speech-bubble')).toHaveCount(0);await expect(page.locator('.trip-badge')).toBeVisible()
 await page.evaluate(()=>{const g=(window as any).fixture;g.value={...g.value,seq:6,version:3,racers:g.value.racers.map((r:any)=>({...r,trip:false})),events:[{seq:5,race:1,type:'Recovered',actor:'r1-1',data:{}},{seq:6,race:1,type:'AbilityUseAccepted',actor:'r1-1',data:{ability:'DICEMONGER',triggerMode:'SELF'}}]}})
 await expect(page.locator('.speech-bubble')).toHaveText('自己试试');await expect(page.locator('.trip-badge')).toHaveCount(0)
})
