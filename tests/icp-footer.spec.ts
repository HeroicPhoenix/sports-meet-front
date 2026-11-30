import {test,expect} from '@playwright/test'
test('runtime ICP text/link and visibility work on desktop and mobile',async({page})=>{
 let config:any={ICP_FOOTER_VISIBLE:'true',ICP_TEXT:'测试备案号00000000',ICP_URL:'https://beian.miit.gov.cn/'}
 await page.route('**/config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.__APP_CONFIG__='+JSON.stringify(config)}))
 await page.goto('/')
 const link=page.locator('.icp-footer a')
 await expect(link).toHaveText(config.ICP_TEXT);await expect(link).toHaveAttribute('href',config.ICP_URL);await expect(link).toHaveAttribute('rel','noopener noreferrer')
 await page.setViewportSize({width:360,height:800});await link.scrollIntoViewIfNeeded();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:'.local/icp-mobile.png',fullPage:true})
 config={...config,ICP_FOOTER_VISIBLE:'false'};await page.reload();await expect(link).toHaveCount(0)
 config={...config,ICP_FOOTER_VISIBLE:'true',ICP_TEXT:'  '};await page.reload();await expect(link).toHaveCount(0)
 config={...config,ICP_TEXT:'测试备案 " <script>文字</script>',ICP_URL:'javascript:alert(1)'};await page.reload();await expect(link).toHaveText(config.ICP_TEXT);await expect(link).toHaveAttribute('href','https://beian.miit.gov.cn/')
})
