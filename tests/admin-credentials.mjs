// Real administrator credentials must come from the isolated test environment.
export function adminPassword(){
 const value=process.env.ADMIN_PASSWORD
 if(!value)throw new Error('请设置隔离测试环境的 ADMIN_PASSWORD，测试不提供默认管理员密码')
 return value
}
