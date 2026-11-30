import {chromium} from '@playwright/test'
const browser=await chromium.launch({channel:'chrome',headless:true})
for(const viewport of [{width:1440,height:1000},{width:360,height:800}]){
 const page=await browser.newPage({viewport});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://localhost:5173');await page.getByText('欢迎回到赛场').waitFor();await page.screenshot({path:`.local/login-${viewport.width}.png`,fullPage:true});console.log({viewport,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),errors});await page.close()
}
await browser.close()
