import {createApp} from 'vue'
import {createPinia} from 'pinia'
import {createRouter,createWebHashHistory} from 'vue-router'
import App from './App.vue'
import {useSession} from './stores/session'
import './style.css'
const router=createRouter({history:createWebHashHistory(),routes:[{path:'/:pathMatch(.*)*',component:{template:'<span />'}}]})
const app=createApp(App);app.use(createPinia()).use(router);app.config.errorHandler=(error)=>{useSession().error=error instanceof Error?error.message:'操作失败，请重试'};app.mount('#app')

import './effects.css'
import './assets.css'
import {sound} from './gameAudio'
document.addEventListener('click',event=>{const el=(event.target as Element)?.closest('button,a');if(el&&!el.closest('.audio-settings')&&!el.matches(':disabled,.audio-settings-button'))sound(el.classList.contains('role-card')?'scroll':'action')})
import './icp-footer.css'
document.addEventListener('click',event=>{
 const target=(event.target as Element)?.closest('button,a');if(!target||target.matches(':disabled')||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const rect=target.getBoundingClientRect(),effect=document.createElement('span');effect.className='click-bloom';effect.style.left=(event.detail?event.clientX:rect.x+rect.width/2)+'px';effect.style.top=(event.detail?event.clientY:rect.y+rect.height/2)+'px';document.body.append(effect);setTimeout(()=>effect.remove(),550)
})
