<script setup lang="ts">
import {ref} from 'vue'
import {useSession} from '../stores/session'
import {avatarFromFile} from '../avatar'
const s=useSession(),nickname=ref(s.user.nickname),avatar=ref(s.user.avatar||''),oldPassword=ref(''),newPassword=ref(''),message=ref('')
const emit=defineEmits(['close'])
async function upload(event:Event){const file=(event.target as HTMLInputElement).files?.[0];if(file)avatar.value=await avatarFromFile(file)}
async function save(){await s.command('USER_UPDATE',{nickname:nickname.value,avatar:avatar.value});message.value='资料已保存'}
async function password(){await s.command('USER_UPDATE',{oldPassword:oldPassword.value,newPassword:newPassword.value});message.value='密码已修改，请重新登录';await s.logout().catch(()=>{})}
</script>
<template><div class="modal-backdrop" @click.self="emit('close')"><section class="modal"><button class="close" @click="emit('close')" aria-label="关闭">×</button><span class="eyebrow">YOUR RUNNER PROFILE</span><h2>我的运动员档案</h2><div class="profile-avatar"><img v-if="avatar" :src="avatar" alt="我的头像"/><span v-else>{{nickname.slice(0,1)}}</span></div><label class="file-button">更换头像<input type="file" accept="image/*" @change="upload"/></label><label>昵称<input v-model="nickname" maxlength="48"/></label><button class="primary" :disabled="s.busy" @click="save">保存资料</button><hr/><h3>修改密码</h3><form @submit.prevent="password"><label>原密码<input type="password" v-model="oldPassword" autocomplete="current-password" required/></label><label>新密码<input type="password" v-model="newPassword" minlength="8" maxlength="72" autocomplete="new-password" required/></label><button class="secondary" :disabled="s.busy">更新密码</button></form><p class="success">{{message}}</p></section></div></template>
