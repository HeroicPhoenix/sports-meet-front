<script setup lang="ts">
import {computed,onMounted,onUnmounted,ref,shallowRef,watch} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import {useSession} from './stores/session'
import DecisionControls from './components/DecisionControls.vue'
import {mapTargets,readable} from './presentation'
import PlayerRoster from './components/PlayerRoster.vue'
import AudioSettings from './components/AudioSettings.vue'
import {setMusicRoom,sound} from './gameAudio'
import ScoreBadge from './components/ScoreBadge.vue'
import RoleDetails from './components/RoleDetails.vue'
import RoleCard from './components/RoleCard.vue'
import RaceBoard from './components/RaceBoard.vue'
import ReplayPanel from './components/ReplayPanel.vue'
import MapGallery from './components/MapGallery.vue'
import ProfilePanel from './components/ProfilePanel.vue'
import AdminPanel from './components/AdminPanel.vue'
import DebugDownload from './components/DebugDownload.vue'
import roles from './roleCatalog'
import {playerColor} from './playerColors'
import IcpFooter from './components/IcpFooter.vue'
import {SHOW_FILING} from './runtime'
const s=useSession(),route=useRoute(),router=useRouter()
const inspectedMember=ref<any>(null),inspectedRole=ref('')
const detailRole=computed(()=>roles.find(r=>r.id===inspectedRole.value))
const selectingRoster=computed(()=>['DRAFT','SELECT_RACERS'].includes(game.value?.phase))
const draftCards=computed(()=>game.value?.draftDisplay||game.value?.display||[])
const board=ref<any>(null),selectingMap=ref(false),selectedCell=ref<number|null>(null)
const targetCells=computed(()=>mapTargets(game.value).map(t=>t.position))
const showReplay=ref(false),showMaps=ref(false),animating=ref(false)
const game=shallowRef<any>(null),pendingGame=shallowRef<any>(null)
const registration=ref<any>(null),registrationCode=ref('')
const adminPage=computed(()=>route.path==='/admin'&&!!s.user)
async function loadRegistration(){if(s.status==='connected'&&!s.user)registration.value=await s.query('REGISTRATION_POLICY')}
watch(()=>[s.status,s.user?.id],()=>{loadRegistration().catch(()=>{})},{immediate:true})
const registrationTimer=setInterval(()=>loadRegistration().catch(()=>{}),15000)
onUnmounted(()=>clearInterval(registrationTimer))
const rememberMe=ref(false)
const authMode=ref('login'),username=ref(''),password=ref(''),nickname=ref(''),authBusy=ref(false)
const historyGameId=ref('')
const rooms=ref<any[]>([]),roomName=ref('周末胡闹小分队'),roomCode=ref(''),selected=ref<string[]>([]),showRules=ref(false),showTimeline=ref(false),ruleSearch=ref(''),history=ref<any[]>([]),historyEvents=ref<any[]>([])
const self=computed(()=>s.room?.myMemberId||''),owner=computed(()=>s.room?.owner_id===s.user?.id||s.user?.role==='ADMIN')
const ownMember=computed(()=>s.room?.members?.find((m:any)=>m.userId===s.user?.id))
const allReady=computed(()=>s.room?.members?.length>=1&&s.room.members.every((m:any)=>m.ready&&m.enabled))
const memberName=(id:string)=>s.room?.members?.find((m:any)=>m.memberId===id)?.nickname||'玩家'
const roleName=(id:string)=>roles.find(r=>r.id===id)?.name||id
const shownScores=ref<Record<string,number>>({}),resultReady=ref(true),draftNotice=ref(false)
// Keep the current race visible if another client advances while our event animation is running.
watch(()=>s.game,incoming=>{
 if(animating.value&&game.value&&incoming?.id===game.value.id&&(incoming.race!==game.value.race||incoming.phase==='MATCH_RESULT'))pendingGame.value=incoming
 else {pendingGame.value=null;game.value=incoming}
},{immediate:true,flush:'sync'})
watch(animating,busy=>{if(!busy&&pendingGame.value){const next=pendingGame.value;pendingGame.value=null;game.value=next}},{flush:'post'})
watch(()=>game.value,(g,old)=>{
 if(!g){shownScores.value={};resultReady.value=true;return}
 if(!old||old.id!==g.id||old.race!==g.race||(['DRAFT','SELECT_RACERS'].includes(old.phase)&&g.phase==='RACING')){
  shownScores.value={...g.scores};resultReady.value=true
  if(g.phase==='RACING')for(const a of (g.awards||[]).filter((a:any)=>a.race===g.race))shownScores.value[a.player]-=a.points
 }else if(g.seq>old.seq&&g.phase==='RACE_RESULT')resultReady.value=false
},{immediate:true,flush:'sync'})
function showScore(player:string,delta:number){shownScores.value={...shownScores.value,[player]:(shownScores.value[player]||0)+delta}}
function settled(seq:number){if(seq===game.value?.seq){resultReady.value=true}}
watch(()=>[game.value?.id,game.value?.phase,game.value?.draftPlayer,game.value?.hand?.length,self.value].join(':'),()=>{
 draftNotice.value=game.value?.phase==='DRAFT'&&game.value?.draftPlayer===self.value
},{immediate:true})
const draftOwner=(id:string)=>game.value?.draftOwners?game.value.draftOwners[id]:game.value?.rosters?.find((r:any)=>[...(r.remaining||[]),...(r.active||[]),...(r.used||[])].includes(id))?.player
const currentRacer=computed(()=>game.value?.racers?.find((r:any)=>r.id===game.value.active))
const filteredRoles=computed(()=>roles.filter(r=>r.name.includes(ruleSearch.value)||r.description.includes(ruleSearch.value)))
const standings=computed(()=>game.value?.standings||Object.entries(game.value?.scores||{}).sort((a:any,b:any)=>b[1]-a[1]).map(([player,score],i)=>({player,score,rank:i+1,champions:game.value.awards.filter((a:any)=>a.player===player&&a.rank===1).length,runnersUp:game.value.awards.filter((a:any)=>a.player===player&&a.rank===2).length})))
const phaseName=computed(()=>({DRAFT:'蛇形选秀',SELECT_RACERS:'选择阵容',RACING:'比赛进行中',RACE_RESULT:'本轮结算',MATCH_RESULT:'最终成绩',ENGINE_PAUSED:'规则暂停'} as any)[game.value?.phase]||'准备大厅')
watch(()=>[game.value?.id,game.value?.race,game.value?.phase].join(':'),()=>{selected.value=[];inspectedRole.value=''})
watch(()=>s.room?.id,()=>inspectedMember.value=null)
watch(()=>s.user?.id,async id=>{if(id)rooms.value=await s.query('ROOM_LIST');else{authMode.value='login';password.value='';showRules.value=false;showReplay.value=false;showMaps.value=false;showTimeline.value=false;inspectedMember.value=null}})
watch(()=>s.roomRevision,()=>{if(s.user&&!s.room)refresh().catch(()=>{})})
watch(()=>s.room?.id,id=>setMusicRoom(!!id),{immediate:true})
watch(()=>[game.value?.id,game.value?.race,game.value?.phase].join(':'),(next,old)=>{if(old&&next!==old&&game.value?.phase==='RACING')sound('round')})
watch(draftNotice,visible=>{if(visible)sound('clock')})
onMounted(()=>s.connect())
async function auth(){authBusy.value=true;try{if(authMode.value==='register')await s.query('REGISTER',{username:username.value,password:password.value,nickname:nickname.value,registrationCode:registrationCode.value});await s.login(username.value,password.value,rememberMe.value);await router.replace('/')}finally{authBusy.value=false}}
async function refresh(){rooms.value=await s.query('ROOM_LIST')}
async function roomCommand(type:string,params:any={}){await s.sync();try{await s.command(type,params,s.room?.version)}catch(e:any){if(type==='ROOM_READY'&&e.code==='VERSION_CONFLICT'){await s.sync();await s.command(type,params,s.room?.version)}else throw e}await refresh()}
async function switchRoom(){if(game.value&&game.value.phase!=='MATCH_RESULT'&&!confirm('切换房间将终止当前比赛并保留回放，确认继续？'))return;await roomCommand('ROOM_JOIN',{code:roomCode.value});roomCode.value=''}
async function leave(){if(confirm(game.value?'退出将终止当前对局，保留历史记录，其他成员返回大厅。确定退出？':'退出当前房间？'))await roomCommand('ROOM_LEAVE',{confirmAbort:!!game.value})}
async function kick(userId:string){if(confirm(game.value?'移除成员会终止当前对局并保留历史。确定继续？':'将该成员移出房间？'))await roomCommand('ROOM_KICK',{userId,confirmAbort:!!game.value})}
async function abort(){if(confirm('终止本局？当前对局会保留在历史中，但不能继续参赛。'))await roomCommand('ROOM_ABORT',{reason:'房主手动终止'})}
function choose(id:string){if(selected.value.includes(id))inspectedRole.value=id;else if(selected.value.length<game.value.entrants)selected.value.push(id)}
async function submitSelection(){await s.act('SELECT_RACERS',{cards:selected.value})}
async function replayHistory(){historyGameId.value='';historyEvents.value=[];history.value=await s.query('GAME_HISTORY');showTimeline.value=true}
async function loadHistory(gameId:string){historyGameId.value=gameId;let cursor=0,more=true;historyEvents.value=[];while(more){const result=await s.query('EVENTS',{gameId,afterSeq:cursor});historyEvents.value.push(...result.events);cursor=result.throughSeq;more=result.hasMore}}
</script>
<template>
<div class="app-page">
<div class="app-shell" :class="{'single-screen-race':!adminPage&&(game?.phase==='RACING'||(game?.phase==='RACE_RESULT'&&!resultReady)||selectingRoster),'single-screen-selection':!adminPage&&selectingRoster,'many-players':s.room?.members?.length>6,'dense-draft':game?.phase==='DRAFT'&&draftCards.length>12}">
  <header class="topbar"><a href="#/" class="brand"><span class="brand-icon">↗</span><div><strong>胡闹运动会</strong><small>LET THE CHAOS BEGIN</small></div></a><div class="top-actions"><span class="connection" :class="s.status"><i></i>{{s.status==='connected'?'已连接':'重新连接中'}}</span><button v-if="s.user" class="icon-button" @click="showRules=true" title="规则图鉴">?</button><button v-if="s.user?.role==='ADMIN'" @click="router.push('/admin')" class="nav-button">管理</button><button v-if="s.user" class="avatar-button" @click="router.push('/profile')"><img v-if="s.user.avatar" :src="s.user.avatar" alt="头像"/><span v-else>{{s.user.nickname?.slice(0,1)}}</span><b>{{s.user.nickname}}</b></button></div><AudioSettings/></header>
  <div v-if="s.error" role="alert" class="toast error"><span>{{s.error}}</span><button @click="s.error=''" aria-label="关闭错误">×</button></div><div v-if="s.notice&&s.busy" class="toast">{{s.notice}}</div>
  <main v-if="s.restoring" class="restore-session" role="status" aria-live="polite"><span>↻</span><h2>正在恢复房间与比赛…</h2><p>连接恢复后，将自动回到你当前所在的位置。</p></main>
  <main v-else-if="!s.user" class="auth-layout"><section class="hero"><div class="hero-label"><span>●</span> FRIENDS. DICE. UNEXPECTED TURNS.</div><h1>友谊第一，<br/><em>胡闹</em>到底。</h1><p>36 位脑洞选手，4 轮意外赛程。<br/>叫上朋友，看看谁先冲过终点。</p><div class="hero-chips"><span>1—10 人同场</span><span>实时联机</span><span>手机也能玩</span></div><div class="hero-art" aria-hidden="true"><div class="oval-track"><span class="art-runner frog">🐸</span><span class="art-runner rocket">🚀</span><span class="art-runner banana">🍌</span><span class="art-number">GO!</span><span class="finish-flag">🏁</span></div><div class="sticker">不按套路出牌<br/><b>才是正经比赛。</b></div></div></section><section class="auth-card"><span class="eyebrow">READY, SET, GO!</span><h2>{{authMode==='login'?'欢迎回到赛场':'加入胡闹小分队'}}</h2><p class="muted">{{authMode==='login'?'登录后可继续之前的房间和比赛。':'创建账号，开启你的第一场运动会。'}}</p><form @submit.prevent="auth"><label>用户名<input v-model="username" autocomplete="username" placeholder="输入用户名" required pattern="[A-Za-z0-9_]{3,32}" maxlength="32"/></label><label v-if="authMode==='register'">昵称<input v-model="nickname" placeholder="朋友们怎么称呼你" maxlength="48" required/></label><label>密码<input v-model="password" type="password" :autocomplete="authMode==='login'?'current-password':'new-password'" placeholder="至少 8 位密码" minlength="8" maxlength="72" required/></label><label v-if="authMode==='register'&&registration?.codeRequired">注册码<input v-model="registrationCode" required maxlength="40" autocomplete="off" placeholder="请输入管理员提供的一次性注册码"/></label><p v-if="authMode==='register'&&!registration?.enabled" class="muted">注册暂未开放，请联系管理员。</p><label class="checkbox remember-login"><input type="checkbox" v-model="rememberMe"/>保存登录状态（30天）</label><button class="primary full" :disabled="authBusy||s.status!=='connected'||(authMode==='register'&&!registration?.enabled)">{{authBusy?'请稍候…':authMode==='login'?'登录，准备开跑 ↗':'注册并登录 ↗'}}</button></form><p v-if="registration&&!registration.enabled&&authMode==='login'" class="muted">注册暂未开放，请联系管理员。</p><button v-if="registration?.enabled||authMode==='register'" class="text-button auth-switch" @click="authMode=authMode==='login'?'register':'login';loadRegistration()">{{authMode==='login'?'还没有账号？立即注册':'已有账号？返回登录'}}</button><div class="auth-note"><span>✦</span> 所有骰子与技能均由服务器裁定</div></section></main>
  <AdminPanel v-else-if="adminPage&&s.user?.role==='ADMIN'" @close="router.push('/')"/><main v-else-if="adminPage" class="lobby-layout"><h1>需要管理员权限</h1><button class="secondary" @click="router.push('/')">返回游戏</button></main>
  <main v-else-if="!s.room" class="lobby-layout"><section class="page-intro"><div><span class="eyebrow">THE CLUBHOUSE</span><h1>今天，和谁一起胡闹？</h1><p class="muted">创建一间房，或者带着房间码加入朋友。</p></div><button class="text-button" @click="s.logout">退出登录</button></section><div class="lobby-grid"><section class="panel room-create"><div class="section-number">01 / CREATE</div><h2>集合，你的小分队</h2><p>你将成为房主。全员准备后，就能开赛。</p><form @submit.prevent="roomCommand('ROOM_CREATE',{name:roomName})"><label>房间名称<input v-model="roomName" maxlength="64" required/></label><button class="primary" :disabled="s.busy">创建房间 ↗</button></form></section><section class="panel room-join"><div class="section-number">02 / JOIN</div><h2>朋友已经在等你？</h2><p>输入六位房间码，一步回到赛场。</p><form @submit.prevent="roomCommand('ROOM_JOIN',{code:roomCode})"><label>房间码<input v-model="roomCode" placeholder="例如 A1B2C3" maxlength="8" required class="code-input"/></label><button class="secondary" :disabled="s.busy">加入房间 →</button></form></section></div><section v-if="s.lastRoom&&s.lastRoom.status==='LOBBY'" class="return-room"><span>↶ 上次的房间：<b>{{s.lastRoom.name}}</b></span><button class="secondary" @click="roomCommand('ROOM_JOIN',{code:s.lastRoom.code})">再次加入</button></section><section class="room-directory"><div class="section-heading"><h2>正在集合的房间 <small>{{rooms.length}}</small></h2><div><button class="text-button" @click="showReplay=true">回合回放</button><button class="text-button" @click="replayHistory">历史比赛</button><button class="text-button" @click="refresh">刷新 ↻</button></div></div><div v-if="!rooms.length" class="empty"><span>🏟️</span><p>赛场还很安静。创建今天的第一间房吧。</p></div><div class="room-list"><article v-for="r in rooms" :key="r.id" class="room-tile"><span class="room-tile-icon">⚑</span><div><h3>{{r.name}}</h3><small>{{r.code}} · {{r.member_count}} / 10 人</small></div><button class="secondary" :disabled="r.status!=='LOBBY'||s.busy||r.member_count>=10" @click="roomCommand('ROOM_JOIN',{code:r.code})">{{r.status==='PLAYING'?'比赛中':'加入 →'}}</button></article></div></section></main>
  <main v-else class="room-layout" :class="{'mobile-race':game?.racers?.length}"><section class="room-header"><div><span class="eyebrow">{{s.room.code}} / {{phaseName}}</span><h1>{{s.room.name}}</h1></div><div class="room-tools"><button class="text-button" @click="showReplay=true">回合回放</button><button class="text-button" @click="showMaps=true">地图备选</button><button class="text-button" @click="showRules=true">角色图鉴</button><button class="text-button" @click="showTimeline=true">比赛记录</button><button class="text-button" @click="leave">退出房间</button><button v-if="game&&owner&&game.phase!=='MATCH_RESULT'" class="text-button danger-text" @click="abort">终止本局</button></div></section>
    <details class="room-switch"><summary>切换房间</summary><form @submit.prevent="switchRoom"><label>目标房间码<input v-model="roomCode" maxlength="8" required placeholder="输入朋友的房间码"/></label><button class="secondary" :disabled="s.busy">加入并退出原房间</button></form><p class="content-note">加入成功后自动退出原房间；目标不可加入时保留原房间。</p></details>
    <section class="players"><article v-for="(m,i) in s.room.members" :key="m.memberId" class="player" role="button" tabindex="0" :aria-label="'查看'+m.nickname+'的角色'" @click="inspectedMember=m" @keydown.enter="inspectedMember=m" @keydown.space.prevent="inspectedMember=m" :class="{self:m.userId===s.user.id,playing:currentRacer?.player===m.memberId}" :style="{'--player-color':playerColor(Number(i))}"><div class="player-avatar"><img v-if="m.avatar" :src="m.avatar" alt="头像"/><span v-else>{{m.nickname.slice(0,1)}}</span></div><div class="player-text"><strong>{{m.nickname}} <small v-if="m.userId===s.room.owner_id">房主</small></strong><span v-if="game">{{game.racers.filter((r:any)=>r.player===m.memberId).map((r:any)=>roleName(r.template)).join(' / ')||'选择参赛者'}}</span><span v-else :class="{ready:m.ready}">{{m.ready?'✓ 已准备':'等待准备'}}</span></div><ScoreBadge v-if="game" :key="game.id+':'+m.memberId" :value="shownScores[m.memberId]??0"/><button v-if="owner&&m.userId!==s.room.owner_id" class="kick" title="移出房间" @click.stop="kick(m.userId)">×</button></article></section>
    <section v-if="!game" class="waiting-room"><div class="waiting-art">🏟️<span>等人齐了，好戏开场。</span></div><div class="waiting-info"><span class="eyebrow">IN THE LOCKER ROOM</span><h2>准备好制造一点混乱了吗？</h2><p>每局 4 轮，冠军和亚军获得积分。1～3 人时每人操控两位选手，4～10 人时每人一位。单人可独自练习；10 人时前后两阶段各选两个角色，第三轮前重新选秀。</p><div class="room-settings"><label>技能选择时限<select :value="s.room.decision_seconds" :disabled="!owner||s.busy" @change="roomCommand('ROOM_CONFIG',{decisionSeconds:Number(($event.target as HTMLSelectElement).value)})"><option :value="0">关闭 · 等待玩家选择</option><option :value="30">30 秒</option><option :value="60">60 秒</option><option :value="120">120 秒</option></select></label></div><p class="content-note">当前提供温和 / 狂野测试赛道。原始图片未提供正式赛道逐格规则。</p><div class="action-row"><button class="secondary" :disabled="s.busy" @click="roomCommand('ROOM_READY',{ready:!ownMember?.ready})">{{ownMember?.ready?'取消准备':'我准备好了 ✓'}}</button><button v-if="owner" class="primary" :disabled="!allReady||s.busy" @click="roomCommand('ROOM_START')">{{s.room.members.length===1?'开始双角色练习 ↗':s.room.members.length===10?'开始大房间比赛 ↗':'全员开跑 ↗'}}</button></div><small class="muted">房间码 {{s.room.code}} · 邀请朋友在相同网址登录并加入</small></div></section>
    <template v-else>
      <p v-if="game.turnOrderMode==='FIXED_LEGACY'&&game.entrants===2" class="content-note">这是升级前的对局，按原有角色顺序继续。新开局支持每次重新选择两位角色的行动先后。</p><div class="race-progress"><span v-for="i in 4" :key="i" :class="{current:i===game.race,done:i<game.race}"><b>0{{i}}</b>{{i%2?'温和':'狂野'}}赛道 <small>冠军 +{{[3,4,4,5][i-1]}} / 亚军 +{{[1,2,2,3][i-1]}}</small></span></div>
      <section v-if="game.phase==='DRAFT'" class="draft-section"><div class="section-heading"><div><span class="eyebrow">DRAFT / BATCH {{game.draftBatch}}</span><h2>{{game.draftPlayer===self?(game.mode==='LARGE'&&game.draftStage===2?'后两轮重新选秀，轮到你了':'轮到你挑选选手了'):'等待 '+memberName(game.draftPlayer)+' 选秀'}}</h2><p>蛇形顺序选秀；已选角色再次点击可看完整介绍。</p></div><span class="pill">{{game.mode==='LARGE'?'第'+game.draftStage+'阶段 · ':''}}已拥有 {{game.hand.length}} 位</span></div><div class="role-grid"><RoleCard v-for="id in draftCards" :key="id" :id="id" :seat="game.players.indexOf(draftOwner(id)||self)+1" inspectable @inspect="inspectedRole=id" :owner="draftOwner(id)?memberName(draftOwner(id)):undefined" :selected="!game.display.includes(id)" :disabled="!game.display.includes(id)||game.draftPlayer!==self||s.busy" @click="s.act('PICK_DRAFT',{card:id})"/></div><div v-if="game.hand.length" class="my-roster"><h3>我的阵容</h3><span v-for="id in game.hand" :key="id" class="pill">{{roleName(id)}}</span></div></section>
      <section v-else-if="game.phase==='SELECT_RACERS'" class="draft-section"><div class="section-heading"><div><span class="eyebrow">PICK YOUR RUNNERS</span><h2>{{game.mySelection.length?'阵容已锁定，等待其他玩家':'本轮，派谁上场？'}}</h2><p>选择 {{game.entrants}} 名参赛者{{game.entrants===2?'，每次轮到你时可重新选择先行动的角色':''}}。全员锁定后同时公开。</p></div><span class="pill">{{game.lockedPlayers.length}} / {{s.room.members.length}} 人已锁定</span></div><div class="role-grid"><RoleCard v-for="id in game.hand" :key="id" :id="id" :seat="game.players.indexOf(self)+1" inspectable @inspect="inspectedRole=id" :selected="selected.includes(id)||game.mySelection.includes(id)" :index="selected.indexOf(id)+1" :disabled="!!game.mySelection.length||s.busy" @click="choose(id)"/></div><div class="selection-submit"><p>{{selected.map(roleName).join(' → ')||'点击选择，再次点击查看完整介绍'}}</p><button class="primary" :disabled="selected.length!==game.entrants||s.busy||!!game.mySelection.length" @click="submitSelection">锁定本轮阵容 →</button></div></section>
      <RaceBoard :muted="showReplay" ref="board" :selecting="selectingMap&&!s.busy&&!animating" :selectable="targetCells" @cell="selectedCell=$event" v-if="['RACING','ENGINE_PAUSED','RACE_RESULT'].includes(game.phase)" :game="game" :members="s.room.members" :self="self" @animating="animating=$event" @score="showScore" @scores="shownScores=$event" @settled="settled"/><template v-if="game.phase==='RACING'||game.phase==='ENGINE_PAUSED'"><section class="racer-status"><span v-for="r in game.racers" :key="r.id" :class="{own:r.player===self}">{{roleName(r.template)}}<small v-if="r.ability!==r.template">（能力：{{roleName(r.ability)}}）</small> · {{r.status==='FINISHED'?'已完赛':r.status==='ELIMINATED'?'已淘汰':r.trip?'绊倒':'第 '+r.position+' 格'}}</span></section><section v-if="game.phase==='ENGINE_PAUSED'" class="panel pause"><h2>规则暂停，现场已保存</h2><p>{{game.pauseReason}}</p><p>当前规则无法继续裁定，系统不会自动发放剩余名次或改变分数。可由管理员查看诊断，或由房主终止本局。</p></section><DecisionControls v-else :suspended="!!inspectedMember||showRules||showReplay||showTimeline||showMaps||route.path!=='/'" :game="game" :animating="animating" :cell="selectedCell" @map="selectingMap=$event" @clear="selectedCell=null" @roll="board?.beginRoll()"/></template>
      <section v-else-if="game.phase.endsWith('RESULT')&&resultReady&&!animating" class="results panel"><span class="result-medal">{{game.phase==='MATCH_RESULT'?'🏆':'🏁'}}</span><span class="eyebrow">{{game.phase==='MATCH_RESULT'?'WHAT A RACE!':'ROUND COMPLETE'}}</span><h1>{{game.phase==='MATCH_RESULT'?'胡闹落幕，快乐不散场。':'第 '+game.race+' 轮，精彩收官。'}}</h1><p v-if="game.phase==='MATCH_RESULT'">{{game.winners.map(memberName).join('、')}} 获得本局胜利！</p><p class="ranking-rule">同分时依次比较冠亚军总次数、冠军次数、亚军次数；全部相同则并列。</p><div class="scoreboard"><article v-for="entry in standings" :key="entry.player"><b>{{entry.rank}}</b><strong>{{memberName(entry.player)}}<small class="podium-counts">冠军 {{entry.champions}} 次 · 亚军 {{entry.runnersUp}} 次</small></strong><span>{{entry.score}}<small>积分</small></span></article></div><p>{{game.awards.filter((a:any)=>a.race===game.race).map((a:any)=>`${a.rank===1?'冠军':'亚军'}：${roleName(a.template||game.racers.find((r:any)=>r.id===a.racer)?.template||'角色')}（${memberName(a.player)}） +${a.points}`).join('　')}}</p><button v-if="game.phase==='RACE_RESULT'" class="primary" :disabled="s.busy||animating" @click="s.act('NEXT_RACE')">{{game.race===4?'查看最终成绩':'进入下一轮'}} →</button><button v-else-if="owner" class="primary" :disabled="s.busy" @click="roomCommand('ROOM_LOBBY')">回大厅，再来一局 ↗</button><p v-else class="muted">等待房主返回大厅</p></section>
    </template>
  </main>
  <div v-if="!adminPage&&draftNotice" class="modal-backdrop draft-notice" @click.self="draftNotice=false"><section class="modal" role="dialog" aria-modal="true" aria-label="轮到你选角色"><h2>轮到你选角色啦！</h2><p>挑选一位选手加入你的阵容，已选角色会显示所属玩家。</p><button class="primary" @click="draftNotice=false">开始挑选</button></section></div>
  <RoleDetails v-if="detailRole" :role="detailRole" :removable="game?.phase==='SELECT_RACERS'&&!game.mySelection.length&&!s.busy&&selected.includes(inspectedRole)" @close="inspectedRole=''" @remove="selected=selected.filter(id=>id!==inspectedRole);inspectedRole=''"/>
  <PlayerRoster v-if="inspectedMember&&s.room" :member="inspectedMember" :game="game" @close="inspectedMember=null"/>
  <ReplayPanel v-if="showReplay" :game-id="game?.id" @close="showReplay=false"/>
  <MapGallery v-if="showMaps" @close="showMaps=false"/>
  <ProfilePanel v-if="!s.restoring&&s.user&&route.path==='/profile'" @close="router.push('/')"/>
  <div v-if="showRules" class="modal-backdrop" @click.self="showRules=false"><section class="modal wide"><button class="close" @click="showRules=false" aria-label="关闭">×</button><span class="eyebrow">MEET THE ATHLETES</span><h2>36 位选手，没有一个省心。</h2><p>四轮累计积分最高者获胜，并列共享胜利。绊倒消耗一次行动恢复，能力仍然有效。只有最终保留的骰面触发能力。</p><input v-model="ruleSearch" placeholder="搜索角色或能力" aria-label="搜索角色"/><div class="role-grid reference"><RoleCard v-for="r in filteredRoles" :key="r.id" :id="r.id"/></div></section></div>
  <div v-if="showTimeline" class="modal-backdrop" @click.self="showTimeline=false"><section class="modal"><button class="close" @click="showTimeline=false" aria-label="关闭">×</button><span class="eyebrow">THE RACE JOURNAL</span><h2>每一步，都有迹可循。</h2><button class="text-button" @click="replayHistory">加载历史比赛</button><select v-if="history.length" :value="historyGameId" @change="loadHistory(($event.target as HTMLSelectElement).value)"><option value="" disabled selected>选择历史比赛</option><option v-for="g in history" :value="g.id" :key="g.id">{{g.updated_at}} · {{g.lifecycle==='ABORTED'?'已终止':g.lifecycle==='COMPLETED'?'已完成':g.phase}}</option></select><DebugDownload :game-id="historyGameId||s.game?.id||''"/><ol class="timeline"><li v-for="e in [...(historyEvents.length?historyEvents:s.timeline)].reverse()" :key="e.seq"><span>#{{e.seq}} · 第{{e.race}}轮</span><strong>{{readable(e.text,game)}}</strong><small>{{e.type}}</small></li></ol><p v-if="!s.timeline.length&&!historyEvents.length" class="muted">比赛开始后将在这里记录行动。</p></section></div>
</div>
<footer v-if="SHOW_FILING" class="site-footer"><IcpFooter/></footer>
</div>
</template>

<style scoped>
.restore-session{display:grid;align-content:center;justify-items:center;min-height:65svh;text-align:center;padding:24px}.restore-session>span{font-size:48px;color:#318f9b}.restore-session p{color:#68777b}
</style>
