<script setup lang="ts">
import {ref} from 'vue'
import {musicEnabled,effectsEnabled,audioReady,unlockAudio} from '../gameAudio'
const open=ref(false)
</script>
<template><button class="audio-settings-button" aria-label="声音设置" @click="open=true;unlockAudio()">♫</button><Teleport to="body"><div v-if="open" class="modal-backdrop" @click.self="open=false"><section class="modal audio-settings" role="dialog" aria-modal="true" aria-label="声音设置"><button class="close" aria-label="关闭声音设置" @click="open=false">×</button><h2>赛场声音</h2><label><span>背景音乐<small>进入房间后播放，切到后台自动暂停</small></span><input v-model="musicEnabled" type="checkbox" role="switch" aria-label="背景音乐"/></label><label><span>游戏音效<small>掷骰、脚步、技能、提示与欢呼</small></span><input v-model="effectsEnabled" type="checkbox" role="switch" aria-label="游戏音效"/></label><p v-if="!audioReady">点击页面后启用声音；浏览器静音时请检查设备音量。</p><p v-else>设置自动保存在本机。</p></section></div></Teleport></template>
