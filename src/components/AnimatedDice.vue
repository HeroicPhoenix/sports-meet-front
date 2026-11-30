<script setup lang="ts">
defineProps<{value?:number,rolling?:boolean}>()
const pips:Record<number,number[]>={1:[5],2:[1,9],3:[1,5,9],4:[1,3,7,9],5:[1,3,5,7,9],6:[1,3,4,6,7,9]}
</script>
<template><div class="dice-stage" :class="{rolling}" role="img" :aria-label="rolling?'骰子翻滚中':`骰子：${value||'等待投掷'}`"><div class="dice-cube"><div class="dice-face" v-for="face in 6" :key="face" :class="`face-${face}`"><i v-for="n in 9" :key="n" :class="{pip:(pips[face===1?(value||1):face]||[5]).includes(n)}"/></div></div><span class="dice-shadow"/></div></template>
