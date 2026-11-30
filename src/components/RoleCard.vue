<script setup lang="ts">
import roles from '../roleCatalog'
import RoleAvatar from './RoleAvatar.vue'
import {computed} from 'vue'
const props=defineProps<{id:string,seat?:number,inspectable?:boolean,owner?:string,selected?:boolean,disabled?:boolean,small?:boolean,index?:number}>()
const emit=defineEmits<{click:[event:MouseEvent],inspect:[]}>()
function activate(event:MouseEvent){if(props.inspectable&&props.selected)emit('inspect');else if(!props.disabled)emit('click',event)}
const role=computed(()=>roles.find(r=>r.id===props.id)||{name:'加载中',description:'',sourceRef:''})
</script>
<template><button type="button" class="role-card" :class="{selected,small}" :disabled="disabled&&!(inspectable&&selected)" @click="activate" :title="inspectable&&selected?'再次点击查看角色详情':undefined" :aria-label="role.name" :aria-pressed="selected"><span class="role-number">{{role.sourceRef.slice(-3)}}<b v-if="selected">✓ 已选 {{owner|| (index&&index>0?index:'')}}</b></span><RoleAvatar :id="id" :seat="seat"/><strong>{{role.name}}</strong><p v-if="!small">{{role.description}}</p></button></template>
