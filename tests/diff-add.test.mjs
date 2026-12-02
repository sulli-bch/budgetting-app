// Run: bash build-pwa.sh && node --test tests/*.test.mjs
// “Find the difference” → Add must add exactly that bank line: no pending line of the account
// is deleted, and the line is never merged by amount with an existing (Apple Pay) line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { fileURLToPath } from 'node:url';

const page_url = 'file://' + fileURLToPath(new URL('../index.html', import.meta.url));

test('diffAdd keeps pending lines and does not merge by amount', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(page_url);
    await page.waitForFunction(() => typeof createPlan === 'function');
    const out = await page.evaluate(() => {
      createPlan('Test');
      addAccount({ name: 'SG Card', type: 'credit' }); const acct = A.plan.accounts.at(-1).id;
      const d = n => addDays(todayISO(), -n);
      const pend = (id, payee, amount, n) => ({ id, acct, date: d(n), payee: null, cat: null, memo: '', amount, cleared: 'u', flag: null, approved: false, importId: 'ebp:' + id, rawPayee: payee, pend: true });
      A.tx.push(pend('monta1', 'MONTA', -1200, 2), pend('monta2', 'MONTA', -850, 3), pend('easyjet', 'EASYJET', -4599, 4), pend('evzen', 'EVZEN', -1500, 5));
      // an Apple Pay line already in the register, same amount as the line we will add
      A.tx.push({ id: 'weez', acct, date: d(1), payee: getPayee('Weezevent').id, cat: null, memo: 'Apple Pay', ap: true, amount: -1000, cleared: 'u', flag: null, approved: true });
      const op = d(1).slice(8, 10) + '/' + d(1).slice(5, 7);
      // a regular pending card line and its booked line: these must still merge into one
      A.tx.push({ ...pend('taxi', `CARTE X3768 ${op} TAXI`, -700, 1) }, { id: 'taxiBooked', acct, date: d(0), payee: null, cat: null, memo: '', amount: -700, cleared: 'c', flag: null, approved: false, importId: 'eb:taxi', rawPayee: `CARTE X3768 ${op} TAXI` });
      A.ui.diffAcct = acct; A.ui.diffMissing = [{ date: d(1), amount: -1000, payee: `CARTE X3768 ${op} JOKO`, memo: '', fitid: 'joko1' }];
      const btn = document.createElement('button'); btn.dataset.i = '0'; const li = document.createElement('div'); li.className = 'li'; li.append(btn); document.body.append(li);
      ACT.diffAdd(btn);
      mergeCardPendingDupes(); // also runs at launch and after each bank sync
      const mine = A.tx.filter(t => t.acct === acct);
      return { ids: mine.map(t => t.id), taxi: mine.filter(t => /TAXI/.test(t.rawPayee || '')).map(t => t.id), joko: mine.filter(t => t.rawPayee && /JOKO/.test(t.rawPayee)).length, weez: mine.find(t => t.id === 'weez') || null };
    });
    for (const id of ['monta1', 'monta2', 'easyjet', 'evzen', 'weez']) assert.ok(out.ids.includes(id), id + ' was deleted');
    assert.equal(out.joko, 1, 'the Joko line was not added as its own transaction');
    assert.equal(out.weez.importId, undefined, 'the Apple Pay line was merged with the added bank line');
    assert.deepEqual(out.taxi, ['taxiBooked'], 'a regular pending card line no longer merges with its booked line');
    assert.equal(out.ids.length, 7);
  } finally { await browser.close(); }
});
