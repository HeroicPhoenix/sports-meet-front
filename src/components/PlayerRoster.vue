<script setup lang="ts">
import {computed} from 'vue'
import RoleCard from './RoleCard.vue'
const props=defineProps<{member:any,game:any}>()
defineEmits<{close:[]}>()
const roster=computed(()=>props.game?.rosters?.find((r:any)=>r.player===props.member.memberId))
const sections=computed(()=>[{title:'正在上场',cards:roster.value?.active||props.game?.racers.filter((r:any)=>r.player===props.member.memberId).map((r:any)=>r.template)||[]},{title:'尚未上场',cards:roster.value?.remaining||[]},{title:'已经用完',cards:roster.value?.used||[]}])
</script>
<template><div class="modal-backdrop" @click.self="$emit('close')"><section class="modal wide roster-dialog" role="dialog" aria-modal="true" :aria-label="member.nickname+'的角色'" @keydown.esc="$emit('close')"><button class="close" autofocus @click="$emit('close')" aria-label="关闭角色信息">×</button><h2>{{member.nickname}}的角色</h2><p v-if="!game">比赛尚未开始，暂未选择角色。</p><template v-else><section v-for="section in sections" :key="section.title"><h3>{{section.title}} <small>{{section.cards.length}}</small></h3><div class="role-grid reference"><RoleCard v-for="id in section.cards" :key="id" :id="id"/></div><p v-if="!section.cards.length" class="muted">暂无角色</p></section><p class="muted">本轮阵容在所有玩家锁定后公开。</p></template></section></div></template>
