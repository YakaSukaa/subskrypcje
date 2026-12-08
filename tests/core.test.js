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
  assert.equal(s.length, 14);
  assert.ok(s.every(Boolean));
  const laptop = s.find((x) => x.kind === 'installment' && x.count === 20);
  assert.equal(C.paidCount(laptop), 5); // raty z lipca–listopada uznane za opłacone
  assert.equal(C.overdue(laptop, D('2026-12-07')).length, 0);
});

/* ---------- Raty ---------- */

const loan = (extra) => C.normalizeSub({
  id: 'l', name: 'Laptop', kind: 'installment', amount: 250, count: 4, cycle: 'monthly', date: '2026-10-31', ...extra,
});

test('raty: harmonogram ma dokładnie count płatności', () => {
  const s = loan();
  assert.deepEqual(C.schedule(s).map((r) => iso(r.date)), ['2026-10-31', '2026-11-30', '2026-12-31', '2027-01-31']);
  assert.equal(iso(C.lastPayment(s)), '2027-01-31');
  // po ostatniej racie nie ma kolejnych płatności
  assert.deepEqual(C.occurrencesBetween(s, D('2026-01-01'), D('2027-12-31')).map(iso),
    ['2026-10-31', '2026-11-30', '2026-12-31', '2027-01-31']);
});

test('raty: odhaczanie, pozostała kwota, zaległe', () => {
  const st = C.normalizeData({}).settings;
  let s = loan({ paid: [1] });
  const ref = D('2026-12-07');
  assert.equal(C.paidCount(s), 1);
  assert.equal(C.remainingCount(s), 3);
  assert.equal(C.remainingAmount(s, st), 750);
  assert.deepEqual(C.overdue(s, ref).map((r) => r.n), [2]); // listopad nieodhaczony
  // najbliższa NIEOPŁACONA od dziś — grudzień
  assert.equal(iso(C.nextPayment(s, ref)), '2026-12-31');
  // przełączanie
  s = { ...s, paid: C.togglePaid(s, 2) };
  assert.deepEqual(s.paid, [1, 2]);
  assert.deepEqual(C.overdue(s, ref), []);
  // opłacona z góry rata 3 → następna to styczeń
  s = { ...s, paid: C.togglePaid(s, 3, true) };
  assert.equal(iso(C.nextPayment(s, ref)), '2027-01-31');
  s = { ...s, paid: C.togglePaid(s, 3) };
  assert.deepEqual(s.paid, [1, 2]);
  // paymentsBetween zna numer raty i jej status
  const p = C.paymentsBetween([s], D('2026-11-01'), D('2026-12-31'), st);
  assert.deepEqual(p.map((x) => [x.n, x.paid]), [[2, true], [3, false]]);
  assert.equal(C.paymentsBetween([C.normalizeSub({ name: 'Sub', amount: 5, date: '2026-12-01' })], D('2026-12-01'), D('2026-12-31'), st)[0].paid, null);
});

test('raty: spłacone nie liczą się do podsumowań', () => {
  const st = C.normalizeData({}).settings;
  const done = loan({ paid: [1, 2, 3, 4] });
  assert.ok(C.isFinished(done));
  assert.equal(C.nextPayment(done, D('2026-10-01')), null);
  const sub = C.normalizeSub({ name: 'Netflix', amount: 40, cycle: 'monthly', date: '2026-12-10' });
  const t = C.totals([done, sub, loan({ id: 'l2', paid: [1, 2] })], st, D('2026-12-07'));
  assert.equal(t.count, 2);
  assert.equal(t.installments, 1);
  assert.equal(t.monthly, 290);
  assert.equal(t.remaining, 500);
  // w ciągu roku: 12 × 40 zł + 2 nieopłacone raty
  assert.equal(t.yearly, 480 + 500);
});

test('raty: normalizacja i paidBefore', () => {
  const s = C.normalizeSub({ name: 'x', kind: 'installment', count: '3', paid: [3, 1, 1, 7, 'a', 0], date: '2026-01-15' });
  assert.equal(s.count, 3);
  assert.deepEqual(s.paid, [1, 3]);
  const plain = C.normalizeSub({ name: 'y', paid: [1] });
  assert.equal(plain.kind, 'subscription');
  assert.equal(plain.count, 0);
  assert.deepEqual(plain.paid, []);
  assert.deepEqual(C.paidBefore(s, D('2026-02-20')), [1, 2]);
});

/* ---------- Opłaty stałe (bez końca, odhaczane co miesiąc) ---------- */

const rent = (extra) => C.normalizeSub({
  id: 'r', name: 'Mieszkanie', kind: 'bill', amount: 2000, cycle: 'monthly', date: '2026-10-16', ...extra,
});

test('opłaty stałe: zapłacone przed terminem, zaległe, następna do zapłaty', () => {
  const st = C.normalizeData({}).settings;
  const ref = D('2026-12-08');
  let s = rent({ paid: [1, 2] }); // październik i listopad zapłacone
  assert.ok(C.isTracked(s));
  assert.deepEqual(C.overdue(s, ref), []);
  assert.equal(iso(C.nextPayment(s, ref)), '2026-12-16');
  // przelew 3 grudnia → grudzień odhaczony przed terminem 16.
  s = { ...s, paid: C.togglePaid(s, 3, true) };
  assert.equal(iso(C.nextPayment(s, ref)), '2027-01-16');
  const p = C.paymentsBetween([s], D('2026-12-01'), D('2026-12-31'), st);
  assert.deepEqual(p.map((x) => [iso(x.date), x.paid]), [['2026-12-16', true]]);
  // listopad nieodhaczony → zaległy
  const late = C.overdue(rent({ paid: [1] }), ref);
  assert.deepEqual(late.map((x) => iso(x.date)), ['2026-11-16']);
  // nie kończy się i nie liczy „do spłaty”
  assert.ok(!C.isFinished(s));
  assert.equal(C.remainingAmount(s, st), 0);
  assert.equal(C.totals([s], st, ref).monthly, 2000);
});

test('opłaty stałe: subskrypcje nie są odhaczane, paidBefore działa bez liczby płatności', () => {
  const sub = C.normalizeSub({ name: 'Netflix', amount: 40, date: '2026-10-05', paid: [1] });
  assert.ok(!C.isTracked(sub));
  assert.deepEqual(sub.paid, []);
  assert.deepEqual(C.overdue(sub, D('2026-12-08')), []);
  assert.deepEqual(C.paidBefore(rent(), D('2026-12-08')), [1, 2]);
  assert.deepEqual(rent({ paid: [3, 1, -2, 'x'] }).paid, [1, 3]);
});

test('opłaty stałe: zmiana dnia terminu zachowuje „opłacone” w tych samych miesiącach', () => {
  const prev = rent({ paid: [1, 2, 3] }); // paź, lis, gru
  const moved = C.normalizeSub({ ...prev, date: '2026-11-10' }); // nowa baza: 10 listopada
  // listopad i grudzień zostają opłacone (n=1 i 2 w nowym harmonogramie), październik wypada
  assert.deepEqual(C.remapPaid(prev, moved, D('2026-12-08')), [1, 2]);
  // data przesunięta wstecz: wcześniejsze, nieśledzone terminy uznane za opłacone, grudzień zostaje
  const dec = rent({ date: '2026-12-16', paid: [1] });
  assert.deepEqual(C.remapPaid(dec, { ...dec, date: '2026-10-16' }, D('2026-12-08')), [1, 2, 3]);
  // ten sam miesiąc, inny dzień: nieopłacony listopad dalej nieopłacony
  const nov = rent({ date: '2026-11-16', paid: [] });
  assert.deepEqual(C.remapPaid(nov, { ...nov, date: '2026-11-10' }, D('2026-12-08')), []);
  // raty zachowują numery
  const inst = loan({ paid: [1, 2] });
  assert.deepEqual(C.remapPaid(inst, { ...inst, date: '2026-11-30' }), [1, 2]);
});

test('raty: eksport .ics z COUNT, bez spłaconych', () => {
  const st = C.normalizeData({}).settings;
  const ics = C.buildICS([loan(), loan({ id: 'done', name: 'Spłacony', paid: [1, 2, 3, 4] })], st, new Date('2026-12-07T10:00:00Z'));
  assert.match(ics, /RRULE:FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=28,29,30,31;BYSETPOS=-1;COUNT=4/);
  assert.match(ics, /Rata: Laptop/);
  assert.ok(!ics.includes('Spłacony'));
});
