<script setup lang="ts">
import {onBeforeUnmount,ref} from 'vue'
const frame=ref(0),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const timer=reduced?undefined:setInterval(()=>{if(frame.value<50)frame.value++;else clearInterval(timer)},40)
onBeforeUnmount(()=>clearInterval(timer))
</script>
<template><img v-if="!reduced&&frame<50" class="finish-fireworks" :src="`/game-assets/fireworks/fireworks_${frame}.png`" alt="" aria-hidden="true"/></template>
