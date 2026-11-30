import {setRoleCatalog} from '../roleCatalog'
import {newId} from '../id'
import {defineStore} from 'pinia'
import {ref} from 'vue'
type Request={type:string,params:Record<string,unknown>,commandId?:string,expectedVersion?:number}
export const useSession=defineStore('session',()=>{
  const savedKey='sports-saved-session',savedFields=['sports-token','sports-refresh','sports-token-expiry','sports-token-window','sports-remember-until']
  if(!sessionStorage.getItem('sports-token')){
    try{
      const saved=JSON.parse(localStorage.getItem(savedKey)||'null')
      if(saved&&Number(saved['sports-remember-until'])>Date.now()){
        for(const key of savedFields)if(saved[key])sessionStorage.setItem(key,saved[key])
      }else localStorage.removeItem(savedKey)
    }catch{localStorage.removeItem(savedKey)}
  }
  const status=ref('disconnected'),user=ref<any>(null),room=ref<any>(null),game=ref<any>(null),lastRoom=ref<any>(null)
  const roomRevision=ref(0),restoring=ref(!!sessionStorage.getItem('sports-token'))
  let authenticated=false,credentialEpoch=0
  let refreshTask:Promise<void>|undefined
  const speech=ref<any>({version:0,roles:{}})
  const error=ref(''),busy=ref(false),timeline=ref<any[]>([]),notice=ref('')
  let socket:WebSocket|undefined,retry=0,connecting=false,stopped=false
  const pending=new Map<string,{resolve:(v:any)=>void,reject:(e:any)=>void,timer:ReturnType<typeof setTimeout>}>()
  let mutation:Request|undefined
  const token=()=>sessionStorage.getItem('sports-token')||''
  function saveTokens(data:any){
    if(data.rememberUntil!==undefined)sessionStorage.setItem('sports-remember-until',String(data.rememberUntil))
    sessionStorage.setItem('sports-token',data.token)
    if(data.refreshToken)sessionStorage.setItem('sports-refresh',data.refreshToken)
    if(data.expiresIn){sessionStorage.setItem('sports-token-expiry',String(Date.now()+data.expiresIn*1000));sessionStorage.setItem('sports-token-window',String(Math.min(60000,data.expiresIn*250)))}
    if(Number(sessionStorage.getItem('sports-remember-until'))>Date.now())localStorage.setItem(savedKey,JSON.stringify(Object.fromEntries(savedFields.map(key=>[key,sessionStorage.getItem(key)]))))
    else localStorage.removeItem(savedKey)
  }
  async function ensureToken(force=false):Promise<void>{
    const refresh=sessionStorage.getItem('sports-refresh')
    if(!refresh){if(force)throw Object.assign(new Error('登录已失效，请重新登录'),{code:'UNAUTHENTICATED'});return}
    if(!force&&Date.now()<Number(sessionStorage.getItem('sports-token-expiry'))-Number(sessionStorage.getItem('sports-token-window')))return
    if(refreshTask)return refreshTask
    const generation=credentialEpoch,transport=socket
    const task=(async()=>{
      try{
        const data=await raw({type:'REFRESH',params:{refreshToken:refresh}})
        if(generation!==credentialEpoch||socket!==transport||sessionStorage.getItem('sports-refresh')!==refresh)throw Object.assign(new Error('登录状态已变化'),{code:'SESSION_CHANGED'})
        saveTokens(data)
      }catch(e:any){if(generation===credentialEpoch&&socket===transport&&e.code==='UNAUTHENTICATED'){clearAuth();error.value=e.message}throw e}
    })()
    refreshTask=task
    try{await task}finally{if(refreshTask===task)refreshTask=undefined}
  }
  async function authorized(req:Request){const generation=credentialEpoch;await ensureToken();if(generation!==credentialEpoch)throw Object.assign(new Error('登录状态已变化'),{code:'SESSION_CHANGED'});return raw(req)}
  async function recoverSession(){
    const transport=socket,generation=credentialEpoch;restoring.value=true
    try{await ensureToken(true);if(socket!==transport||generation!==credentialEpoch)return;authenticated=true;await sync();restoring.value=false}
    catch(e:any){if(socket!==transport||generation!==credentialEpoch)return;if(e.code==='UNAUTHENTICATED'){clearAuth();error.value=e.message}else transport?.close()}
  }
  function apply(data:any){
    if(!data||!token())return
    if(data.presentation?.roles)setRoleCatalog(data.presentation.roles)
    if(data.speech)speech.value=data.speech
    user.value=data.user;lastRoom.value=data.lastRoom
    if(data.room&&room.value?.id===data.room.id&&data.room.version<room.value.version)return
    room.value=data.room
    const next=data.game
    if(!next){game.value=null;timeline.value=[];return}
    if(game.value?.id!==next.id){timeline.value=[];game.value=null}
    if(!game.value||next.version>=game.value.version){game.value=next;const seqs=new Set(timeline.value.map(x=>x.seq));for(const event of next.events||[])if(!seqs.has(event.seq))timeline.value.push(event);timeline.value=timeline.value.slice(-300)}
  }
  function raw(req:Request):Promise<any>{return new Promise((resolve,reject)=>{
    if(socket?.readyState!==WebSocket.OPEN)return reject(new Error('网络未连接，请等待重连'))
    const transport=socket
    const requestId=newId();const timer=setTimeout(()=>{pending.delete(requestId);reject(Object.assign(new Error('连接响应超时，正在重新连接'),{unknown:true}));transport?.close()},15000)
    pending.set(requestId,{resolve,reject,timer});socket.send(JSON.stringify({...req,requestId}))
  })}
  const remembered=()=>Number(sessionStorage.getItem('sports-remember-until'))>Date.now()
  const idleMs=30*60*1000
  let lastActivity=Number(sessionStorage.getItem('sports-activity'))||Date.now(),lastTouch=0
  async function expireIdle(){
    if(!token()||remembered()||(!Number(sessionStorage.getItem('sports-remember-until'))&&Date.now()-lastActivity<idleMs))return false
    if(socket?.readyState===WebSocket.OPEN)raw({type:'LOGOUT',params:{}}).catch(()=>{})
    clearAuth();error.value='连续 30 分钟未操作，请重新登录';return true
  }
  function activity(){
    if(!token()||!remembered()&&Date.now()-lastActivity>=idleMs){expireIdle();return}
    lastActivity=Date.now();sessionStorage.setItem('sports-activity',String(lastActivity))
    if(authenticated&&Date.now()-lastTouch>15000){lastTouch=Date.now();authorized({type:'ACTIVITY',params:{}}).catch((e:any)=>{if(e.code==='UNAUTHENTICATED'){clearAuth();error.value=e.message}})}
  }
  function clearAuth(forget=true){if(forget)localStorage.removeItem(savedKey);sessionStorage.removeItem('sports-remember-until');credentialEpoch++;refreshTask=undefined;sessionStorage.removeItem('sports-refresh');sessionStorage.removeItem('sports-token-expiry');sessionStorage.removeItem('sports-token-window');sessionStorage.removeItem('sports-activity');sessionStorage.removeItem('sports-token');sessionStorage.removeItem('sports-pending');authenticated=false;restoring.value=false;user.value=null;room.value=null;game.value=null;lastRoom.value=null;timeline.value=[];mutation=undefined;busy.value=false}
  function connect(){
    if(connecting||socket?.readyState===WebSocket.OPEN||stopped)return
    if(token()&&!remembered()&&Date.now()-lastActivity>=idleMs){expireIdle()}
    connecting=true;status.value=retry?'reconnecting':'connecting'
    socket=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/ws/game`)
    const transport=socket
    socket.onmessage=e=>{if(socket!==transport)return;const msg=JSON.parse(e.data);if(msg.type==='SYNC'){if(authenticated){apply(msg.data);roomRevision.value++}}else if(msg.type==='SESSION_EXPIRED'){void recoverSession()}else if(msg.type==='RESPONSE'){const p=pending.get(msg.requestId);if(p){clearTimeout(p.timer);pending.delete(msg.requestId);msg.ok?p.resolve(msg.data):p.reject(Object.assign(new Error(msg.error.message),{code:msg.error.code}))}}}
    socket.onopen=async()=>{
      connecting=false;status.value='connected'
      const savedToken=token(),generation=credentialEpoch
      if(!savedToken){retry=0;restoring.value=false;return}
      restoring.value=true
      try{
        await ensureToken();const data=await raw({type:'AUTH',params:{token:token()}})
        if(socket!==transport||generation!==credentialEpoch||transport.readyState!==WebSocket.OPEN)return
        authenticated=true;apply(data)
        const stored=sessionStorage.getItem('sports-pending')
        if(!mutation&&stored){try{mutation=JSON.parse(stored)}catch{sessionStorage.removeItem('sports-pending')}}
        if(mutation)await finishMutation(mutation).catch(e=>{if(e.unknown)throw e})
        await sync()
        if(socket===transport&&transport.readyState===WebSocket.OPEN){retry=0;restoring.value=false;error.value='';notice.value=''}
      }catch(e:any){
        if(socket!==transport||generation!==credentialEpoch)return
        error.value=e.message
        if(e.code==='UNAUTHENTICATED')clearAuth()
        else transport.close()
      }
    }
    socket.onclose=()=>{if(socket!==transport)return;authenticated=false;restoring.value=!!token();connecting=false;status.value='disconnected';for(const p of pending.values()){clearTimeout(p.timer);p.reject(Object.assign(new Error('连接中断，重连后会确认原命令'),{unknown:true}))}pending.clear();if(!stopped)setTimeout(connect,Math.min(8000,500*2**retry++))}
    socket.onerror=()=>transport.close()
  }

  async function query(type:string,params:Record<string,unknown>={}){try{return await (['LOGIN','REGISTER','LOGOUT','REGISTRATION_POLICY'].includes(type)?raw({type,params}):authorized({type,params}))}catch(e:any){error.value=e.message;throw e}}
  async function sync(){if(authenticated&&token()){const generation=credentialEpoch,transport=socket;const data=await authorized({type:'SYNC',params:{}});if(credentialEpoch===generation&&socket===transport){apply(data);roomRevision.value++}}}
  async function login(username:string,password:string,rememberMe=false){const generation=++credentialEpoch;refreshTask=undefined;const data=await query('LOGIN',{username,password,rememberMe});if(generation!==credentialEpoch)return;saveTokens(data);lastActivity=Date.now();lastTouch=0;sessionStorage.setItem('sports-activity',String(lastActivity));authenticated=true;restoring.value=true;user.value=data.user;try{await sync();restoring.value=false;error.value=''}catch(e){socket?.close();throw e}}
  async function logout(){const transport=socket,promise=raw({type:'LOGOUT',params:{}});clearAuth();const generation=credentialEpoch;try{await promise}finally{if(generation===credentialEpoch&&socket===transport)transport?.close()}}
  async function finishMutation(req:Request){
    busy.value=true;const generation=credentialEpoch
    try{const result=await authorized(req);if(generation!==credentialEpoch)return result;mutation=undefined;sessionStorage.removeItem('sports-pending');busy.value=false;await sync();return result}
    catch(e:any){if(generation!==credentialEpoch)throw e;error.value=e.message;if(!e.unknown){mutation=undefined;sessionStorage.removeItem('sports-pending');busy.value=false;if(e.code==='VERSION_CONFLICT'||e.code==='DECISION_ALREADY_RESOLVED')await sync();if(e.code==='UNAUTHENTICATED')clearAuth()}else {notice.value='命令结果待确认；会沿用原 commandId 重试';setTimeout(()=>{if(mutation&&authenticated&&!restoring.value&&socket?.readyState===WebSocket.OPEN)finishMutation(mutation).catch(()=>{})},2000)}throw e}
  }
  async function command(type:string,params:Record<string,unknown>={},expectedVersion?:number){
    if(restoring.value||!authenticated||status.value!=='connected')throw new Error('正在恢复房间，请稍候')
    if(busy.value)return
    error.value='';notice.value='';const req={type,params,expectedVersion,commandId:newId()};mutation=req
    if(type==='GAME'||type.startsWith('ROOM_'))sessionStorage.setItem('sports-pending',JSON.stringify(req))
    return finishMutation(req)
  }
  async function act(commandName:string,args:Record<string,unknown>={}){
    try{return await command('GAME',{command:commandName,args},game.value.version)}catch(e:any){
      if(commandName==='SELECT_RACERS'&&e.code==='VERSION_CONFLICT'&&game.value?.phase==='SELECT_RACERS'&&!game.value.mySelection.length)
        return command('GAME',{command:commandName,args},game.value.version)
      throw e
    }
  }
  setInterval(()=>{if(socket?.readyState===WebSocket.OPEN)(authenticated?authorized({type:'PING',params:{}}):raw({type:'PING',params:{}})).catch((e:any)=>{if(e.code==='UNAUTHENTICATED'){clearAuth();error.value=e.message}})},30000)
  setInterval(()=>{if(authenticated&&!restoring.value&&socket?.readyState===WebSocket.OPEN)ensureToken().catch((e:any)=>{if(e.code!=='SESSION_CHANGED')error.value=e.message})},5000)
  setInterval(expireIdle,1000)
  window.addEventListener('storage',event=>{if(event.key!==savedKey||!Number(sessionStorage.getItem('sports-remember-until')))return;try{const next=JSON.parse(event.newValue||'null');if(!next||next['sports-refresh']!==sessionStorage.getItem('sports-refresh')){clearAuth(false);socket?.close()}}catch{clearAuth(false);socket?.close()}})
  document.addEventListener('pointerdown',activity,{passive:true})
  document.addEventListener('keydown',activity)
  document.addEventListener('wheel',activity,{passive:true})
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){connect();sync().catch(()=>socket?.close())}})
  return {restoring,roomRevision,speech,status,user,room,game,lastRoom,error,busy,timeline,notice,connect,login,logout,query,command,act,sync}
})
