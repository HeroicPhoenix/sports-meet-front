<script setup lang="ts">
import {ref} from 'vue'
import {useSession} from '../stores/session'
const props=defineProps<{gameId:string}>(),s=useSession(),busy=ref(false),progress=ref(0)
async function download(){
 if(s.user?.role!=='ADMIN'||busy.value||!props.gameId)return
 busy.value=true;progress.value=0;let exportId=''
 try{
  const info=await s.query('GAME_DEBUG_EXPORT_START',{gameId:props.gameId});exportId=info.exportId
  const bytes=new Uint8Array(info.bytes);let offset=0
  for(let index=0;index<info.chunks;index++){
   const chunk=await s.query('GAME_DEBUG_EXPORT_CHUNK',{exportId,index});if(chunk.index!==index)throw new Error('记录分块顺序异常，请重新下载')
   const raw=atob(chunk.data);for(let i=0;i<raw.length;i++)bytes[offset++]=raw.charCodeAt(i)
   progress.value=Math.round((index+1)/info.chunks*100)
  }
  if(offset!==info.bytes)throw new Error('记录下载不完整，请重新下载')
  // Optional integrity verification in secure browser contexts; HTTP remains supported.
  if(globalThis.crypto?.subtle){const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');if(hash!==info.sha256)throw new Error('记录校验失败，请重新下载')}
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/gzip'})),a=document.createElement('a');a.href=url;a.download=info.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
 }catch(e:any){s.error=e.message||'下载失败，请重试'}finally{if(exportId)await s.query('GAME_DEBUG_EXPORT_CLOSE',{exportId}).catch(()=>{});busy.value=false}
}
</script>
<template><div v-if="s.user?.role==='ADMIN'" class="debug-download"><button class="secondary" :disabled="!gameId||busy" @click="download">{{busy?`正在下载 ${progress}%`:'下载调试记录'}}</button><small>压缩 JSON，包含整局内部状态。仅管理员可下载，请仅提供给维护者。</small></div></template>
<style scoped>.debug-download{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:14px 0}.debug-download small{font-size:11px;line-height:1.7;color:#75806a;flex:1;min-width:180px}</style>
