<script setup lang="ts">
import {onMounted,onBeforeUnmount,ref} from 'vue'
import type {RoleInfo} from '../roleCatalog'
import RoleAvatar from './RoleAvatar.vue'
defineProps<{role:RoleInfo,removable?:boolean}>()
const emit=defineEmits<{close:[],remove:[]}>(),panel=ref<HTMLElement>(),previous=document.activeElement as HTMLElement|null
function key(event:KeyboardEvent){
 if(event.key==='Escape'){event.preventDefault();emit('close')}
 if(event.key==='Tab'){
  const buttons=panel.value?.querySelectorAll<HTMLElement>('button:not(:disabled)');if(!buttons?.length)return
  const first=buttons[0]!,last=buttons[buttons.length-1]!
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus({preventScroll:true})}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus({preventScroll:true})}
 }
}
onMounted(()=>panel.value?.querySelector<HTMLElement>('button')?.focus({preventScroll:true}))
onBeforeUnmount(()=>previous?.isConnected&&previous.focus({preventScroll:true}))
</script>
<template><Teleport to="body"><div class="modal-backdrop role-details-backdrop" @click.self="emit('close')" @keydown="key"><section ref="panel" class="modal role-details" role="dialog" aria-modal="true" :aria-label="role.name+'的详细介绍'"><button class="close" aria-label="关闭角色详情" @click="emit('close')">×</button><header><RoleAvatar :id="role.id"/><h2>{{role.name}}</h2></header><div class="role-details-content" tabindex="0"><strong>角色技能</strong><p>{{role.description}}</p></div><div class="role-details-actions"><button v-if="removable" class="secondary" @click="emit('remove')">取消选择此角色</button><button class="primary" @click="emit('close')">关闭介绍</button></div></section></div></Teleport></template>
