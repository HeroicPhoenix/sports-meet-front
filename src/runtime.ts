declare global {
 interface Window { __APP_CONFIG__?: {ICP_FOOTER_VISIBLE?:boolean|string,ICP_TEXT?:string,ICP_URL?:string,PSB_FOOTER_VISIBLE?:boolean|string,PSB_TEXT?:string,PSB_URL?:string} }
}
const config=window.__APP_CONFIG__||{}
const value=config.ICP_FOOTER_VISIBLE
export const ICP_FOOTER_VISIBLE=typeof value==='boolean'?value:typeof value==='string'?['true','1','yes','on'].includes(value.trim().toLowerCase()):true
export const ICP_TEXT=typeof config.ICP_TEXT==='string'?config.ICP_TEXT.trim():''
function filingUrl(value:unknown,fallback='https://beian.miit.gov.cn/'){try{const url=new URL(typeof value==='string'?value:'');if(['https:','http:'].includes(url.protocol))return url.href}catch{}return fallback}
export const ICP_URL=filingUrl(config.ICP_URL)
export const SHOW_ICP=ICP_FOOTER_VISIBLE&&!!ICP_TEXT
const psbValue=config.PSB_FOOTER_VISIBLE
export const PSB_FOOTER_VISIBLE=typeof psbValue==='boolean'?psbValue:typeof psbValue==='string'?['true','1','yes','on'].includes(psbValue.trim().toLowerCase()):true
export const PSB_TEXT=typeof config.PSB_TEXT==='string'?config.PSB_TEXT.trim():''
export const PSB_URL=filingUrl(config.PSB_URL,'https://beian.mps.gov.cn/#/query/webSearch')
export const SHOW_PSB=PSB_FOOTER_VISIBLE&&!!PSB_TEXT
export const SHOW_FILING=SHOW_ICP||SHOW_PSB
