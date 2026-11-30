import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {runInNewContext} from 'node:vm'
test('container runtime script preserves Unicode and special characters without executing them',()=>{
 const dir=mkdtempSync(join(tmpdir(),'sports-config-'))
 try{
  const text='测试备案号00000000 " \\ \n\r\t 🏁 </script>\';window.injected=true;//'
  const path=join(dir,'config.js');execFileSync('sh',['docker/40-runtime-config.sh',path],{env:{...process.env,ICP_FOOTER_VISIBLE:'false',ICP_TEXT:text,ICP_URL:'https://beian.miit.gov.cn/?a="b"',PSB_FOOTER_VISIBLE:'true',PSB_TEXT:text,PSB_URL:'https://beian.mps.gov.cn/#/query/webSearch'}})
  const window={};runInNewContext(readFileSync(path,'utf8'),{window,TextDecoder,Uint8Array,atob})
  assert.equal(window.__APP_CONFIG__.ICP_TEXT,text);assert.equal(window.__APP_CONFIG__.ICP_FOOTER_VISIBLE,'false');assert.equal(window.__APP_CONFIG__.ICP_URL,'https://beian.miit.gov.cn/?a="b"');assert.equal(window.injected,undefined)
  assert.equal(window.__APP_CONFIG__.PSB_TEXT,text);assert.equal(window.__APP_CONFIG__.PSB_FOOTER_VISIBLE,'true');assert.equal(window.__APP_CONFIG__.PSB_URL,'https://beian.mps.gov.cn/#/query/webSearch')
 }finally{rmSync(dir,{recursive:true,force:true})}
})
