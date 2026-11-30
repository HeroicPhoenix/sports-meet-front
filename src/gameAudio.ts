import {ref,watch} from 'vue'
export type Sound='action'|'clock'|'bomb'|'bubble'|'dice_result'|'float'|'hurray'|'dice'|'round'|'scroll'|'walk'
function saved(key:string){try{return localStorage.getItem(key)!=='false'}catch{return true}}
export const musicEnabled=ref(saved('sports-music')),effectsEnabled=ref(saved('sports-effects'))
export const audioReady=ref(false)
let context:AudioContext|undefined,roomActive=false,background:AudioBufferSourceNode|undefined,loading:Promise<void>|undefined
const buffers=new Map<string,AudioBuffer>(),playing=new Map<AudioBufferSourceNode,GainNode>(),loops=new Map<string,AudioBufferSourceNode>()
function stop(source:AudioBufferSourceNode){try{source.stop()}catch{};playing.get(source)?.disconnect();playing.delete(source);source.disconnect()}
export function stopEffects(){for(const source of [...playing.keys()])stop(source);loops.clear()}
function music(){
 const wanted=audioReady.value&&musicEnabled.value&&roomActive&&!document.hidden
 if(!wanted&&background){try{background.stop()}catch{};background.disconnect();background=undefined}
 if(wanted&&!background&&context&&buffers.has('background')){
  const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffers.get('background')!;source.loop=true;gain.gain.value=.16;source.connect(gain).connect(context.destination);source.onended=()=>gain.disconnect();source.start();background=source
 }
}
export function setMusicRoom(active:boolean){roomActive=active;if(!active)stopEffects();music()}
export async function unlockAudio(){
 try{
  context??=new AudioContext();await context.resume();audioReady.value=context.state==='running'
  loading??=Promise.all(['background','action','clock','bomb','bubble','dice_result','float','hurray','dice','round','scroll','walk'].map(async name=>{
   try{const response=await fetch(`/game-assets/audio/audio_${name}.mp3`);if(!response.ok)return;buffers.set(name,await context!.decodeAudioData(await response.arrayBuffer()))}catch{/* A missing effect must never interrupt gameplay. */}
  })).then(()=>{})
  await loading;music()
 }catch{audioReady.value=false}
}
export function sound(name:Sound,duration?:number){
 if(!audioReady.value||!effectsEnabled.value||document.hidden||!context||!buffers.has(name))return
 if(playing.size>=8)stop(playing.keys().next().value!)
 const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffers.get(name)!;source.connect(gain).connect(context.destination)
 const length=Math.min(duration??source.buffer.duration,source.buffer.duration),now=context.currentTime
 gain.gain.setValueAtTime(name==='walk'?.3:.55,now);gain.gain.setValueAtTime(name==='walk'?.3:.55,now+Math.max(0,length-.025));gain.gain.linearRampToValueAtTime(0,now+length)
 playing.set(source,gain);source.onended=()=>{playing.delete(source);source.disconnect();gain.disconnect()};source.start();source.stop(now+length)
}
export function startLoop(key:string,name:Sound){
 stopLoop(key)
 if(!audioReady.value||!effectsEnabled.value||document.hidden||!context||!buffers.has(name))return
 const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffers.get(name)!;source.loop=true;gain.gain.value=.45;source.connect(gain).connect(context.destination);playing.set(source,gain);loops.set(key,source);source.onended=()=>{playing.delete(source);source.disconnect();gain.disconnect()};source.start()
}
export function stopLoop(key:string){const source=loops.get(key);if(source){stop(source);loops.delete(key)}}
watch(musicEnabled,value=>{try{localStorage.setItem('sports-music',String(value))}catch{};music()},{flush:'sync'})
watch(effectsEnabled,value=>{try{localStorage.setItem('sports-effects',String(value))}catch{};if(!value)stopEffects()},{flush:'sync'})
document.addEventListener('pointerdown',()=>void unlockAudio(),{passive:true})
document.addEventListener('keydown',()=>void unlockAudio())
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopEffects();music();void context?.suspend()}else if(context)void unlockAudio()})
window.addEventListener('pagehide',()=>{stopEffects();setMusicRoom(false);void context?.suspend()})
