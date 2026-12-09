// Smoke test for a running Click server: sign up, find the events pages,
// try to create an event, and look for calendar (.ics) export.
// Prints a plain summary and saves screenshots to ./shots.
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:4000';
fs.mkdirSync('shots', { recursive: true });
const log = (...a) => console.log('[smoke]', ...a);
(async () => {
  const b = await chromium.launch({ channel: 'chromium' }) // full Chromium: the headless shell crashes on Bonfire's pages;
  const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  const shot = async (n) => { await p.screenshot({ path: `shots/${n}.png`, fullPage: true }); };
  const settle = async (ms = 6000) => { await p.waitForTimeout(ms); };

  await p.goto(BASE + '/signup'); await settle(3000);
  await p.fill('#signup-form_email_0_email_address', 'smoke@example.com');
  await p.fill('#signup-form_credential_0_password', 'ClickTest12345!');
  await p.fill('#signup-form_credential_0_password_confirmation', 'ClickTest12345!');
  await p.click('button[type=submit]:has-text("Sign up")'); await settle(4000);
  await p.fill('#create-user-form_profile_0_name', 'Smoke');
  await p.fill('#create-user-form_character_0_username', 'smoke');
  await p.check('#create-user-code-of-conduct-consent', { force: true }).catch(() => {});
  await p.click('button:has-text("Create")'); await settle(8000);
  log('after signup:', p.url());
  await p.goto(BASE + '/dashboard'); await settle(8000); await shot('01_dashboard');

  const links = await p.$$eval('a[href^="/"]', els => [...new Set(els.map(e => e.getAttribute('href') + ' | ' + e.innerText.trim().replace(/\s+/g, ' ').slice(0, 40)))]);
  log('nav links:\n  ' + links.join('\n  '));
  const eventLinks = links.map(l => l.split(' | ')[0]).filter(h => /event|gather/i.test(h));
  const candidates = [...new Set([...eventLinks, '/events', '/gatherings', '/events/new'])];
  let eventsPage = null;
  for (const [i, path] of candidates.entries()) {
    const r = await p.goto(BASE + path); await settle();
    const text = (await p.innerText('body')).replace(/\s+/g, ' ').slice(0, 200);
    log(`GET ${path} -> ${r && r.status()} | ${text}`);
    await shot(`02_${i}_${path.replace(/\W+/g, '_')}`);
    if (r && r.status() < 400 && !/Not Found/i.test(text) && !eventsPage) eventsPage = path;
  }
  log('events page:', eventsPage || 'NONE FOUND');

  if (eventsPage) {
    await p.goto(BASE + eventsPage); await settle();
    const buttons = await p.$$eval('a, button', els => els.map(e => e.innerText.trim().replace(/\s+/g, ' ')).filter(t => t && t.length < 40));
    log('buttons on events page: ' + [...new Set(buttons)].join(' / '));
    const create = p.locator('a, button', { hasText: /new event|create event|add event|new gathering|create/i }).first();
    if (await create.count()) {
      await create.click(); await settle(); await shot('03_create_form');
      const fields = await p.$$eval('input, textarea, select', els => els.filter(e => e.type !== 'hidden').map(e => `${e.tagName.toLowerCase()}#${e.id}[name=${e.name}][type=${e.type}] placeholder=${e.placeholder || ''}`));
      log('create form fields:\n  ' + fields.join('\n  '));
      // Bonfire's event composer (bonfire_gatherings)
      await p.fill('#composer_post_title', "Board games at Smoke's");
      await p.fill('#event_description', 'Bring a game you love. Snacks provided.');
      await p.fill('#event_starts_local', '2026-12-18T19:30');
      await p.fill('#event_ends_local', '2026-12-18T23:00').catch(() => {});
      await p.fill('#event_place', 'Ladeuzeplein, Leuven').catch(() => {});
      await settle(1500); await shot('03b_form_filled');
      const postBtn = p.getByRole('button', { name: 'Post', exact: true });
      const n = await postBtn.count(); log('Post buttons found: ' + n);
      let clicked = false;
      for (let i = n - 1; i >= 0 && !clicked; i--) {
        if (await postBtn.nth(i).isVisible()) { await postBtn.nth(i).click(); clicked = true; }
      }
      if (!clicked) { log('no visible Post button, trying the submit button near the form'); await p.locator('#event_place').press('Control+Enter'); }
      await settle(8000);
      log('url right after posting: ' + p.url()); await shot('03c_after_post');
      log('flash/text after posting: ' + (await p.innerText('body')).replace(/\s+/g, ' ').slice(0, 300));
      await p.goto(BASE + eventsPage); await settle();
      const mineTab = p.getByText('My events', { exact: true }).first();
      if (await mineTab.count()) { await mineTab.click().catch(() => {}); await settle(); await shot('03d_my_events'); }
      log('event listed on events page: ' + ((await p.innerText('body')).includes("Board games at Smoke's") ? 'yes' : 'no'));
      await p.getByText('Board games at Smoke', { exact: false }).first().click().catch(e => log('could not open event: ' + e.message.slice(0, 80)));
      await settle();
      const evButtons = await p.$$eval('a, button', els => [...new Set(els.map(e => e.innerText.trim().replace(/\s+/g, ' ')).filter(t => t && t.length < 40))]);
      log('buttons on event page: ' + evButtons.join(' / '));
      const evLinks = await p.$$eval('a[href]', els => [...new Set(els.map(e => e.getAttribute('href')).filter(h => !/^\/(settings|feed|notifications|messages|about|conduct|privacy|users|hashtags|switch-user|logout|dashboard)?$/.test(h)))]);
      log('links on event page: ' + evLinks.join(' '));
      log('after create:', p.url()); await shot('04_after_create');
      const body = (await p.innerText('body')).replace(/\s+/g, ' ').slice(0, 400);
      log('page text after create: ' + body);
      const ics = await p.$$eval('a', els => els.filter(e => /\.ics|calendar|ical/i.test(e.href + ' ' + e.innerText)).map(e => e.innerText.trim() + ' -> ' + e.getAttribute('href')));
      log('calendar links: ' + (ics.join(' ; ') || 'NONE'));
      const rsvp = await p.$$eval('button', els => els.map(e => e.innerText.trim()).filter(t => /going|interested|attend|rsvp|join/i.test(t)));
      log('rsvp buttons: ' + (rsvp.join(' / ') || 'NONE'));
    } else {
      log('no create button on the events page, trying My events and Compose');
      const mine = p.locator('a, button', { hasText: /^My events$/ }).first();
      if (await mine.count()) { await mine.click(); await settle(); await shot('03_my_events');
        log('my events text: ' + (await p.innerText('main').catch(() => p.innerText('body'))).replace(/\s+/g, ' ').slice(0, 300)); }
      const compose = p.locator('a, button', { hasText: /^Compose$/ }).first();
      if (await compose.count()) {
        await compose.click(); await settle(); await shot('04_composer');
        const opts = await p.$$eval('a, button, [role=menuitem], label, option', els => [...new Set(els.map(e => (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ')).filter(t => t && t.length < 50))]);
        log('composer options: ' + opts.join(' / '));
        const evOpt = p.locator('a, button, [role=menuitem], label', { hasText: /event/i }).first();
        if (await evOpt.count()) { await evOpt.click().catch(() => {}); await settle(); await shot('05_composer_event');
          const fields = await p.$$eval('input, textarea, select', els => els.filter(e => e.type !== 'hidden' && e.offsetParent).map(e => `${e.tagName.toLowerCase()}#${e.id}[name=${e.name}][type=${e.type}] ${e.placeholder || ''}`));
          log('event composer fields:\n  ' + fields.join('\n  ')); }
        else log('no event option in composer');
      }
    }
  }
  await b.close();
})().catch(e => { console.log('[smoke] FAILED', e.message); process.exit(1); });
