// Uruchom: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/core.js');

const D = (s) => C.parseDate(s);
const iso = (d) => C.toISODate(d);

test('parseDate odrzuca nieistniejące daty', () => {
  assert.equal(iso(D('2026-02-28')), '2026-02-28');
  assert.equal(D('2026-02-31'), null);
  assert.equal(D('abc'), null);
});

test('addMonthsClamped przycina do końca miesiąca', () => {
  assert.equal(iso(C.addMonthsClamped(D('2026-01-31'), 1)), '2026-02-28');
  assert.equal(iso(C.addMonthsClamped(D('2028-01-31'), 1)), '2028-02-29');
  assert.equal(iso(C.addMonthsClamped(D('2026-12-15'), 1)), '2027-01-15');
  assert.equal(iso(C.addMonthsClamped(D('2026-03-31'), -1)), '2026-02-28');
});

test('płatności co miesiąc nie „dryfują” po krótkim miesiącu', () => {
  const sub = { cycle: 'monthly', date: '2026-01-31', status: 'active' };
  const got = C.occurrencesBetween(sub, D('2026-01-01'), D('2026-05-31')).map(iso);
  assert.deepEqual(got, ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31']);
});

test('nextPayment: najbliższa data >= dziś', () => {
  const sub = { cycle: 'monthly', date: '2025-03-10', status: 'active' };
  assert.equal(iso(C.nextPayment(sub, D('2026-12-07'))), '2026-12-10');
  assert.equal(iso(C.nextPayment(sub, D('2026-12-10'))), '2026-12-10');
  assert.equal(iso(C.nextPayment(sub, D('2026-12-11'))), '2027-01-10');
  // data bazowa w przyszłości → to jest pierwsza płatność
  assert.equal(iso(C.nextPayment({ ...sub, date: '2027-02-01' }, D('2026-12-07'))), '2027-02-01');
  // nieaktywne nie mają płatności
  assert.equal(C.nextPayment({ ...sub, status: 'paused' }, D('2026-12-07')), null);
});

test('cykle: tydzień, kwartał, rok', () => {
  const w = { cycle: 'weekly', date: '2026-12-01', status: 'active' };
  assert.deepEqual(C.occurrencesBetween(w, D('2026-12-01'), D('2026-12-31')).map(iso),
    ['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29']);
  const q = { cycle: 'quarterly', date: '2026-01-15', status: 'active' };
  assert.equal(iso(C.nextPayment(q, D('2026-05-01'))), '2026-07-15');
  const y = { cycle: 'yearly', date: '2024-02-29', status: 'active' };
  assert.equal(iso(C.nextPayment(y, D('2026-01-01'))), '2026-02-28');
  assert.equal(iso(C.nextPayment(y, D('2027-03-01'))), '2028-02-29');
});

test('koszty miesięczne i roczne z przeliczeniem walut', () => {
  const st = C.normalizeData({ settings: { rates: { USD: 4, EUR: 4.5 } } }).settings;
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
  close(C.monthlyCost({ amount: 120, currency: 'PLN', cycle: 'yearly' }, st), 10);
  close(C.monthlyCost({ amount: 10, currency: 'USD', cycle: 'monthly' }, st), 40);
  close(C.monthlyCost({ amount: 12, currency: 'PLN', cycle: 'weekly' }, st), 52);
  close(C.yearlyCost({ amount: 30, currency: 'PLN', cycle: 'quarterly' }, st), 120);
  // waluta bazowa EUR
  const eur = { ...st, baseCurrency: 'EUR' };
  close(C.toBase(9, 'PLN', eur), 2);
  close(C.toBase(9, 'USD', eur), 8);
  const t = C.totals([
    { amount: 10, currency: 'PLN', cycle: 'monthly', status: 'active' },
    { amount: 99, currency: 'PLN', cycle: 'monthly', status: 'cancelled' },
  ], st);
  assert.equal(t.count, 1);
  close(t.monthly, 10);
});

test('parseAmount akceptuje polski przecinek', () => {
  assert.equal(C.parseAmount('29,99'), 29.99);
  assert.equal(C.parseAmount('1 234,50'), 1234.5);
  assert.equal(C.parseAmount('12'), 12);
  assert.ok(Number.isNaN(C.parseAmount('abc')));
  assert.ok(Number.isNaN(C.parseAmount('')));
});

test('normalizeData naprawia niepełne dane', () => {
  const d = C.normalizeData({ subscriptions: [{ name: ' Netflix ', amount: '43,5', cycle: 'xyz', currency: 'ZZZ' }, { amount: 5 }, null] });
  assert.equal(d.subscriptions.length, 1);
  const s = d.subscriptions[0];
  assert.equal(s.name, 'Netflix');
  assert.equal(s.amount, 43.5);
  assert.equal(s.cycle, 'monthly');
  assert.equal(s.currency, 'PLN');
  assert.equal(s.status, 'active');
  assert.ok(s.id);
  assert.equal(d.settings.baseCurrency, 'PLN');
  // link bez http(s) jest odrzucany
  assert.equal(C.normalizeSub({ name: 'x', url: 'javascript:alert(1)' }).url, '');
});

test('mergeData: nowsza zmiana wygrywa, usunięcia są respektowane', () => {
  const base = { amount: 10, currency: 'PLN', cycle: 'monthly', date: '2026-01-01', createdAt: '2026-01-01T00:00:00.000Z' };
  const remote = {
    subscriptions: [
      { ...base, id: 'a', name: 'A-remote', updatedAt: '2026-03-01T00:00:00.000Z' },
      { ...base, id: 'b', name: 'B', updatedAt: '2026-01-01T00:00:00.000Z' },
      { ...base, id: 'c', name: 'C-remote-only', updatedAt: '2026-02-01T00:00:00.000Z' },
    ],
    settings: { remindDays: 5, updatedAt: '2026-01-05T00:00:00.000Z' },
  };
  const local = {
    subscriptions: [
      { ...base, id: 'a', name: 'A-local-older', updatedAt: '2026-02-01T00:00:00.000Z' },
      { ...base, id: 'd', name: 'D-local-only', updatedAt: '2026-02-02T00:00:00.000Z' },
    ],
    deleted: { b: '2026-02-10T00:00:00.000Z' },
    settings: { remindDays: 1, updatedAt: '2026-02-05T00:00:00.000Z' },
  };
  const m = C.mergeData(local, remote);
  const names = m.subscriptions.map((s) => s.name).sort();
  assert.deepEqual(names, ['A-remote', 'C-remote-only', 'D-local-only']);
  assert.equal(m.deleted.b, '2026-02-10T00:00:00.000Z');
  assert.equal(m.settings.remindDays, 1);
  // edycja PO usunięciu na innym urządzeniu przywraca pozycję
  const revived = C.mergeData({ subscriptions: [{ ...base, id: 'b', name: 'B2', updatedAt: '2026-03-01T00:00:00.000Z' }] }, { deleted: { b: '2026-02-10T00:00:00.000Z' } });
  assert.equal(revived.subscriptions.length, 1);
});

test('base64 UTF-8 w obie strony (polskie znaki, emoji)', () => {
  const s = 'Zażółć gęślą jaźń 💳 ' + 'x'.repeat(70000);
  assert.equal(C.base64ToUtf8(C.utf8ToBase64(s)), s);
});

test('buildICS: reguły powtarzania, przypomnienia, zawijanie linii', () => {
  const st = C.normalizeData({ settings: { remindDays: 3 } }).settings;
  const subs = [
    C.normalizeSub({ id: 'm31', name: 'Koniec miesiąca, ze średnikiem; i przecinkiem', amount: 10, cycle: 'monthly', date: '2026-01-31' }),
    C.normalizeSub({ id: 'w', name: 'Tygodniowa', amount: 5, cycle: 'weekly', date: '2026-12-02' }),
    C.normalizeSub({ id: 'y', name: 'Roczna', amount: 100, cycle: 'yearly', date: '2026-06-15', trialEnd: '2026-12-20' }),
    C.normalizeSub({ id: 'x', name: 'Anulowana', amount: 1, cycle: 'monthly', date: '2026-01-01', status: 'cancelled' }),
  ];
  const ics = C.buildICS(subs, st, new Date('2026-12-07T10:00:00Z'));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.match(ics, /RRULE:FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=28,29,30,31;BYSETPOS=-1/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;INTERVAL=1/);
  assert.match(ics, /RRULE:FREQ=MONTHLY;INTERVAL=12\r\n/);
  assert.match(ics, /TRIGGER:-P2DT15H/);
  assert.match(ics, /UID:y-trial@subskrypcje/);
  assert.ok(!ics.includes('Anulowana'));
  assert.match(ics, /średnikiem\\; i przecinkiem/);
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, 'za długa linia: ' + line);
});

test('paymentsBetween sortuje po dacie i liczy kwotę w walucie bazowej', () => {
  const st = C.normalizeData({ settings: { rates: { EUR: 4 } } }).settings;
  const subs = [
    C.normalizeSub({ name: 'B', amount: 10, currency: 'EUR', cycle: 'monthly', date: '2026-12-10' }),
    C.normalizeSub({ name: 'A', amount: 20, cycle: 'monthly', date: '2026-12-05' }),
  ];
  const p = C.paymentsBetween(subs, D('2026-12-01'), D('2026-12-31'), st);
  assert.deepEqual(p.map((x) => x.sub.name), ['A', 'B']);
  assert.equal(p[1].amount, 40);
});

test('przykładowe dane są poprawne', () => {
  const s = C.sampleSubscriptions(D('2026-12-07'));
  assert.equal(s.length, 10);
  assert.ok(s.every(Boolean));
});
