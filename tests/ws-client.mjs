import {mkdirSync} from 'node:fs'
mkdirSync('.local',{recursive:true})
import WebSocket from 'ws'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const endpoint=process.env.WS_URL||'ws://127.0.0.1:8080/ws/game'
export class Client{
 constructor(){this.pending=new Map();this.view=null;this.pushes=0}
 async open(){this.ws=new WebSocket(endpoint,{origin:'http://localhost:5173'});this.ws.on('message',data=>{const m=JSON.parse(data);if(m.type==='SYNC'){this.view=m.data;this.pushes++}if(m.type==='RESPONSE'){const p=this.pending.get(m.requestId);if(p){this.pending.delete(m.requestId);clearTimeout(p.timer);m.ok?p.resolve(m.data):p.reject(Object.assign(new Error(m.error.message),{code:m.error.code}))}}});await new Promise((res,rej)=>{this.ws.once('open',res);this.ws.once('error',rej)});return this}
 call(type,params={},expectedVersion,commandId=randomUUID()){return new Promise((resolve,reject)=>{const requestId=randomUUID();const timer=setTimeout(()=>reject(new Error(`timeout ${type}`)),20000);this.pending.set(requestId,{resolve,reject,timer});this.ws.send(JSON.stringify({requestId,commandId,type,params,expectedVersion}))})}
 async login(username,password){const d=await this.call('LOGIN',{username,password});this.token=d.token;this.user=d.user;return d}
 async sync(){this.view=await this.call('SYNC');return this.view}
 async game(command,args={}){const v=await this.sync();return this.call('GAME',{command,args},v.game.version)}
 close(){this.ws.close()}
}
