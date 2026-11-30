<script setup lang="ts">
import {computed,getCurrentInstance,onMounted,onBeforeUnmount,ref,watch} from 'vue'
import roles from '../roleCatalog'
import {playerColor} from '../playerColors'
import {readable} from '../presentation'
import RoleAvatar from './RoleAvatar.vue'
import {preloadCelebration} from '../festivalPreload'
import Fireworks from './Fireworks.vue'
import {sound,startLoop,stopLoop,type Sound} from '../gameAudio'
import AnimatedDice from './AnimatedDice.vue'
import {useSession} from '../stores/session'
onMounted(preloadCelebration)
const props=defineProps<{game:any,members:any[],self:string,replay?:boolean,speed?:number,selectable?:number[],selecting?:boolean,muted?:boolean}>()
const emit=defineEmits<{animating:[value:boolean],cell:[value:number],score:[player:string,delta:number],scores:[value:Record<string,number>],settled:[seq:number]}>()
const session=useSession(),positions=ref<Record<string,number>>({}),rolling=ref(false),die=ref(0),moving=ref(''),caption=ref('准备出发'),skin=ref(localStorage.getItem('track-skin')||'meadow')
const celebration=ref(0),rank=ref(0),audioKey='race-dice-'+getCurrentInstance()!.uid
const cue=(name:Sound,duration?:number)=>{if(!props.muted)sound(name,duration)}
const bubbles=ref<Record<string,string>>({}),trips=ref<Record<string,boolean>>({})
const media=matchMedia('(max-width:720px)'),compact=ref(media.matches)
const resize=()=>compact.value=media.matches;media.addEventListener('change',resize)
const rows=computed(()=>6),columns=computed(()=>Math.ceil(props.game.finish/rows.value)),mapWidth=computed(()=>columns.value*130-20),mapHeight=computed(()=>(rows.value+1)*110)
const rollVisible=ref(false),rollOwner=ref('')
const color=(r:any)=>playerColor(props.game.players.indexOf(r.player))
const name=(id:string)=>(props.game.presentation?.roles||roles).find((r:any)=>r.id===id)?.name||id
const point=(pos:number)=>{if(pos<=0)return{x:55,y:55};const p=Math.min(props.game.finish,pos)-1,col=Math.floor(p/rows.value),row=col%2?rows.value-1-p%rows.value:p%rows.value;return{x:55+col*130,y:165+row*110}}
const direction=(pos:number)=>pos===props.game.finish?'⚑':pos===0?'↓':pos%rows.value===0?'→':Math.floor((pos-1)/rows.value)%2?'↑':'↓'
const tile=(pos:number)=>'/game-assets/ui/'+(pos===0||pos===props.game.finish?'brick_white':[5,15,20,25].includes(pos)?'brick_1':'brick_2')+'.png'
const effectArt=(pos:number)=>'/game-assets/ui/'+((props.game.track[pos]||'').startsWith('TRIP')?'map_trip':(props.game.track[pos]||'').startsWith('SCORE')?'map_score':'map_move')+'.png'
const effectIcon=(pos:number)=>{const e=props.game.track[pos]||'';return e.startsWith('TRIP')?'⚠':e.startsWith('MOVE')?(Number(e.split(':')[1])>0?'↗':'↙'):e.startsWith('SCORE')?'★':''}
const path=computed(()=>Array.from({length:props.game.finish+1},(_,i)=>{const p=point(i);return `${i?'L':'M'}${p.x} ${p.y}`}).join(' '))
const effect=(pos:number)=>{const value=props.game.track[pos];if(!value)return '';return value.startsWith('SCORE')?'★ +1':value.startsWith('TRIP')?'绊倒':value.startsWith('MOVE')?(Number(value.split(':')[1])>0?'前进 '+value.split(':')[1]:'后退 '+Math.abs(Number(value.split(':')[1]))):value}
const tokenPoint=(r:any)=>{
 const pos=positions.value[r.id]??r.position,group=props.game.racers.filter((x:any)=>(positions.value[x.id]??x.position)===pos),i=group.findIndex((x:any)=>x.id===r.id),p=point(pos)
 const cols=group.length===1?1:group.length<=4?2:group.length<=9?3:4, rows=Math.ceil(group.length/cols),size=group.length===1?78:group.length===2?44:group.length<=4?40:group.length<=9?26:19
 const inRow=Math.min(cols,group.length-Math.floor(i/cols)*cols)
 return{x:p.x+(i%cols-(inRow-1)/2)*(size+3),y:p.y+8+(Math.floor(i/cols)-(rows-1)/2)*(size+3),size}
}

watch([rolling,rollVisible,()=>props.muted],([isRolling,visible,muted],old)=>{
 stopLoop(audioKey)
 if(isRolling&&visible&&!muted&&!matchMedia('(prefers-reduced-motion: reduce)').matches)startLoop(audioKey,'dice')
 else if(old?.[0]&&visible&&!muted&&die.value&&!matchMedia('(prefers-reduced-motion: reduce)').matches)cue('dice_result',.5/(props.speed||1))
},{flush:'sync'})
watch(skin,v=>localStorage.setItem('track-skin',v))
let awaitingFinal=false,rollTimer:ReturnType<typeof setTimeout>|undefined
function beginRoll(){clearTimeout(rollTimer);rollVisible.value=true;rolling.value=true;rollOwner.value=name(props.game.racers.find((r:any)=>r.id===props.game.decision?.actor)?.template);rollTimer=setTimeout(cancelRoll,18000)}
function cancelRoll(){clearTimeout(rollTimer);rollVisible.value=false;rolling.value=false}
defineExpose({beginRoll,cancelRoll})
let epoch=0,lastSeq=0,visualActive='',chain=Promise.resolve(),identity=''
const delay=(ms:number)=>new Promise(r=>setTimeout(r,matchMedia('(prefers-reduced-motion: reduce)').matches?0:ms/(props.speed||1)))
function syncScores(g:any){const scores={...g.scores};if(!g.phase?.endsWith('RESULT'))for(const a of (g.awards||[]).filter((a:any)=>a.race===g.race))scores[a.player]-=a.points;emit('scores',scores)}
function reset(g:any){rank.value=0;celebration.value=0;syncScores(g);epoch++;cancelRoll();awaitingFinal=!!(g.rawDie||g.die);bubbles.value={};trips.value=Object.fromEntries(g.racers.map((r:any)=>[r.id,!!r.trip]));visualActive=g.active;identity=g.id+':'+g.race;positions.value=Object.fromEntries(g.racers.map((r:any)=>[r.id,r.position]));lastSeq=Math.max(0,...(g.events||[]).map((e:any)=>e.seq));die.value=g.rawDie||g.die||0;rolling.value=false;moving.value='';emit('animating',false);emit('settled',g.seq)}
watch(()=>props.game,g=>{
 if(identity!==g.id+':'+g.race || (props.replay&&g.seq<lastSeq)){reset(g);return}
 const end=Math.max(lastSeq,...(g.events||[]).map((e:any)=>e.seq));if(end<=lastSeq)return
 const start=lastSeq;lastSeq=end;const generation=epoch,target=JSON.parse(JSON.stringify(g))
 emit('animating',true)
 chain=chain.catch(()=>{}).then(async()=>{
  if(generation!==epoch)return
  emit('animating',true)
  try{
   let events=(target.events||[]).filter((e:any)=>e.seq>start&&e.seq<=end)
   if(events.length&&events[0].seq>start+1){let cursor=start,all:any[]=[];while(cursor<end){const page=await session.query('EVENTS',{gameId:target.id,afterSeq:cursor});all.push(...page.events.filter((e:any)=>e.seq<=end));if(!page.hasMore||page.throughSeq<=cursor)break;cursor=page.throughSeq}events=all}
   for(const e of events){
    if(generation!==epoch)return
    if(e.race!==target.race)continue
    if(e.type==='ScoreChanged'&&!events.some((a:any)=>a.type==='AwardClaimed'&&a.actor===e.actor&&a.seq===e.seq+1)){
     // Only animate the event delta: standings points stay pending until the round ends.
     cue('float');emit('score',e.data.player,Number(e.data.delta));caption.value=readable(e.text,target);await delay(1000);if(generation!==epoch)return
    }
    if(e.type==='Finished'){cue('hurray');celebration.value++;caption.value=name(target.racers.find((r:any)=>r.id===e.actor)?.template)+' 冲过终点！';await delay(900);if(generation!==epoch)return}
    if(e.type==='AwardClaimed'){rank.value=e.data.rank;caption.value=`${e.data.rank===1?'🥇 第一名':'🥈 第二名'}：${name(target.racers.find((r:any)=>r.id===e.actor)?.template)}${e.data.reason==='LAST_REMAINING'?' · 剩余角色直接获奖':''}`;await delay(1200);if(generation!==epoch)return}
    if(e.type==='RaceEnded'){
     caption.value='名次已确定，开始结算积分';await delay(1000);if(generation!==epoch)return
     for(const a of target.awards.filter((a:any)=>a.race===target.race))emit('score',a.player,Number(a.points))
     cue('round');caption.value='积分已入账，本轮比赛结束';await delay(1800);if(generation!==epoch)return
    }
    if(e.type==='TurnStarted'){visualActive=e.actor;if(target.racers.find((r:any)=>r.id===e.actor)?.player===props.self)cue('clock')}
    if(e.type==='Recovered'){trips.value[e.actor]=false;cue('action')}
    if(e.type==='Eliminated')cue('bomb')
    if(e.type==='Tripped'||e.type==='AbilityUseAccepted'||e.type==='RoleTriggered'){
     const racer=target.racers.find((r:any)=>r.id===e.actor)
     if(racer){
      const key=e.type==='Tripped'?'trip':(e.data?.triggerMode||(e.actor===visualActive?'SELF':'OTHER')).toLowerCase()
      const role=e.type==='Tripped'?racer.template:(e.data?.ability||racer.ability||racer.template)
      const text=(target.presentation?.speech||session.speech).roles?.[role]?.[key]||''
      if(e.type==='Tripped'){trips.value[e.actor]=true;cue('bomb')}else cue('bubble')
      if(text){bubbles.value[e.actor]=text;caption.value=name(racer.template)+'：'+text;await delay(1100);if(generation!==epoch)return;delete bubbles.value[e.actor]}
     }
    }
    if(e.type==='RollProposed'||(e.type==='RollFinalized'&&!awaitingFinal)){
     clearTimeout(rollTimer);rollVisible.value=true;rolling.value=true;rollOwner.value=name(target.racers.find((r:any)=>r.id===e.actor)?.template);caption.value='骰子翻滚中…';await delay(850);if(generation!==epoch)return;die.value=e.data.die;rolling.value=false;caption.value=`掷出了 ${e.data.die} 点`;await delay(500);if(generation!==epoch)return;rollVisible.value=false;awaitingFinal=e.type==='RollProposed'
    }
    if(e.type==='RollFinalized'){awaitingFinal=false;die.value=e.data.die}
    if(e.type==='FinishNotAwarded'){caption.value=readable(e.text,target);await delay(1800);if(generation!==epoch)return}

    if(['MoveCommitted','WarpCommitted'].includes(e.type)){
     const from=Number(e.data.from),to=Number(e.data.to);if(!Number.isFinite(from)||!Number.isFinite(to))continue
     positions.value[e.actor]=from
     if(String(e.data.sourceKey||'').startsWith('TRACK:')){moving.value='';caption.value='踩中 '+effect(from)+' 格，准备移动';bubbles.value[e.actor]=effect(from);cue('float');await delay(850);if(generation!==epoch)return;delete bubbles.value[e.actor]}
     moving.value=e.actor;caption.value=readable(e.text,target)
     if(e.type==='WarpCommitted'){cue('float');await delay(180);if(generation!==epoch)return;positions.value[e.actor]=to;await delay(260)}
     else for(let n=from;n!==to;){n+=Math.sign(to-n);positions.value[e.actor]=n;cue('walk',.34/(props.speed||1));await delay(480);if(generation!==epoch)return}
     moving.value=''
    }
   }
  }catch{if(generation===epoch){caption.value='已同步最新赛场';syncScores(target)}}finally{if(generation===epoch){positions.value=Object.fromEntries(target.racers.map((r:any)=>[r.id,r.position]));trips.value=Object.fromEntries(target.racers.map((r:any)=>[r.id,!!r.trip]));rolling.value=false;moving.value='';emit('animating',false);emit('settled',target.seq)}}
 })
},{immediate:true})
watch(()=>session.error,error=>{if(error)cancelRoll()})
watch(()=>session.status,status=>{if(!props.replay&&status!=='connected'){cancelRoll();epoch++;identity='';rolling.value=false;moving.value='';emit('animating',false)}})
onBeforeUnmount(()=>{stopLoop(audioKey);media.removeEventListener('change',resize);epoch++;cancelRoll();emit('animating',false)})
</script>
<template>
<section class="board scenic-board portrait-board" :class="skin" :style="{'--track-aspect':mapWidth/mapHeight,'--step-duration':.34/(speed||1)+'s'}" aria-label="比赛赛道">
 <div class="board-heading"><div><span class="eyebrow">{{game.race%2?'微风草场':'狂野赛场'}} / {{game.race}} · 4</span><h2>{{selecting?'点选高亮格子':'向终点，出发！'}}</h2></div><label class="theme-picker">赛场主题<select v-model="skin" aria-label="赛场主题"><option value="meadow">晴日草场</option><option value="candy">糖果暮色</option><option value="lava">熔岩峡谷</option></select></label></div>
 <div class="track-viewport"><div class="track-stage">
  <svg :viewBox="`0 0 ${mapWidth} ${mapHeight}`" class="scenic-track" role="img" aria-label="折返方格赛道，沿箭头前往终点">
   <path :d="path" fill="none" stroke="var(--road-edge)" stroke-width="18" stroke-linejoin="round"/>
   <g v-for="pos in game.finish+1" :key="pos" :data-position="pos-1">
    <rect :x="point(pos-1).x-50" :y="point(pos-1).y-50" width="100" height="100" rx="9" :fill="pos===1||pos===game.finish+1?'#dce0df':[5,15,20,25].includes(pos-1)?'#f3b1a2':'#f4db89'" stroke="var(--road-edge)" stroke-width="2"/>
    <image :href="tile(pos-1)" :x="point(pos-1).x-49" :y="point(pos-1).y-49" width="98" height="98" opacity=".35"/>
    <image v-if="pos===game.finish+1" href="/game-assets/ui/map_final.png" :x="point(pos-1).x-25" :y="point(pos-1).y-21" width="50" height="55"/>
    <text :x="point(pos-1).x-38" :y="point(pos-1).y-29" class="map-number">{{pos===1?'起点':pos===game.finish+1?'终点':pos-1}}</text>
    <text :x="point(pos-1).x+36" :y="point(pos-1).y-27" text-anchor="middle" class="map-direction">{{direction(pos-1)}}</text>
    <image v-if="effectIcon(pos-1)" :href="effectArt(pos-1)" :x="point(pos-1).x+6" :y="point(pos-1).y-16" width="38" height="38" class="map-effect-icon" :transform="(game.track[pos-1]||'').startsWith('MOVE:-')?`rotate(180 ${point(pos-1).x+25} ${point(pos-1).y+3})`:undefined"/>

    <text :x="point(pos-1).x" :y="point(pos-1).y+39" text-anchor="middle" class="map-effect">{{effect(pos-1)}}</text>
   </g>
  </svg>
  <button v-for="pos in game.finish+1" :key="pos" class="cell-hit" :class="{targetable:selecting&&selectable?.includes(pos-1)}" :data-cell="pos-1" :style="{left:(point(pos-1).x-50)/(mapWidth/100)+'%',top:(point(pos-1).y-50)/(mapHeight/100)+'%',width:100/(mapWidth/100)+'%',height:100/(mapHeight/100)+'%'}" :disabled="!selecting||!selectable?.includes(pos-1)" :aria-label="'第 '+(pos-1)+' 格'+(selectable?.includes(pos-1)?'，可选目标':'')" @click="emit('cell',pos-1)"/>
  <div v-for="r in game.racers" :key="r.id" class="runner-piece" :data-racer="r.id" :class="{moving:moving===r.id,tripped:trips[r.id],speaking:!!bubbles[r.id],active:game.active===r.id,mine:r.player===self,eliminated:r.status==='ELIMINATED'}" :style="{left:tokenPoint(r).x/(mapWidth/100)+'%',top:tokenPoint(r).y/(mapHeight/100)+'%','--runner-color':color(r),width:tokenPoint(r).size/mapWidth*100+'%',height:tokenPoint(r).size/mapHeight*100+'%'}" :title="name(r.template)+' · 第'+(positions[r.id]??r.position)+'格'"><span v-if="bubbles[r.id]" class="speech-bubble" :class="{'bubble-left':tokenPoint(r).x<100,'bubble-right':tokenPoint(r).x>mapWidth-100}" role="status">{{bubbles[r.id]}}</span><span v-if="trips[r.id]" class="trip-badge">绊倒</span><img v-if="trips[r.id]" class="piece-trip-mask" src="/game-assets/ui/mask_trip.png" alt=""/><RoleAvatar :id="r.template" :name="name(r.template)"/><span class="piece-owner">{{members.find(m=>m.memberId===r.player)?.nickname?.slice(0,3)}}</span></div>
 </div>
 </div>
 <Fireworks v-if="celebration" :key="celebration"/>
 <div class="board-caption" aria-live="polite"><img v-if="rank" class="rank-medal" :src="`/game-assets/ui/rank_${rank}.png`" :alt="rank===1?'第一名':'第二名'"/><strong>{{caption}}</strong><span v-if="die">上次投掷 {{die}} 点</span></div>
 <div class="runner-legend"><span v-for="r in game.racers" :key="r.id" :style="{'--runner-color':color(r)}"><RoleAvatar :id="r.template" :name="name(r.template)"/><b>{{name(r.template)}}</b><small>{{r.player===self?'我的选手':''}}<em v-if="trips[r.id]" class="trip-text">绊倒 · 待起身</em></small></span></div>
 <Teleport to="body"><div v-show="rollVisible" class="roll-overlay" role="status"><div class="roll-card"><span>{{rollOwner}}投掷骰子</span><AnimatedDice :value="die" :rolling="rolling"/><strong>{{rolling?'好运正在路上…':`掷出了 ${die} 点`}}</strong></div></div></Teleport>
</section></template>
