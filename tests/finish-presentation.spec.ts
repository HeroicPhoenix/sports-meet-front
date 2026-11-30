import {test,expect} from '@playwright/test'
for(const advanceEarly of [false,true])test(`finish movement and rank presentation precede points; remote advance=${advanceEarly}`,async({page})=>{
 await page.route('**/config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.__APP_CONFIG__={ICP_FOOTER_VISIBLE:true,ICP_TEXT:"测试备案号00000000"}'}))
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

 await page.evaluate(()=>{const s=(window as any).raceStore;s.game={...s.game,id:'finish-order',seq:1,events:[{seq:1}],scores:{p1:3,p2:0},awards:[{race:1,rank:1,player:'p1',points:3}],racers:s.game.racers.map((r:any,i:number)=>({...r,position:i===0?30:i===1?29:i,status:i===0?'FINISHED':'ACTIVE'})),active:'r1-2'}})
 const scores=page.locator('.player-score');await expect(scores.nth(0)).toHaveText(/★ 0/)
 await page.evaluate(()=>{const s=(window as any).raceStore;s.game={...s.game,phase:'RACE_RESULT',seq:7,version:2,decision:null,scores:{p1:3,p2:1},awards:[...s.game.awards,{race:1,rank:2,player:'p2',points:1}],racers:s.game.racers.map((r:any,i:number)=>i===1?{...r,position:30,status:'FINISHED'}:r),events:[
 {seq:2,race:1,type:'RollFinalized',actor:'r1-2',data:{die:1}},
 {seq:3,race:1,type:'MoveCommitted',actor:'r1-2',text:'前进一格',data:{from:29,to:30,sourceKey:'MAIN'}},
 {seq:4,race:1,type:'Finished',actor:'r1-2',data:{}},
 {seq:5,race:1,type:'ScoreChanged',actor:'r1-2',data:{player:'p2',delta:1,total:1}},
 {seq:6,race:1,type:'AwardClaimed',actor:'r1-2',data:{player:'p2',rank:2,points:1}},
 {seq:7,race:1,type:'RaceEnded',actor:'',data:{}}
 ]}})
 await expect(page.locator('.roll-overlay')).toBeVisible()
 if(advanceEarly)await page.evaluate(()=>{const s=(window as any).raceStore;s.game={...s.game,race:2,seq:8,phase:'SELECT_RACERS',hand:['MAGICIAN'],mySelection:[],lockedPlayers:[],events:[{seq:8,race:2,type:'SelectionStarted'}]}})

 await expect(page.locator('.results')).toHaveCount(0);await expect(scores.nth(1)).toHaveText(/★ 0/)
 await expect(page.locator('[data-racer="r1-2"]')).toHaveAttribute('title',/第30格/)
 await expect(page.locator('.board-caption')).toContainText('第二名')
 await expect(scores.nth(0)).toHaveText(/★ 0/);await expect(scores.nth(1)).toHaveText(/★ 0/)
 await expect(page.locator('.results')).toHaveCount(0)
 await expect(scores.nth(0)).toHaveText(/★ 3/);await expect(scores.nth(1)).toHaveText(/★ 1/)
 if(advanceEarly){await expect(page.locator('.draft-section')).toBeVisible();await expect(page.locator('.results')).toHaveCount(0)}
 else {await expect(page.locator('.results')).toBeVisible();await expect(page.getByRole('button',{name:/进入下一轮/})).toBeEnabled()
  await page.evaluate(()=>{const s=(window as any).raceStore;s.game={...s.game,phase:'MATCH_RESULT',standings:[{player:'p2',score:8,rank:1,champions:2,runnersUp:1,podiums:3},{player:'p1',score:8,rank:2,champions:1,runnersUp:1,podiums:2}],winners:['p2']}})
  await expect(page.locator('.scoreboard article').first()).toContainText('选手2');await expect(page.locator('.scoreboard article').first()).toContainText('冠军 2 次 · 亚军 1 次');await expect(page.locator('.results')).toContainText('选手2 获得本局胜利')
  await page.screenshot({path:'.local/medal-standings-mobile.png',fullPage:true})
 }

 expect(await page.evaluate(()=>scrollY)).toBe(0)
})
test('pieces fit their square and shrink as occupancy increases',async({page})=>{
 await page.route('**/config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.__APP_CONFIG__={ICP_FOOTER_VISIBLE:true,ICP_TEXT:"测试备案号00000000"}'}))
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

 const sizes:number[]=[]
 for(const count of [1,2,3,4,5,6]){
  await page.evaluate((count)=>{const s=(window as any).raceStore;s.game={...s.game,id:'occupancy'+count,racers:s.game.racers.map((r:any,i:number)=>({...r,position:i<count?10:i}))}},count)
  await page.waitForTimeout(400)
  const cell=(await page.locator('[data-cell="10"]').boundingBox())!
  const pieces=page.locator('.runner-piece');const first=(await pieces.first().boundingBox())!;sizes.push(first.width)
  for(let i=0;i<count;i++){
   const r=(await pieces.nth(i).boundingBox())!;expect(r.x).toBeGreaterThanOrEqual(cell.x-1);expect(r.x+r.width).toBeLessThanOrEqual(cell.x+cell.width+1);expect(r.y).toBeGreaterThanOrEqual(cell.y-1);expect(r.y+r.height).toBeLessThanOrEqual(cell.y+cell.height+1)
  }
 }
 expect(sizes[0]).toBeGreaterThan(sizes[1]);expect(sizes[1]).toBeGreaterThan(sizes[2]);expect(sizes[3]).toBeGreaterThan(sizes[5])
 await page.screenshot({path:'.local/pieces-six-mobile.png'})
})
test('map and ability points follow events, loser speech uses room settings',async({page})=>{
 await page.route('**/config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.__APP_CONFIG__={ICP_FOOTER_VISIBLE:true,ICP_TEXT:"测试备案号00000000"}'}))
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

 await page.evaluate(()=>{const s=(window as any).raceStore;s.game={...s.game,id:'effect-order',track:{25:'SCORE:1'},presentation:{speech:{roles:{LOVEABLE_LOSER:{self:'我好可怜'}}}},racers:s.game.racers.map((r:any,i:number)=>i===0?{...r,template:'LOVEABLE_LOSER',ability:'LOVEABLE_LOSER',position:24}:r)}})
 await page.evaluate(()=>{const s=(window as any).raceStore;s.game={...s.game,seq:5,scores:{...s.game.scores,p1:5},racers:s.game.racers.map((r:any,i:number)=>i===0?{...r,position:25}:r),events:[
 {seq:2,race:1,type:'MoveCommitted',actor:'r1-1',text:'前进一步',data:{from:24,to:25,sourceKey:'MAIN'}},
 {seq:3,race:1,type:'ScoreChanged',actor:'r1-1',text:'地图加分',data:{player:'p1',delta:1,total:4}},
 {seq:4,race:1,type:'RoleTriggered',actor:'r1-1',data:{ability:'LOVEABLE_LOSER',triggerMode:'SELF'}},
 {seq:5,race:1,type:'ScoreChanged',actor:'r1-1',text:'小可怜加分',data:{player:'p1',delta:1,total:5}}
 ]}})
 await expect(page.locator('.player-score').first()).toHaveText(/★ 3/)
 await expect(page.locator('[data-racer="r1-1"]')).toHaveAttribute('title',/第25格/)
 await expect(page.locator('.player-score').first()).toHaveText(/★ 4/)
 await expect(page.locator('.speech-bubble')).toHaveText('我好可怜')
 await expect(page.locator('.player-score').first()).toHaveText(/★ 5/)
 await page.screenshot({path:'.local/piece-single-mobile.png'})
})

test('same owner receives both medals after second racer enters finish',async({page})=>{
 await page.route('**/config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.__APP_CONFIG__={ICP_FOOTER_VISIBLE:true,ICP_TEXT:"测试备案号00000000"}'}))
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

 await page.evaluate(()=>{const s=(window as any).raceStore;s.game={...s.game,id:'same-owner',scores:{p1:4,p2:0},awards:[{race:2,rank:1,racer:'r1-1',template:'MAGICIAN',player:'p1',points:4}],racers:s.game.racers.map((r:any,i:number)=>({...r,player:i===1?'p1':r.player,position:i===0?30:i===1?29:i,status:i===0?'FINISHED':'ACTIVE'})),race:2,active:'r1-2'}})
 await expect(page.locator('.player-score').nth(0)).toHaveText(/★ 0/)
 await page.evaluate(()=>{const s=(window as any).raceStore;s.game={...s.game,phase:'RACE_RESULT',seq:7,decision:null,scores:{p1:6,p2:0},awards:[{race:2,rank:1,racer:'r1-1',template:'MAGICIAN',player:'p1',points:4},{race:2,rank:2,racer:'r1-2',template:'BANANA',player:'p1',points:2}],racers:s.game.racers.map((r:any,i:number)=>i===1?{...r,position:30,status:'FINISHED'}:r),events:[
 {seq:2,race:2,type:'RollFinalized',actor:'r1-2',data:{die:1}},
 {seq:3,race:2,type:'MoveCommitted',actor:'r1-2',data:{from:29,to:30}},
 {seq:4,race:2,type:'Finished',actor:'r1-2',data:{}},
 {seq:5,race:2,type:'ScoreChanged',actor:'r1-2',data:{player:'p1',delta:2,total:6}},
 {seq:6,race:2,type:'AwardClaimed',actor:'r1-2',data:{player:'p1',rank:2,points:2}},
 {seq:7,race:2,type:'RaceEnded',data:{}}
 ]}})
 await expect(page.locator('.roll-overlay')).toBeVisible();await expect(page.locator('.results')).toHaveCount(0)
 await expect(page.locator('[data-racer="r1-2"]')).toHaveAttribute('title',/第30格/)
 await expect(page.locator('.board-caption')).toContainText('第二名');await expect(page.locator('.player-score').nth(0)).toHaveText(/★ 0/)
 await expect(page.locator('.results')).toBeVisible();await expect(page.locator('.player-score').nth(0)).toHaveText(/★ 6/)
 await expect(page.locator('.scoreboard article').first()).toContainText('冠军 1 次 · 亚军 1 次')
 await expect(page.locator('.results')).toContainText('冠军：魔术师（选手1） +4')
 await expect(page.locator('.results')).toContainText('亚军：香蕉人（选手1） +2')
})

for(const rank of [1,2])test(`automatic remaining racer rank ${rank} keeps board position and presents award before score`,async({page})=>{
 await page.route('**/config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.__APP_CONFIG__={ICP_FOOTER_VISIBLE:true,ICP_TEXT:"测试备案号00000000"}'}))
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

 await page.evaluate((rank)=>{const s=(window as any).raceStore;s.game={...s.game,seq:4,version:2,phase:'RACE_RESULT',decision:null,scores:{...s.game.scores,p1:rank===1?6:4},awards:[{race:1,rank,player:'p1',racer:'r1-1',points:rank===1?3:1,reason:'LAST_REMAINING'}],racers:s.game.racers.map((r:any,i:number)=>i===0?{...r,status:'FINISHED'}:r),events:[
 {seq:2,race:1,type:'ScoreChanged',actor:'r1-1',data:{player:'p1',delta:rank===1?3:1}},
 {seq:3,race:1,type:'AwardClaimed',actor:'r1-1',data:{player:'p1',rank,points:rank===1?3:1,reason:'LAST_REMAINING'}},
 {seq:4,race:1,type:'RaceEnded',actor:'',data:{}}
 ]}},rank)
 await expect(page.getByText(/剩余角色直接获奖/)).toBeVisible();await expect(page.locator('.player-score').first()).toHaveText(/★ 3/);await expect(page.locator('.results')).toHaveCount(0)
 await expect(page.locator('.results')).toBeVisible({timeout:12000});expect(await page.evaluate(()=>(window as any).raceStore.game.racers[0].position)).toBe(0);expect(await page.evaluate(()=>(window as any).scrollCalls)).toBe(0)
})
