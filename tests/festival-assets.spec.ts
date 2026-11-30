import {test,expect} from '@playwright/test'
test('festival art loads and real audio follows dice, steps, independent switches and saved preferences',async({page})=>{
 await page.addInitScript(()=>{
  (window as any).audioLog=[]
  const original=AudioContext.prototype.createBufferSource
  AudioContext.prototype.createBufferSource=function(){
   const source=original.call(this),start=source.start.bind(source),stop=source.stop.bind(source),context=this
   source.start=((...args:any[])=>{(window as any).audioLog.push({event:'start',loop:source.loop,duration:source.buffer?.duration,time:performance.now()});return (start as any)(...args)}) as any
   source.stop=((when?:number)=>{(window as any).audioLog.push({event:'stop',loop:source.loop,duration:source.buffer?.duration,time:performance.now(),delay:(when??context.currentTime)-context.currentTime});stop(when)}) as any
   return source
  }
 })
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

 await page.getByRole('button',{name:'声音设置',exact:true}).click()
 await page.evaluate(async()=>{const audio=await import('/src/gameAudio.ts' as string);await audio.unlockAudio()})
 await expect(page.getByText('设置自动保存在本机。')).toBeVisible()
 await expect.poll(()=>page.evaluate(()=>(window as any).audioLog.filter((e:any)=>e.event==='start'&&e.duration>60).length)).toBe(1)
 await page.getByRole('switch',{name:'背景音乐',exact:true}).uncheck()
 await expect(page.getByRole('switch',{name:'游戏音效',exact:true})).toBeChecked()
 await page.getByRole('button',{name:'关闭声音设置',exact:true}).click()
 const images=await page.evaluate(async()=>{
  const assets=(await import('/src/gameAssets.json' as string)).default
  return await Promise.all(Object.values(assets).map(async(a:any)=>{const image=new Image();image.src=a.image;await image.decode();return image.naturalWidth>0}))
 });expect(images).toHaveLength(36);expect(images.every(Boolean)).toBeTruthy()
 const decoded=await page.evaluate(async()=>{
  const context=new AudioContext();const names=['background','action','clock','bomb','bubble','dice_result','float','hurray','dice','round','scroll','walk']
  try{return await Promise.all(names.map(async name=>{const response=await fetch(`/game-assets/audio/audio_${name}.mp3`);const buffer=await context.decodeAudioData(await response.arrayBuffer());return {name,duration:buffer.duration}}))}finally{await context.close()}
 });expect(decoded).toHaveLength(12);expect(decoded.every(x=>x.duration>0)).toBeTruthy()
 await expect(page.locator('.runner-piece .role-artwork')).toHaveCount(6)
 await expect(page.locator('.runner-piece .piece-seat')).toHaveCount(0)
 await page.evaluate(()=>{
  (window as any).audioLog=[];(window as any).diceDomLog=[]
  new MutationObserver(()=>{(window as any).diceDomLog.push({rolling:!!document.querySelector('.dice-stage.rolling'),time:performance.now()})}).observe(document.querySelector('.dice-stage')!,{attributes:true,attributeFilter:['class']})
  const s=(window as any).raceStore;s.game={...s.game,seq:3,decision:null,racers:s.game.racers.map((r:any,i:number)=>i===0?{...r,position:1}:r),events:[{seq:2,race:1,type:'RollFinalized',actor:'r1-1',data:{die:1}},{seq:3,race:1,type:'MoveCommitted',actor:'r1-1',text:'前进一步',data:{from:0,to:1,sourceKey:'MAIN'}}]}
 })
 await expect(page.locator('.dice-stage')).toHaveClass(/rolling/)
 await expect(page.locator('[data-racer="r1-1"]')).toHaveAttribute('title',/第1格/)
 const logs=await page.evaluate(()=>({audio:(window as any).audioLog,dom:(window as any).diceDomLog}))
 const rollStart=logs.audio.find((e:any)=>e.event==='start'&&e.loop),rollStop=logs.audio.find((e:any)=>e.event==='stop'&&e.loop)
 expect(rollStart).toBeTruthy();expect(rollStop.time-rollStart.time).toBeGreaterThan(780);expect(rollStop.time-rollStart.time).toBeLessThan(1050)
 const end=logs.dom.find((e:any)=>!e.rolling);expect(Math.abs(end.time-rollStop.time)).toBeLessThan(60)
 const result=logs.audio.find((e:any)=>e.event==='stop'&&!e.loop&&e.duration>.7&&e.duration<1)
 expect(result.delay).toBeLessThanOrEqual(.501);expect(result.delay).toBeGreaterThan(.45)
 const step=logs.audio.find((e:any)=>e.event==='start'&&!e.loop&&e.duration<.3);expect(step.time).toBeGreaterThan(rollStop.time+440)
 const count=logs.audio.length
 await page.evaluate(()=>{const s=(window as any).raceStore;s.game={...s.game}})
 await page.waitForTimeout(200);expect(await page.evaluate(()=>(window as any).audioLog.length)).toBe(count)
 await page.getByRole('button',{name:'声音设置',exact:true}).click()
 await page.getByRole('switch',{name:'游戏音效',exact:true}).uncheck()
 await page.getByRole('switch',{name:'背景音乐',exact:true}).check()
 const starts=await page.evaluate(()=>(window as any).audioLog.filter((e:any)=>e.event==='start').length)
 await page.evaluate(async()=>{const audio=await import('/src/gameAudio.ts' as string);audio.sound('walk');audio.startLoop('test-muted','dice')})
 expect(await page.evaluate(()=>(window as any).audioLog.filter((e:any)=>e.event==='start').length)).toBe(starts)
 await page.screenshot({path:'.local/audio-settings-mobile.png'})
 await page.reload();await page.getByRole('button',{name:'声音设置',exact:true}).click()
 await expect(page.getByRole('switch',{name:'背景音乐',exact:true})).toBeChecked();await expect(page.getByRole('switch',{name:'游戏音效',exact:true})).not.toBeChecked()
})
