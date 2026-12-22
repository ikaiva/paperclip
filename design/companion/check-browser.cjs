// Optional local browser checks. Uses a temporary playwright-core install and Chrome.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const url = name => pathToFileURL(resolve(__dirname, '../..', name)).href;

async function verify(browser) {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const guest = page.locator('.hero-visual > .companion');
  const home = url('landing/index.html');
  const app = url('web/index.html');
  const popup = url('Naukri_Automation/naukri-extension/popup.html');
  await page.goto(home);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 480, 640, 767, 768, 860, 1024, 1025, 1366, 1920]) {
    await page.setViewportSize({width, height: 900});
    const ok = await guest.evaluate(el => {
      const rect = node => node.getBoundingClientRect();
      const mark = rect(el);
      const proof = rect(document.querySelector('.hero-visual figure'));
      const copy = rect(document.querySelector('.hero-copy'));
      return mark.left >= proof.left && mark.right < proof.right && mark.bottom <= proof.top + mark.height / 8 + 1 &&
        (mark.left >= copy.right || mark.top >= copy.bottom) && el.tabIndex === -1 &&
        getComputedStyle(el).pointerEvents === 'none' && !el.getAnimations({subtree:true}).length;
    });
    assert(ok, 'Hero spacing or motion at ' + width);
    const perches = await page.locator('.companion-perch').evaluateAll(nodes => nodes.filter(node => {
      const frame = node.parentElement.getBoundingClientRect();
      const box = node.getBoundingClientRect();
      return box.left >= frame.left && box.right <= frame.right && box.top < frame.top &&
        box.bottom <= frame.top + box.height * 0.4 && node.getAnimations({subtree:true}).length === 0;
    }).length);
    assert.equal(perches,8,'Static perches at ' + width);
  }
  assert.equal(await guest.ariaSnapshot(), '');
  await page.locator('.faq-trigger').first().focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.faq-trigger').first().getAttribute('aria-expanded'), 'true');
  console.log('Pass: responsive bounds, reduced motion, keyboard FAQ and accessibility tree');

  await page.emulateMedia({reducedMotion:'no-preference'});
  const greeting = page.locator('.companion.greeting');
  for (const event of ['scroll','visibilitychange','reduce']) {
    await page.goto('about:blank');
    await page.goto(home);
    await greeting.waitFor({state:'attached', timeout:5000});
    console.log('Checking cancellation:', event);
    if (event === 'scroll') {
      await page.evaluate(() => window.scrollTo({top:document.body.scrollHeight,behavior:'instant'}));
    } else if (event === 'reduce') {
      await page.emulateMedia({reducedMotion:'reduce'});
    } else {
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    }
    await greeting.waitFor({state:'detached',timeout:1200});
    await page.evaluate(() => window.scrollTo({top:0,behavior:'instant'}));
    await page.waitForTimeout(120);
    assert.equal(await guest.evaluate(el => el.getAnimations({subtree:true}).length),0);
  }
  await page.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(await greeting.count(),0);
  let requests = 0;
  page.on('request', request => { if (request.url().endsWith('/companion.svg')) requests++; });
  await page.goto('about:blank');
  await page.goto(home);
  await greeting.waitFor({state:'attached',timeout:5000});
  await greeting.waitFor({state:'detached',timeout:4000});
  await page.waitForTimeout(500);
  assert.equal(requests,1);
  assert.equal(await guest.evaluate(el => el.getAnimations({subtree:true}).length),0);
  console.log('Pass: cancellation on exit, synthetic visibility change, live reduced motion');

  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('about:blank');
  await page.goto(home);
  assert.equal(await greeting.count(),0);
  await page.goto(url('design/companion/preview.html'));
  const sizes = [16,24,32,48,192];
  const poses = ['idle','welcome','listening','pause','help','interruption','completion','mono','icon','blink','hidden'];
  for (const size of sizes) {
    await page.evaluate(async ({poses,size}) => {
      document.body.replaceChildren();
      for (const pose of poses) {
        const img = new Image(size,size);
        img.src = 'companion.svg#' + pose;
        document.body.append(img);
        await img.decode();
      }
    },{poses,size});
    const empty = await page.locator('img').last().screenshot();
    for (const img of (await page.locator('img').all()).slice(0,-1)) {
      assert(!empty.equals(await img.screenshot()), 'Blank SVG view at ' + size);
    }
  }
  console.log('Pass: mobile static, all named SVG views decode');

  for (const broken of [false,true]) {
    let blocked = 0;
    if (broken) await page.route('**/companion.svg', route => {blocked++; return route.abort();});
    await page.goto(home);
    await page.locator('.hero-actions a').first().click();
    assert(page.url().endsWith('#waitlist'));
    await page.goto(app + '#/sign-in');
    await page.locator('#signInEmail').focus();
    await page.keyboard.press('Enter');
    await page.locator('.role-switcher').waitFor({timeout:3000});
    assert.equal(await page.locator('.companion').count(),0);
    await page.goto(popup);
    await page.waitForFunction(() => !!window.__PC_POPUP_TEST__,null,{timeout:4000});
    for (const role of ['none','loaded']) {
      await page.evaluate(async r => {
        window.PCExtAPI.__test.setRoleScenario(r);
        await window.__PC_POPUP_TEST__.reloadState();
      },role);
      assert.equal(await page.locator('#roleEmpty').isVisible(),role === 'none');
      if (role === 'none') {
        assert(await page.locator('#manageRoleBtn').isEnabled());
        assert(await page.locator('#roleEmpty').evaluate(el =>
          getComputedStyle(el,'::before').backgroundImage.includes('companion.svg#icon')));
      }
    }
    if (broken) assert(blocked >= 3, 'Missing SVG not simulated on all surfaces: ' + blocked);
  }
  assert.deepEqual(errors,[]);
  console.log('Pass: landing CTA, web sign-in and popup mock transitions with and without SVG');
}

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try { await verify(browser); } finally { await browser.close(); }
})().catch(e => {console.error(e); process.exitCode = 1;});
