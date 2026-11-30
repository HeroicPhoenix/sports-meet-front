import {test,expect} from '@playwright/test'

const config={ICP_FOOTER_VISIBLE:true,ICP_TEXT:'测试备案号00000000',ICP_URL:'https://beian.miit.gov.cn/',PSB_FOOTER_VISIBLE:true,PSB_TEXT:'测试备案号00000000（测试）',PSB_URL:'https://beian.mps.gov.cn/#/query/webSearch'}

for(const width of [1440,768,390,320]){
 test(`dual registration fits ${width}px with a bundled badge`,async({page})=>{
  await page.setViewportSize({width,height:900})
  await page.route('**/config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.__APP_CONFIG__='+JSON.stringify(config)}))
  await page.goto('/')
  const footer=page.locator('.site-footer'),link=footer.locator('.psb-link'),badge=link.locator('img')
  await expect(footer.locator('.icp-link')).toHaveText(config.ICP_TEXT)
  await expect(link).toHaveText(config.PSB_TEXT)
  await expect(link).toHaveAttribute('href',config.PSB_URL)
  await expect(link).toHaveAttribute('rel','noopener noreferrer')
  await expect(badge).toHaveJSProperty('naturalWidth',14)
  expect(await badge.getAttribute('src')).toMatch(/^\/(src|assets)\//)
  await footer.scrollIntoViewIfNeeded()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
  await page.screenshot({path:`.local/dual-footer-${width}.png`,fullPage:true})
 })
}

test('PSB visibility is independent, empty values hide the badge, and unsafe links fall back',async({page})=>{
 let current={...config}
 await page.route('**/config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.__APP_CONFIG__='+JSON.stringify(current)}))
 await page.goto('/')
 current={...current,ICP_FOOTER_VISIBLE:false};await page.reload()
 await expect(page.locator('.icp-link')).toHaveCount(0);await expect(page.locator('.psb-link')).toBeVisible()
 current={...current,PSB_FOOTER_VISIBLE:false};await page.reload();await expect(page.locator('.site-footer')).toHaveCount(0)
 current={...current,ICP_FOOTER_VISIBLE:true,PSB_FOOTER_VISIBLE:true,PSB_TEXT:'  '};await page.reload()
 await expect(page.locator('.icp-link')).toBeVisible();await expect(page.locator('.psb-link')).toHaveCount(0);await expect(page.locator('.icp-footer img')).toHaveCount(0)
 current={...current,PSB_TEXT:'<img src=x onerror="window.injected=true">测试备案',PSB_URL:'javascript:alert(1)'};await page.reload()
 await expect(page.locator('.psb-link')).toHaveText(current.PSB_TEXT);await expect(page.locator('.psb-link')).toHaveAttribute('href',config.PSB_URL)
 await expect(page.locator('.icp-footer img')).toHaveCount(1);expect(await page.evaluate(()=>(window as any).injected)).toBeUndefined()
})

test('both the badge and text open the configured query page',async({page,context})=>{
 await page.route('**/config.js',route=>route.fulfill({contentType:'application/javascript',body:'window.__APP_CONFIG__='+JSON.stringify(config)}))
 await context.route('https://beian.mps.gov.cn/**',route=>route.fulfill({contentType:'text/html',body:'<title>查询页测试</title>'}))
 await page.goto('/')
 for(const selector of ['img','span']){
  const opened=page.waitForEvent('popup');await page.locator('.psb-link').locator(selector).click()
  const popup=await opened;await popup.waitForLoadState();expect(popup.url()).toBe(config.PSB_URL)
  expect(await popup.evaluate(()=>window.opener)).toBeNull();await popup.close()
 }
})
