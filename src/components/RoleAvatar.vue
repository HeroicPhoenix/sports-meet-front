<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import roles from '../roleCatalog'
import assets from '../gameAssets.json'
const artwork=assets as Record<string,{image:string}>
const failed=ref(false)
const props=defineProps<{id:string,name?:string,seat?:number}>()
watch(()=>props.id,()=>failed.value=false)
const icons=['⚗️','🎈','📣','🧙','🐎','🐱','🍌','🎉','🎲','⚔️','🧠','🤡','🥚','🫠','👶','🩴','🐇','🌀','🐛','🦵','🕶️','🐕','🥺','👄','🐸','🎩','🪩','🚀','🪨','🐟','💘','⚓','💡','🐶','🗿','👯']
const iconIds=["ALCHEMIST", "BLIMP", "COACH", "BABA_YAGA", "CENTAUR", "COPYCAT", "BANANA", "CHEERLEADER", "DICEMONGER", "DUELIST", "GENIUS", "HECKLER", "EGG", "GUNK", "HUGE_BABY", "FLIP_FLOP", "HARE", "HYPNOTIST", "INCHWORM", "LEGS", "MASTERMIND", "LACKEY", "LOVEABLE_LOSER", "MOUTH", "LEAPTOAD", "MAGICIAN", "PARTY_ANIMAL", "ROCKET_SCIENTIST", "SISYPHUS", "SUCKERFISH", "ROMANTIC", "SKIPPER", "THIRD_WHEEL", "SCOOCHER", "STICKLER", "TWIN"]
const index=computed(()=>Math.max(0,iconIds.indexOf(props.id)))
const label=computed(()=>props.name||roles.find(r=>r.id===props.id)?.name||"角色")
</script>
<template><span class="role-portrait" :style="{'--portrait-hue':`${index*47%360}`}" role="img" :aria-label="label"><img v-if="seat&&seat>=1&&seat<=10" class="selection-seat" :style="seat&&seat>6?{filter:`hue-rotate(${(seat-6)*67}deg)`}:undefined" :src="`/game-assets/ui/seat_${(seat-1)%6+1}.png`" alt=""/><img v-if="artwork[id]&&!failed" class="role-artwork" :src="artwork[id]!.image" alt="" draggable="false" @error="failed=true"/><svg v-else viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="30" r="27" fill="hsl(var(--portrait-hue) 75% 88%)"/><path d="M12 49 Q32 38 52 49 L47 58 H17Z" fill="hsl(var(--portrait-hue) 45% 40%)"/><circle cx="13" cy="13" r="3" fill="white"/><path d="M51 9v8m-4-4h8" stroke="white" stroke-width="2"/></svg><span v-if="!artwork[id]||failed" aria-hidden="true">{{icons[index]}}</span></span></template>
