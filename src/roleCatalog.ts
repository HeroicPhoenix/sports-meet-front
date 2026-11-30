import {reactive} from 'vue'
export type RoleInfo={id:string,name:string,description:string,sourceRef:string,originalName?:string}
// Authoritative room snapshot, or latest database catalog when outside a room.
const roles=reactive<RoleInfo[]>([])
export function setRoleCatalog(value:RoleInfo[]){roles.splice(0,roles.length,...value)}
export default roles
