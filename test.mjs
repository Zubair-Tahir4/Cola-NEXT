// Test the actual exported HTML and emitted chunks without running an HTTP server.
import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
if (!existsSync('out/index.html')) throw Error('Run npm run build first')
const captures = process.env.CAPTURES
if (captures) mkdirSync(captures, {recursive:true})
const opts = { executablePath:process.env.CHROME_BIN ?? (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--use-gl=angle', '--use-angle=swiftshader','--enable-unsafe-swiftshader'] }
const browser = await chromium.launch(opts)
const failures = []
async function test(name,width,height,webgl,reduced=false) {
  const page = await browser.newPage({viewport:{width,height}, reducedMotion:reduced?'reduce':'no-preference',
    isMobile:width<600, hasTouch:width<600})
  page.on('pageerror',e=>{console.error(e);failures.push(e.message)})
  page.on('console',m=>{ if(m.type()==='error'){ console.error(m.text());failures.push(m.text()) } })
  await page.route('**/*',async route=>{
    const url = new URL(route.request().url())
    const target = resolve('out', url.pathname.slice(1) || 'index.html')
    if (url.hostname !== 'export.test' || !target.startsWith(resolve('out') + '/') || !existsSync(target)) {
      failures.push('Asset missing '+url.pathname)
      return route.abort()
    }
    await route.fulfill({path:target})
  })
  await page.addInitScript(enabled => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(k,...rest) {
      if (k.startsWith('webgl')) {
        if (!enabled) return null
        // Exercise the real renderer in CI, even when only software GL is available.
        if (rest[0]) rest[0].failIfMajorPerformanceCaveat = false
      }
      return get.call(this,k,...rest)
    }
  },webgl)
  await page.goto('https://export.test/')
  await page.waitForSelector(webgl ? '.product[data-mode=live]' : '.product[data-mode=frames]')
  await page.evaluate(()=>document.fonts.ready)
  const snap = async label => {
    if (captures) await page.screenshot({path:captures+'/'+name+'-'+label+'.png'})
  }
  await snap(0)
  console.log(name, await page.locator('.product').getAttribute('data-mode'), await page.title())
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth), width)
  const sound = page.locator('.sound')
  await sound.click()
  await page.waitForSelector('.sound[aria-pressed=true]')
  await sound.click()
  await page.waitForSelector('.sound[aria-pressed=false]')
  await page.locator('.about').click()
  await page.waitForSelector('dialog[open]')
  assert.match(await page.locator('dialog').innerText(),/Zubair Tahir/)
  await page.keyboard.press('Escape')
  await page.locator('.menu').click()
  await page.waitForSelector('dialog[open]')
  assert.equal(await page.locator('.chapter-list button').count(),8)
  await page.locator('.chapter-list button').first().click()
  await page.waitForSelector('dialog',{state:'detached'})
  await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
  if (name==='desktop') {
    await page.mouse.wheel(0,120)
    await page.waitForFunction(()=>Math.abs(scrollY-innerHeight)<2,undefined,{timeout:7000})
    await page.waitForSelector('.palm:visible')
    await page.waitForFunction(()=>document.querySelector('.poster')?.getAttribute('src')==='/frames/60.webp')
    assert.ok((await page.locator('.palm').evaluate(el => +getComputedStyle(el).opacity)) > .99)
    console.log('First wheel completed the 360° catch.')
    await page.mouse.wheel(0,-120)
    await page.waitForFunction(()=>scrollY===0,undefined,{timeout:7000})
    console.log('Reverse wheel returned to start.')
  }
  for (const p of [1,2,3,4,5,6,7,3,0]) {
    await page.evaluate(v=>window.scrollTo(0,v*(document.body.scrollHeight-window.innerHeight)/7),p)
    await page.waitForFunction(i=>document.querySelector('.counter')?.innerText==='0'+(i+1),p,{timeout:15000}).catch(async e=>{console.log(await page.evaluate(()=>[scrollY,document.body.scrollHeight,window.innerHeight,document.querySelector(".counter").innerText,document.querySelector(".meter-fill").style.transform]));throw e})
    await page.waitForFunction(i=> Math.abs(+document.querySelector('.meter-fill').style.transform.slice(7,-1) - (i+1)/8)<.0001,p)
    await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ok)))))
    await snap(p)
    console.log('Passed',name,p)
  }
  await page.close()
}
try {
  await test('phone',390,844,false)
  await test('desktop',1440,900,false)
  await test('webgl',1024,640,true)
  await test('tablet',820,1180,false,true)
  assert.deepEqual(failures,[])
} finally { await browser.close() }
