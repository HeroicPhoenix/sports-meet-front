import {test,expect} from '@playwright/test'
test('each roll animates before reroll choice; track pause, square cells and two-step map targeting',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/')
 await page.evaluate(async()=>{
  const catalog=await import('/src/roleCatalog.ts' as string);catalog.setRoleCatalog((await import('/tests/fixtures/roles.json' as string)).default)
  const vue=await import('/node_modules/.vite/deps/vue.js' as string),pinia=await import('/node_modules/.vite/deps/pinia.js' as string)
  const Board=(await import('/src/components/RaceBoard.vue' as string)).default,Controls=(await import('/src/components/DecisionControls.vue' as string)).default,{useSession}=await import('/src/stores/session.ts' as string),{mapTargets}=await import('/src/presentation.ts' as string)
  const store=pinia.createPinia(),s=useSession(store);s.status='connected';s.room={members:[{memberId:'p1',nickname:'我'},{memberId:'p2',nickname:'朋友'}]}
  const g=vue.ref({id:'mobile-controls',race:2,seq:1,version:1,turn:1,finish:30,players:['p1','p2'],track:{5:'MOVE:2'},racers:[{id:'r2-1',template:'MAGICIAN',ability:'MAGICIAN',player:'p1',position:0,status:'ACTIVE',trip:false},{id:'r2-2',template:'BANANA',ability:'BANANA',player:'p2',position:11,status:'ACTIVE',trip:false},{id:'r2-3',template:'LEGS',ability:'LEGS',player:'p2',position:11,status:'ACTIVE',trip:false},{id:'r2-4',template:'GUNK',ability:'GUNK',player:'p2',position:19,status:'ACTIVE',trip:false}],events:[{seq:1}],active:'r2-1',decision:{id:'d1',actor:'r2-1',kind:'MAIN_ACTION',prompt:'请选择本次行动',options:{ROLL:'投掷骰子'}}})
  const busy=vue.ref(false),selecting=vue.ref(false),cell=vue.ref(null),board=vue.ref(null);(window as any).commands=[]
  s.act=async(_:string,args:any)=>{(window as any).commands.push(args);s.busy=true;await new Promise(r=>setTimeout(r,60));let patch:any={}
   if(args.option==='ROLL'||args.option==='r2-1:MAGICIAN'){const isFirst=args.option==='ROLL',value=isFirst?2:5;patch={die:value,events:[{seq:isFirst?2:3,turn:1,race:2,type:'RollProposed',actor:'r2-1',data:{die:value}}],decision:{id:isFirst?'d2':'d3',actor:'r2-1',kind:'REROLL',prompt:'临时骰面尚未生效',options:{KEEP:`保留 ${value} 点`,'r2-1:MAGICIAN':'重掷 · 魔术师（r2-1）（剩余 1）'}}}}
   else if(args.option==='KEEP'){patch={racers:g.value.racers.map((r:any)=>r.id==='r2-1'?{...r,position:7,ability:'HYPNOTIST'}:r),events:[{seq:4,turn:1,race:2,type:'RollFinalized',actor:'r2-1',data:{die:5}},{seq:5,turn:1,race:2,type:'MoveCommitted',actor:'r2-1',text:'前进到 5',data:{from:0,to:5,sourceKey:'MAIN'}},{seq:6,turn:1,race:2,type:'MoveCommitted',actor:'r2-1',text:'前进到 7',data:{from:5,to:7,sourceKey:'TRACK:TEST:5:MOVE:2'}}],decision:{id:'d4',actor:'r2-1',kind:'ABILITY',prompt:'选择催眠目标',options:{'r2-2':'香蕉人（r2-2）','r2-3':'大长腿（r2-3）',NO:'放弃能力'}}}}
   else patch={events:[],decision:null}
   g.value={...g.value,...patch,version:g.value.version+1};s.busy=false
  }
  const host=document.createElement('div');host.style.padding='12px';document.body.replaceChildren(host)
  vue.createApp({render:()=>vue.h('main',{},[vue.h(Board,{ref:board,game:g.value,members:[],self:'p1',selecting:selecting.value,selectable:mapTargets(g.value).map((t:any)=>t.position),onCell:(v:any)=>cell.value=v,onAnimating:(v:boolean)=>busy.value=v}),vue.h(Controls,{game:g.value,animating:busy.value,cell:cell.value,onMap:(v:boolean)=>selecting.value=v,onClear:()=>cell.value=null,onRoll:()=>board.value.beginRoll()})])}).use(store).mount(host)
 })
 await page.getByRole('button',{name:'投掷骰子',exact:true}).click();await expect(page.locator('.roll-overlay')).toBeVisible();await expect(page.locator('.dice-stage')).toHaveClass(/rolling/)
 await expect(page.getByRole('heading',{name:'此次掷出了 2 点'})).toBeVisible();await expect(page.getByText('临时骰面尚未生效')).toHaveCount(0)
 await page.getByRole('button',{name:/重新投掷/}).click();await expect(page.locator('.dice-stage')).toHaveClass(/rolling/);await expect(page.getByRole('heading',{name:'此次掷出了 5 点'})).toBeVisible()
 await page.getByRole('button',{name:'保留 5 点',exact:true}).click();await expect(page.locator('.roll-overlay')).not.toBeVisible();const actor=page.locator('.runner-piece').first()
 await expect(actor).toHaveAttribute('title',/第5格/);await page.waitForTimeout(400);await expect(actor).toHaveAttribute('title',/第5格/);await expect(actor).toHaveAttribute('title',/第7格/)
 await page.getByRole('button',{name:'在地图上选择目标'}).click();await expect(page.locator('[data-cell="19"]')).toBeDisabled();await expect(page.locator('[data-cell="11"]')).toBeEnabled()
 const box=await page.locator('[data-cell="11"]').boundingBox();expect(Math.abs(box!.width-box!.height)).toBeLessThan(1);expect(box!.width).toBeGreaterThan(40)
 await page.screenshot({path:'.local/portrait-map-mobile.png',fullPage:true});await page.locator('[data-cell="11"]').click();await expect(page.getByRole('heading',{name:'第 11 格 · 选择目标'})).toBeVisible();await expect(page.getByRole('button',{name:'确认执行能力'})).toBeDisabled()
 await page.getByRole('button',{name:/大长腿.*朋友/}).click();await expect(page.getByText('确认对大长腿执行能力？')).toBeVisible();await page.screenshot({path:'.local/map-target-mobile.png',fullPage:true});await page.getByRole('button',{name:'确认执行能力'}).click()
 expect(await page.evaluate(()=>(window as any).commands.at(-1))).toEqual({decisionId:'d4',option:'r2-3'})
 expect(await page.locator('body').innerText()).not.toMatch(/r\d+-\d+/);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
})
