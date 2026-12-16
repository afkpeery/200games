// Optional live-browser regression. Requires Playwright and a local game server.
// node tests/last-take.play.cjs http://127.0.0.1:4311/
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { existsSync } = require('node:fs');
const url = process.argv[2] || 'http://127.0.0.1:4300/';
const errand = 'last-take.backlot.v1';
const saved = [{ distance: 1800, score: 2020 }];
const errors = [];

async function exercise(browser, mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 790 } : { width: 810, height: 560 },
    hasTouch: mobile,
    isMobile: mobile,
    deviceScaleFactor: 0.4,
    reducedMotion: mobile ? 'reduce' : 'no-preference',
  });
  page.setDefaultTimeout(96000);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('404')) errors.push(msg.text().slice(0, 240));
  });
  const text = (selector) => page.locator(selector).textContent();
  const click = (selector) => (mobile ? page.tap(selector) : page.click(selector));
  const key = (code) => page.keyboard.press(code);
  const wait = (fn) => page.waitForFunction(fn);
  const read = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  const progress = () => read(errand);
  await page.goto(url);
  await page.waitForSelector('canvas');
  await page.evaluate(
    ({ key, saved }) => {
      localStorage.setItem('last-take.records', JSON.stringify(saved));
      localStorage.setItem(key, '{"stage":-17}');
    },
    { key: errand, saved },
  );
  await page.reload();
  await wait(() => document.querySelector('#daily-info').textContent.length > 0);
  await click('#mute');
  await click('#backlot');
  await wait(() => !document.querySelector('#lot-use').hidden);
  assert.equal(await text('#lot-verb'), 'Talk to Nia');
  if (mobile) {
    await click('#lot-use');
    await click('#answers button:first-child');
    await click('#answers button:first-child');
    await click('#lot-sprint');
    assert.equal(await page.getAttribute('#lot-sprint', 'aria-pressed'), 'true');
    const pad = await page.locator('#stick').boundingBox();
    const dev = await page.context().newCDPSession(page);
    const touch = (type, points) => dev.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    const x = pad.x + pad.width / 2,
      y = pad.y + pad.height / 2;
    await touch('touchStart', [{ x, y }]);
    await touch('touchMove', [{ x, y: y - 38 }]);
    await wait(() => document.querySelector('#lot-range').textContent === 'Here');
    await touch('touchEnd', []);
    assert.match(await text('#lot-verb'), /Foley/);
    await click('#pause');
    await click('#finish');
    await click('#start');
    await touch('touchStart', [{ x: 192, y: 290 }]);
    await touch('touchMove', [{ x: 192, y: 390 }]);
    await touch('touchEnd', []);
    await wait(() => document.querySelector('#runner-state').textContent === 'Slide');
    await click('#pause');
    console.log('Mobile joystick, touchscreen conversation, runner swipe, pause OK');
    await page.close();
    return;
  }

  await key('e');
  await click('#answers button:nth-child(2)');
  assert.match(await text('#dialogue-line'), /pilot/);
  await click('#answers button');
  await click('#answers button');
  assert.equal((await progress()).stage, 1);
  for (const [i, who] of ['Foley', 'Camera B', 'Sol', 'Edie'].entries()) {
    await page.keyboard.down('Shift');
    await page.keyboard.down('w');
    await wait(() => document.querySelector('#lot-range').textContent === 'Here');
    await page.keyboard.up('w');
    await page.keyboard.up('Shift');
    assert.ok((await text('#lot-verb')).includes(who));
    await key('e');
    await page.waitForSelector('#conversation[open]');
    await click(i === 2 ? '#answers button:nth-child(2)' : '#answers button:first-child');
    await click('#answers button');
    assert.equal((await progress()).stage, i + 2);
    console.log('Scene', i + 2, who, 'OK');
    if (i === 1) {
      await key('Escape');
      await click('#finish');
      await page.reload();
      await wait(() => document.querySelector('#lot-credit').textContent.includes('Resume'));
      await click('#backlot');
      assert.match(await text('#lot-task'), /Sol/);
    }
  }
  assert.deepEqual(await progress(), { stage: 5, cut: 'signal' });
  assert.match(await text('#lot-task'), /Crew pass/);
  await key('Escape');
  await click('#finish');
  assert.deepEqual(await read('last-take.records'), saved);
  await click('#start');
  await page.keyboard.down('Shift');
  await wait(() => document.querySelector('#dist').textContent !== '0');
  await key('Escape');
  await page.keyboard.up('Shift');
  const frozen = await text('#dist');
  await page.waitForTimeout(300);
  assert.equal(await text('#dist'), frozen);
  await click('#resume');
  await key('p');
  await click('#finish');
  assert.match(await text('#board-label'), /Endless/);
  assert.deepEqual((await read('last-take.records'))[0], saved[0]);
  await click('#restart');
  await key('Escape');
  await click('#finish');
  await click('#menu');
  await click('#daily');
  await key('Escape');
  await click('#finish');
  assert.match(await text('#board-label'), /Daily/);
  assert.ok(
    await page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('last-take.records.daily.'))),
  );
  assert.equal((await read('last-take.records')).length, 3);
  assert.equal((await progress()).stage, 5);
  console.log('Seeded records, pause, resume, restart, daily separation and progress OK');
  await page.close();
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });
  try {
    if (process.argv[3] !== 'touch') await exercise(browser);
    if (process.argv[3] !== 'desktop') await exercise(browser, true);
    assert.deepEqual(errors, []);
  } finally {
    if (errors.length) console.error(errors);
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
