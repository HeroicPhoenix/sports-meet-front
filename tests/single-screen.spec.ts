import {test,expect} from '@playwright/test'
test('six-player race fits one phone screen, movement stays on each square and never scrolls',async({page})=>{
 await page.route('**/config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.__APP_CONFIG__={ICP_FOOTER_VISIBLE:true,ICP_TEXT:"测试备案号00000000",PSB_FOOTER_VISIBLE:true,PSB_TEXT:"测试备案号00000000（测试）"}'}))
 await page.setViewportSize({width:390,height:844});await page.goto('/')
 await page.evaluate(async()=>{
  const catalog=await import('/src/roleCatalog.ts' as string);catalog.setRoleCatalog((await import('/tests/fixtures/roles.json' as string)).default)
  const vue=await import('/node_modules/.vite/deps/vue.js' as string),pinia=await import('/node_modules/.vite/deps/pinia.js' as string),router=await import('/node_modules/.vite/deps/vue-router.js' as string),App=(await import('/src/App.vue' as string)).default,{useSession}=await import('/src/stores/session.ts' as string)
  const p=pinia.createPinia(),s=useSession(p);s.connect=()=>{};s.status='connected';s.user={id:'u1',nickname:'选手一',role:'USER'}
  s.room={id:'screen',code:'SCREEN',owner_id:'u1',myMemberId:'p1',members:Array.from({length:6},(_,i)=>({memberId:'p'+(i+1),userId:'u'+(i+1),nickname:'选手'+(i+1),ready:true}))}
  s.game={id:'screen',race:1,seq:1,version:1,phase:'RACING',players:s.room.members.map((m:any)=>m.memberId),racers:s.room.members.map((m:any,i:number)=>({id:'r1-'+(i+1),player:m.memberId,template:['MAGICIAN','BANANA','LEGS','GUNK','BLIMP','COACH'][i],position:i,status:'ACTIVE',trip:false})),scores:Object.fromEntries(s.room.members.map((m:any)=>[m.memberId,3])),track:{},finish:30,events:[{seq:1}],active:'r1-1',decision:{id:'d',kind:'MAIN_ACTION',actor:'r1-1',prompt:'请选择本次行动',options:{ROLL:'投掷骰子'}},awards:[],hand:[],entrants:1}
  ;(window as any).raceStore=s;(window as any).scrollCalls=0;Element.prototype.scrollIntoView=function(){(window as any).scrollCalls++}
  const route=(document.querySelector('#app') as any).__vue_app__.config.globalProperties.$router;await route.push('/');await route.isReady();const host=document.createElement('div');document.body.replaceChildren(host);vue.createApp(App).use(p).use(route).mount(host)
 })
 for(const [width,height] of [[320,568],[360,640],[390,844],[430,932]]){
  await page.setViewportSize({width,height});await expect(page.locator('.single-screen-race')).toBeVisible();await page.waitForTimeout(80)
  const bounds=await page.evaluate(()=>({h:document.querySelector('.single-screen-race')!.getBoundingClientRect().height,w:document.documentElement.scrollWidth,y:scrollY}));expect(bounds.h).toBeLessThanOrEqual(height);expect(bounds.w).toBeLessThanOrEqual(width);expect(bounds.y).toBe(0)
  for(const selector of ['.players','.track-stage','.decision-dialog']){const b=await page.locator(selector).boundingBox();expect(b!.y).toBeGreaterThanOrEqual(0);expect(b!.y+b!.height).toBeLessThanOrEqual(height)}
  expect((await page.locator('.site-footer').boundingBox())!.y).toBeGreaterThanOrEqual(height)
 const cell=await page.locator('[data-cell="0"]').boundingBox();expect(Math.abs(cell!.height-cell!.width)).toBeLessThan(1)
 }
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'.local/single-screen-mobile.png'})
 await page.evaluate(()=>{const s=(window as any).raceStore;s.game={...s.game,seq:2,version:2,decision:null,racers:s.game.racers.map((r:any,i:number)=>({...r,position:i===0?4:r.position})),events:[{seq:2,race:1,type:'MoveCommitted',actor:'r1-1',text:'前进四格',data:{from:0,to:4,sourceKey:'MAIN'}}]}})
 const actor=page.locator('.runner-piece').first();await expect(actor).toHaveAttribute('title',/第1格/);await page.waitForTimeout(230);await expect(actor).toHaveAttribute('title',/第1格/);await expect(actor).toHaveAttribute('title',/第2格/);await expect(actor).toHaveAttribute('title',/第4格/)
 expect(await page.evaluate(()=>(window as any).scrollCalls)).toBe(0);expect(await page.evaluate(()=>scrollY)).toBe(0)
 await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await expect(page.locator('.icp-footer')).toBeInViewport()
 await page.screenshot({path:'.local/icp-below-game.png'})
})
