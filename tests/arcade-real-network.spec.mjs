/**
 * Two independent browser clients using real local GoTrue, PostgREST, Realtime,
 * PostgreSQL game migrations and the deployed arcade-verify function.
 * Environment and invocation are documented in reports/arcade-redesign/network.md.
 */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const setting = (name) => {
  const value = process.env['ARCADE_QA_' + name];
  assert.ok(value, 'Missing ARCADE_QA_' + name);
  return value;
};
const endpoint = new URL(setting('ENDPOINT')), base = endpoint.origin;
assert.ok(
  ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname) && endpoint.protocol === 'https:',
  'Use a local HTTPS gateway',
);
const accounts = ['HOST', 'GUEST'].map((role) => ({
  email: setting(role + '_EMAIL'),
  pass: setting(role + '_PASSWORD'),
}));
assert.notEqual(accounts[0].email, accounts[1].email, 'Use two independent QA accounts');
const key = setting('PUBLISHABLE_KEY');
assert.ok(
  !key.startsWith('sb_secret_') &&
    (key.startsWith('sb_publishable_') ||
      JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8')).role === 'anon'),
  'Use only the public client key',
);
const suite = process.argv[2] || 'all';
assert.ok(['all', 'legacy', 'ranked', 'practice', 'reconnect'].includes(suite), 'Unknown test suite');
async function setup(browser, index) {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: index % 2 ? { width: 1280, height: 800 } : { width: 390, height: 844 },
  });
  await context.route(
    '**/*',
    (route) => new URL(route.request().url()).origin === base ? route.continue() : route.abort(),
  );
  const page = await context.newPage();
  await page.goto(base + '/islam/arcade/bank.json');
  await page.evaluate(async ({ credentials, key }) => {
    const result = await fetch('/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { apikey: key, 'content-type': 'application/json' },
      body: JSON.stringify({ email: credentials.email, password: credentials.pass }),
    });
    if (!result.ok) throw Error('Local test login failed: HTTP ' + result.status);
    const body = await result.json();
    sessionStorage.setItem('qa-token', body.access_token);
    window.qaUid = body.user.id;
    window.qaKey = key;
  }, { credentials: accounts[index % 2], key });
  await rpc(page, 'record_login', {});
  return page;
}
const rpc = (p, fn, args) =>
  p.evaluate(async ({ fn, args }) => {
    const res = await fetch('/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: {
        apikey: window.qaKey,
        authorization: 'Bearer ' + sessionStorage.getItem('qa-token'),
        'content-type': 'application/json',
      },
      body: JSON.stringify(args),
    });
    const val = await res.json();
    if (!res.ok) throw Error(fn + ': ' + val.message);
    return val;
  }, { fn, args });
async function legacy(browser) {
  const [a, b] = await Promise.all([setup(browser, 0), setup(browser, 1)]);
  for (let game = -1; game < 13; game++) {
    const w = await (game < 0 ? rpc(a, 'duel_create', {}) : rpc(a, 'educational_duel_create', {
      p_game: game,
      p_unit: 'all',
      p_lesson: 'all',
      p_seconds: 120,
    }));
    const joined = await rpc(b, 'duel_join', { p_code: w.code }),
      get = (p) => rpc(p, 'duel_state', { p_room_id: w.id });
    const remaining = Date.parse(joined.started_at) - Date.parse(joined.server_now);
    if (remaining > 0) await new Promise(resolve => setTimeout(resolve, remaining + 50));
    const j = await get(b);
    let h = await get(a);
    assert.equal(h.status, 'active');
    assert.equal(j.question.id, h.question.id);
    assert.equal(j.deadline, h.deadline);
    if (game < 0) {
      for (let n = 0; n < 5; n++) {
        const [ha, gb] = await Promise.all([get(a), get(b)]);
        for (const [p, state] of [[a, ha], [b, gb]]) {
          await rpc(p, 'duel_answer', {
            p_answer: state.question.options[0].id,
            p_room_id: w.id,
            p_question_id: state.question.id,
          });
        }
      }
    } else {
      let choice = { answer: j.question.options?.[0]?.id ?? false };
      for (const p of [a, b]) {
        const args = { p_room_id: w.id, p_question_id: j.question.id, p_answer: choice };
        await rpc(p, 'duel_answer', args);
        const retry = await rpc(p, 'duel_answer', args);
        assert.equal(
          retry.me.receipts.filter((x) => x.id === j.question.id).length,
          1,
        );
        await rpc(p, 'educational_duel_finish', { p_room_id: w.id });
      }
    }
    h = await get(a);
    assert.equal(h.status, 'completed');
    assert.deepEqual((await get(b)).result, h.result);
    console.log('PASS duel ' + game);
  }
  const room = await rpc(a, 'wall_match', { p_action: 'create' });
  let guest = await rpc(b, 'wall_match', { p_action: 'join', p_code: room.code });
  const ha = await rpc(a, 'wall_match', { p_action: 'state', p_id: room.id });
  assert.equal(ha.deadline, guest.deadline);
  assert.equal(ha.round.question.id, guest.round.question.id);
  await a.waitForTimeout(4500);
  for (const [p, r] of [[a, ha], [b, guest]]) {
    const q = r.round.question;
    const res = await rpc(p, 'wall_match', {
      p_action: 'play',
      p_id: room.id,
      p_move: 'answer',
      p_question: q.id,
      p_option: q.options[0].id,
    });
    assert.equal(res.round.phase, 'feedback');
  }
  const left = await rpc(a, 'wall_match', { p_action: 'leave', p_id: room.id });
  assert.equal(left.status, 'completed');
  guest = await rpc(b, 'wall_match', { p_action: 'state', p_id: room.id });
  assert.equal(guest.winner, 'you');
  console.log('PASS wall');
  await Promise.all([a.context().close(), b.context().close()]);
}
async function modern(browser, game, mode, reconnect = false) {
  const [a, b] = await Promise.all([setup(browser, 0), setup(browser, 1)]);
  for (const p of [a, b]) {
    await p.evaluate(async ({ game, mode }) => {
      const req = async (path, args) => {
        const r = await fetch(path, {
            method: 'POST',
            headers: {
              apikey: window.qaKey,
              authorization: 'Bearer ' + sessionStorage.getItem('qa-token'),
              'content-type': 'application/json',
            },
            body: JSON.stringify(args),
          }),
          v = await r.json();
        if (!r.ok) throw Error(v.message || v.error);
        return v;
      };
      document.body.innerHTML = '<main></main>';
      const { openLobby } = await import('/islam/arcade/online.mjs');
      window.leaveLobby = await openLobby({
        container: document.querySelector('main'),
        rpc: (fn, args) => req('/rest/v1/rpc/' + fn, args),
        verify: (id) => req('/functions/v1/arcade-verify', { room: id }),
        userId: window.qaUid,
        settings: { game, mode, level: 'easy', duration: 30, lessons: ['s1_u01_l01'] },
        onExit() {
          window.leaveLobby();
        },
      });
    }, { game, mode });
  }
  await a.locator('[data-mode]').selectOption(mode);
  await a.locator('[data-act=create]').click();
  const code = await a.locator('code').innerText({ timeout: 10000 });
  await b.locator('[data-code]').fill(code);
  await b.locator('[data-act=join]').click();
  await Promise.all([a, b].map((p) => p.locator('[data-act=ready]').click()));
  for (const p of [a, b]) await p.locator('canvas').waitFor();
  await a.waitForTimeout(3600);
  if (reconnect) {
    await b.context().setOffline(true);
    await b.locator('[data-status]').filter({ hasText: 'تعذرت المزامنة' }).waitFor({ timeout: 8000 });
    await b.context().setOffline(false);
    await b.waitForFunction(() => document.querySelector('[data-status]').textContent === '');
  }
  for (const p of [a, b]) await p.locator('[data-control]').first().click();
  await Promise.all([a, b].map(async (p) => {
    await p.locator('[data-act=answer0]').waitFor({ timeout: 24000 });
    assert.equal(
      await p.locator('[data-quiz] h3').innerText(),
      await a.locator('[data-quiz] h3').innerText(),
    );
  }));
  await Promise.all([a, b].map((p, i) => p.locator('[data-act=answer' + i + ']').click()));
  await Promise.all(
    [a, b].map((p) => p.getByRole('heading', { name: 'انتهت المباراة' }).waitFor({ timeout: 20000 })),
  );
  const status = await Promise.all(
    [a, b].map((p) => rpc(p, 'arcade_room', { p_action: 'history', p_data: {} })),
  );
  assert.equal(status[0][0].id, status[1][0].id);
  assert.equal(status[1][0].status, 'finished');
  const id = status[0][0].id;
  for (const p of [a, b]) {
    const again = await p.evaluate(async (id) => {
      const r = await fetch('/functions/v1/arcade-verify', {
        method: 'POST',
        headers: {
          apikey: window.qaKey,
          authorization: 'Bearer ' + sessionStorage.getItem('qa-token'),
          'content-type': 'application/json',
        },
        body: JSON.stringify({ room: id }),
      });
      return r.json();
    }, id);
    assert.equal(again.verified, true);
    const history = await rpc(p, 'arcade_room', { p_action: 'history', p_data: {} });
    assert.equal(history.filter((r) => r.id === id).length, 1);
  }
  console.log('PASS ranked ' + game + ' ' + mode);
  await Promise.all([a.context().close(), b.context().close()]);
}
async function practice(browser, i) {
  const [a, b] = await Promise.all([setup(browser, 0), setup(browser, 1)]);
  for (const [index, p] of [a, b].entries()) {
    const credentials = accounts[index];
    await p.goto(base + '/islam/');
    await p.waitForSelector('#auth-email');
    await p.locator('#auth-email').fill(credentials.email);
    await p.locator('#auth-password').fill(credentials.pass);
    await Promise.all([
      p.waitForNavigation({ waitUntil: 'domcontentloaded' }),
      p.locator('#auth-email-form button[type=submit]').click(),
    ]);
    await p.waitForFunction(
      () => typeof S !== 'undefined' && S.ready && Auth.current().mode === 'account',
      {},
      { timeout: 20000 },
    );
    await p.evaluate(() => go('educational'));
  }

  for (const p of [a, b]) {
    await p.locator('[data-arcade="' + i + '"]').first().click();
    await p.locator('.arcade-dialog [data-mode]').waitFor();
  }
  if(process.argv.includes('--random')){
   for(const p of [a,b]){await p.locator('.arcade-dialog [data-mode]').selectOption('random');await p.locator('.arcade-dialog [data-ac=start]').click();}
  }else{
  await a.locator('.arcade-dialog [data-mode]').selectOption('host');
  await a.locator('.arcade-dialog [data-ac=start]').click();
  await a.waitForFunction(
    () => /[a-f0-9]{32}/.test(document.querySelector('[data-room-status]')?.textContent || ''),
    {},
    { timeout: 18000 },
  );
  const code = (await a.locator('[data-room-status]').innerText()).match(/[a-f0-9]{32}/)[0];
  await b.locator('.arcade-dialog [data-mode]').selectOption('join');
  await b.locator('.arcade-dialog [data-code]').fill(code);
  await b.locator('.arcade-dialog [data-ac=start]').click();
  }
  for (const p of [a, b]) await p.locator('.arcade-dialog [data-ac=pause]').waitFor({ timeout: 14000 });
  await a.waitForTimeout(2000);
  await a.waitForFunction(
    () => /نقطة/.test(document.querySelector('.arcade-dialog [data-peer]')?.textContent || ''),
    {},
    { timeout: 10000 },
  );
  const peer = await a.locator('.arcade-dialog [data-peer]').innerText();
  assert.ok(peer.trim(), peer);
  for (const p of [a, b]) {
    p.once('dialog', (d) => d.accept());
    await p.locator('.arcade-dialog [data-ac=close]').click();
  }
  console.log('PASS realtime practice ' + i);
  await Promise.all([a.context().close(), b.context().close()]);
}
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
try {
  if (suite === 'all' || suite === 'legacy') await legacy(browser);
  if (suite === 'all' || suite === 'ranked') {
    for (
      const [game, mode] of [['blocks', 'versus'], ['space', 'versus'], ['space', 'coop'], [
        'tiles',
        'versus',
      ], ['bubbles', 'versus']]
    ) await modern(browser, game, mode, game === 'blocks');
  }
  if (suite === 'reconnect') await modern(browser, 'blocks', 'versus', true);
  if (suite === 'all' || suite === 'practice') {
    for (let i = 0; i < 4; i++) await practice(browser, i);
  }
} finally {
  await browser.close();
}
