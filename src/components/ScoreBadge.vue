<script setup lang="ts">
import {ref,watch,onBeforeUnmount} from 'vue'
const props=defineProps<{value:number}>()
const delta=ref(0),pulse=ref(0)
let timer:ReturnType<typeof setTimeout>
watch(()=>props.value,(next,old)=>{if(next===old)return;delta.value=next-old;pulse.value++;clearTimeout(timer);timer=setTimeout(()=>delta.value=0,1800)})
onBeforeUnmount(()=>clearTimeout(timer))
</script>
<template><b class="player-score" :class="{'score-changed':delta}" :key="pulse"><span class="score-star"><img src="/game-assets/ui/icon_score.png" alt=""/><span class="score-star-label">★</span></span> {{value}}<small>分</small><span v-if="delta" class="score-gain" :class="{loss:delta<0}" role="status">{{delta>0?'+':''}}{{delta}}</span></b></template>
