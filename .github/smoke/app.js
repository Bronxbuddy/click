// Smoke test for the Click app at /app/: sign up on the server, sign in to the
// app through the server's own OAuth page, then make a public event, answer it,
// and open each tab. Prints a summary, every failed API call, and screenshots to ./shots.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:4000';
fs.mkdirSync('shots', { recursive: true });
const log = (...a) => console.log('[app]', ...a);
(async () => {
  const b = await chromium.launch({ channel: 'chromium' });
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  const problems = [];
  p.on('pageerror', (e) => problems.push('page error: ' + e.message));
  p.on('response', async (r) => {
    const u = r.url();
    if ((u.includes('/api/') || u.includes('/oauth/')) && r.status() >= 400) {
      let body = ''; try { body = (await r.text()).slice(0, 300); } catch {}
      problems.push(`${r.request().method()} ${u.replace(BASE, '')} -> ${r.status()} ${body}`);
    }
  });
  const shot = (n) => p.screenshot({ path: `shots/app_${n}.png`, fullPage: true });
  const wait = (ms = 3000) => p.waitForTimeout(ms);
  const text = async () => (await p.innerText('body')).replace(/\s+/g, ' ').slice(0, 300);

  // a second test person, signed in on the server
  await p.goto(BASE + '/signup'); await wait();
  await p.fill('#signup-form_email_0_email_address', 'smokeapp@example.com');
  await p.fill('#signup-form_credential_0_password', 'ClickTest12345!');
  await p.fill('#signup-form_credential_0_password_confirmation', 'ClickTest12345!');
  await p.click('button[type=submit]:has-text("Sign up")'); await wait(4000);
  await p.fill('#create-user-form_profile_0_name', 'App Smoke');
  await p.fill('#create-user-form_character_0_username', 'appsmoke');
  await p.check('#create-user-code-of-conduct-consent', { force: true }).catch(() => {});
  await p.click('button:has-text("Create")'); await wait(8000);
  log('signed up:', p.url());

  // the app: it should offer this server and send us to its sign-in page
  await p.goto(BASE + '/app/'); await wait(); await shot('01_welcome');
  log('welcome: ' + await text());
  if (!(await p.locator('#server').count())) await p.click('text=Sign in to a Click server');
  if (!(await p.inputValue('#server'))) await p.fill('#server', BASE);
  await p.click('button:has-text("Continue")'); await wait(6000);
  log('after continue: ' + p.url()); await shot('02_oauth');
  log('oauth page: ' + await text());
  const allow = p.locator('button, input[type=submit]', { hasText: /authori[sz]e|allow|accept|approve|continue/i }).first();
  if (await allow.count()) { await allow.click(); await wait(8000); }
  log('back in app: ' + p.url()); await shot('03_week');
  log('this week: ' + await text());

  // make a public event (no people to invite yet)
  await p.goto(BASE + '/app/#/new'); await wait(); 
  await p.click('button.choice:has-text("Event")').catch((e) => log('no Event choice: ' + e.message.slice(0, 80)));
  await p.fill('#title', "Smoke's winter walk");
  const d = new Date(Date.now() + 3 * 86400000);
  await p.fill('#date', d.toISOString().slice(0, 10));
  await p.fill('#time', '14:00');
  await p.fill('#place', 'Ladeuzeplein, Leuven');
  await p.click('button.pill:has-text("Public")').catch((e) => log('no Public choice: ' + e.message.slice(0, 80)));
  await shot('04_new');
  await p.click('button:has-text("Make this event")'); await wait(6000);
  log('after make: ' + p.url()); await shot('05_event');
  log('event page: ' + await text());

  // take the answer back and give it again
  await p.click('button.answer:has-text("I\'m in")').catch(() => {}); await wait(2500);
  await p.click('button.answer:has-text("Maybe")').catch(() => {}); await wait(2500);
  log('answer now: ' + (await p.locator('button.answer.on').innerText().catch(() => 'none')));
  await shot('06_answered');

  for (const [n, path] of [['07_week', '#/'], ['08_cliques', '#/people'], ['09_news', '#/news'], ['10_you', '#/you']]) {
    await p.goto(BASE + '/app/' + path); await wait(); await shot(n);
    log(`${path}: ` + await text());
  }

  // a clique, with nobody in it yet
  await p.goto(BASE + '/app/#/people'); await wait();
  await p.click('text=+ New clique').catch(() => {});
  await p.fill('#clique-name', 'Smoke crew').catch(() => {});
  await p.click('button:has-text("Make clique")').catch(() => {}); await wait(3000);
  log('clique made: ' + ((await text()).includes('Smoke crew') ? 'yes' : 'no')); await shot('11_clique');

  log(problems.length ? 'PROBLEMS:\n  ' + problems.join('\n  ') : 'no failed API calls, no page errors');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
