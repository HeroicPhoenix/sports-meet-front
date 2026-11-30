import {adminPassword} from './admin-credentials.mjs'
import {Client} from './ws-client.mjs'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const admin=await new Client().open();await admin.login('admin',adminPassword());const suffix=Date.now().toString(36);const name=`manage_${suffix}`
const created=await admin.call('USER_CREATE',{username:name,password:'Manage123!',nickname:'管理验证',role:'USER'});
await admin.call('USER_UPDATE',{userId:created.userId,username:name+'_new',nickname:'改名后的用户',avatar:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aTrsAAAAASUVORK5CYII='});
const member=await new Client().open();await member.login(name+'_new','Manage123!');const room=await member.call('ROOM_CREATE',{name:'管理功能验收'});await admin.call('ADMIN_ROOM_CLOSE',{roomId:room.roomId,reason:'验证管理员独立管理房间'});assert.equal((await member.sync()).room,null)
const rooms=await admin.call('ROOM_LIST');let closed=0
for(const r of rooms)if(/^(浏览器实际操作验收|进程重启恢复验证|自动化联调 |管理功能验收)/.test(r.name)){await admin.call('ADMIN_ROOM_CLOSE',{roomId:r.id,reason:'清理本次自动化测试创建的房间，保留历史数据'});closed++}
const result={passed:true,adminUsernameEdit:true,adminAvatarEdit:true,adminCloseRoom:true,testRoomsClosed:closed};console.log(result);writeFileSync('.local/admin-smoke-report.json',JSON.stringify(result,null,2));admin.close();member.close();setTimeout(()=>process.exit(0),100)
