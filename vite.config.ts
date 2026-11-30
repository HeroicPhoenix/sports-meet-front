import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
export default defineConfig({plugins:[vue()],server:{port:5173,strictPort:true,proxy:{'/ws':{target:'ws://127.0.0.1:8080',ws:true}}},preview:{port:4173,proxy:{'/ws':{target:'ws://127.0.0.1:8080',ws:true}}}})
