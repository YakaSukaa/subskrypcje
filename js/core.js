/*
 * Subskrypcje — logika aplikacji bez DOM.
 * Działa w przeglądarce (window.SubCore) i w Node (require) — dzięki temu ma testy.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SubCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- Stałe ---------- */

  const CYCLES = {
    weekly:     { label: 'Co tydzień',    short: 'co tydzień',    unit: 'week',  n: 1,  perYear: 52 },
    monthly:    { label: 'Co miesiąc',    short: 'co miesiąc',    unit: 'month', n: 1,  perYear: 12 },
    quarterly:  { label: 'Co 3 miesiące', short: 'co kwartał',    unit: 'month', n: 3,  perYear: 4 },
    semiannual: { label: 'Co 6 miesięcy', short: 'co pół roku',   unit: 'month', n: 6,  perYear: 2 },
    yearly:     { label: 'Co rok',        short: 'co rok',        unit: 'month', n: 12, perYear: 1 },
  };

  const STATUSES = {
    active:    'Aktywna',
    paused:    'Wstrzymana',
    cancelled: 'Anulowana',
  };

  const CURRENCIES = ['PLN', 'EUR', 'USD', 'GBP', 'CHF', 'CZK', 'SEK', 'NOK', 'DKK', 'HUF', 'JPY', 'CAD', 'AUD'];

  // Przybliżone kursy (PLN za 1 jednostkę) — nadpisywane kursami NBP.
  const DEFAULT_RATES = {
    PLN: 1, EUR: 4.23, USD: 3.65, GBP: 4.85, CHF: 4.52, CZK: 0.172, SEK: 0.385,
    NOK: 0.36, DKK: 0.567, HUF: 0.0109, JPY: 0.0238, CAD: 2.62, AUD: 2.38,
  };

  const DEFAULT_CATEGORIES = [
    'Streaming', 'Muzyka', 'Oprogramowanie', 'Chmura i dane', 'Gry', 'Zdrowie i sport',
    'Prasa i edukacja', 'Telefon i internet', 'Dom', 'Inne',
  ];

  const COLOR_COUNT = 8;

  /* ---------- Narzędzia ---------- */

  const pad = (n) => String(n).padStart(2, '0');
  const nowISO = () => new Date().toISOString();
  const round2 = (x) => Math.round(x * 100) / 100;
  const sum = (arr) => arr.reduce((a, b) => a + b, 0);

  function uid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function parseAmount(v) {
    if (typeof v === 'number') return v;
    const s = String(v == null ? '' : v).replace(/\s|\u00a0/g, '').replace(',', '.');
    if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return NaN;
    return Number(s);
  }

  /* ---------- Daty (zawsze lokalna północ, format YYYY-MM-DD) ---------- */

  function parseDate(s) {
    if (s instanceof Date) return new Date(s.getFullYear(), s.getMonth(), s.getDate());
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getMonth() === +m[2] - 1 ? d : null; // odrzuć np. 2026-02-31
  }

  const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  function today() {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }

  const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
  const addDays = (d, k) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + k);
  const diffDays = (a, b) => Math.round((b - a) / 86400000); // b - a, w dniach
  const monthIndex = (d) => d.getFullYear() * 12 + d.getMonth();

  // Dodaje miesiące, przycinając dzień do końca miesiąca (31 stycznia + 1 = 28/29 lutego).
  function addMonthsClamped(d, k) {
    const total = monthIndex(d) + k;
    const y = Math.floor(total / 12);
    const m = total - y * 12;
    return new Date(y, m, Math.min(d.getDate(), daysInMonth(y, m)));
  }

  const cycleOf = (sub) => CYCLES[sub.cycle] || CYCLES.monthly;
  const isActive = (sub) => (sub.status || 'active') === 'active';

  // k-ta płatność licząc od daty bazowej (zawsze od bazy — bez „dryfu” dnia miesiąca).
  function occurrence(sub, k) {
    const c = cycleOf(sub);
    const a = parseDate(sub.date);
    return c.unit === 'week' ? addDays(a, 7 * c.n * k) : addMonthsClamped(a, c.n * k);
  }

  function firstIndexOnOrAfter(sub, from) {
    const c = cycleOf(sub);
    const a = parseDate(sub.date);
    if (from <= a) return 0;
    let k = c.unit === 'week'
      ? Math.floor(diffDays(a, from) / (7 * c.n)) - 1
      : Math.floor((monthIndex(from) - monthIndex(a)) / c.n) - 1;
    k = Math.max(0, k);
    while (occurrence(sub, k) < from) k++;
    return k;
  }

  function nextPayment(sub, from) {
    if (!isActive(sub) || !parseDate(sub.date)) return null;
    return occurrence(sub, firstIndexOnOrAfter(sub, from || today()));
  }

  // Wszystkie płatności subskrypcji w przedziale [start, end] (włącznie).
  function occurrencesBetween(sub, start, end) {
    if (!isActive(sub) || !parseDate(sub.date)) return [];
    const out = [];
    let k = firstIndexOnOrAfter(sub, start);
    for (let d = occurrence(sub, k); d <= end && out.length < 1000; d = occurrence(sub, ++k)) out.push(d);
    return out;
  }

  /* ---------- Pieniądze ---------- */

  function rateOf(cur, settings) {
    if (cur === 'PLN') return 1;
    const r = settings && settings.rates ? Number(settings.rates[cur]) : NaN;
    return r > 0 ? r : (DEFAULT_RATES[cur] || 1);
  }

  function convert(amount, from, to, settings) {
    if (from === to) return amount;
    return (amount * rateOf(from, settings)) / rateOf(to, settings);
  }

  const baseOf = (settings) => (settings && settings.baseCurrency) || 'PLN';
  const toBase = (amount, cur, settings) => convert(amount, cur || 'PLN', baseOf(settings), settings);
  const chargeInBase = (sub, settings) => toBase(Number(sub.amount) || 0, sub.currency, settings);
  const monthlyCost = (sub, settings) => (chargeInBase(sub, settings) * cycleOf(sub).perYear) / 12;
  const yearlyCost = (sub, settings) => chargeInBase(sub, settings) * cycleOf(sub).perYear;

  function paymentsBetween(subs, start, end, settings) {
    const out = [];
    for (const sub of subs) {
      const amount = chargeInBase(sub, settings);
      for (const date of occurrencesBetween(sub, start, end)) out.push({ date, sub, amount });
    }
    out.sort((a, b) => a.date - b.date || b.amount - a.amount || a.sub.name.localeCompare(b.sub.name, 'pl'));
    return out;
  }

  function totals(subs, settings) {
    const active = subs.filter(isActive);
    return {
      count: active.length,
      monthly: sum(active.map((s) => monthlyCost(s, settings))),
      yearly: sum(active.map((s) => yearlyCost(s, settings))),
    };
  }

  function byCategory(subs, settings) {
    const map = new Map();
    for (const s of subs.filter(isActive)) {
      const key = s.category || 'Bez kategorii';
      const e = map.get(key) || { category: key, monthly: 0, count: 0 };
      e.monthly += monthlyCost(s, settings);
      e.count += 1;
      map.set(key, e);
    }
    return [...map.values()].sort((a, b) => b.monthly - a.monthly);
  }

  function formatMoney(v, cur) {
    try {
      return new Intl.NumberFormat('pl-PL', {
        style: 'currency', currency: cur || 'PLN', minimumFractionDigits: 2, maximumFractionDigits: 2,
      }).format(v);
    } catch (e) {
      return (Math.round(v * 100) / 100).toFixed(2) + ' ' + (cur || '');
    }
  }

  /* ---------- Model danych ---------- */

  function defaultSettings() {
    return {
      baseCurrency: 'PLN',
      rates: Object.assign({}, DEFAULT_RATES),
      ratesDate: null,
      autoRates: true,
      remindDays: 3,
      updatedAt: '1970-01-01T00:00:00.000Z',
    };
  }

  function normalizeSub(s, i) {
    if (!s || typeof s !== 'object') return null;
    const name = String(s.name || '').trim();
    if (!name) return null;
    const amount = parseAmount(s.amount);
    const created = s.createdAt || nowISO();
    const str = (v) => String(v == null ? '' : v).trim();
    return {
      id: str(s.id) || uid(),
      name,
      amount: Number.isFinite(amount) && amount >= 0 ? round2(amount) : 0,
      currency: CURRENCIES.includes(s.currency) ? s.currency : 'PLN',
      cycle: CYCLES[s.cycle] ? s.cycle : 'monthly',
      date: parseDate(s.date) ? s.date : toISODate(today()),
      category: str(s.category),
      paymentMethod: str(s.paymentMethod),
      url: /^https?:\/\//i.test(str(s.url)) ? str(s.url) : '',
      notes: str(s.notes),
      status: STATUSES[s.status] ? s.status : 'active',
      trialEnd: parseDate(s.trialEnd) ? s.trialEnd : '',
      color: Number.isInteger(s.color) && s.color >= 0 && s.color < COLOR_COUNT ? s.color : (i || 0) % COLOR_COUNT,
      createdAt: created,
      updatedAt: s.updatedAt || created,
    };
  }

  function normalizeData(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const base = defaultSettings();
    const st = Object.assign(base, r.settings && typeof r.settings === 'object' ? r.settings : {});
    st.rates = Object.assign({}, DEFAULT_RATES, st.rates || {});
    if (!CURRENCIES.includes(st.baseCurrency)) st.baseCurrency = 'PLN';
    st.remindDays = Math.max(0, Math.min(30, parseInt(st.remindDays, 10) || 0));
    st.autoRates = st.autoRates !== false;
    const list = Array.isArray(r.subscriptions) ? r.subscriptions : [];
    const seen = new Set();
    const subscriptions = [];
    list.forEach((s, i) => {
      const n = normalizeSub(s, i);
      if (n && !seen.has(n.id)) { seen.add(n.id); subscriptions.push(n); }
    });
    const deleted = {};
    if (r.deleted && typeof r.deleted === 'object') {
      for (const [id, t] of Object.entries(r.deleted)) if (typeof t === 'string') deleted[id] = t;
    }
    return {
      app: 'subskrypcje',
      version: 1,
      updatedAt: r.updatedAt || '1970-01-01T00:00:00.000Z',
      settings: st,
      subscriptions,
      deleted,
    };
  }

  /*
   * Łączenie dwóch wersji danych (np. telefon + komputer):
   * dla każdej subskrypcji wygrywa nowsza zmiana, usunięcia zapamiętywane są jako „nagrobki”.
   */
  function mergeData(local, remote) {
    const L = normalizeData(local);
    const R = normalizeData(remote);
    const deleted = Object.assign({}, R.deleted);
    for (const [id, t] of Object.entries(L.deleted)) if (!deleted[id] || deleted[id] < t) deleted[id] = t;

    const map = new Map();
    for (const s of [...R.subscriptions, ...L.subscriptions]) {
      const prev = map.get(s.id);
      if (!prev || s.updatedAt > prev.updatedAt) map.set(s.id, s);
    }
    const subscriptions = [...map.values()]
      .filter((s) => !(deleted[s.id] && deleted[s.id] >= s.updatedAt))
      .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));

    const settings = L.settings.updatedAt > R.settings.updatedAt ? L.settings : R.settings;
    return {
      app: 'subskrypcje',
      version: 1,
      updatedAt: L.updatedAt > R.updatedAt ? L.updatedAt : R.updatedAt,
      settings,
      subscriptions,
      deleted,
    };
  }

  /* ---------- Eksport do kalendarza (.ics) ---------- */

  function icsEscape(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }

  // Zawijanie linii do 75 bajtów (RFC 5545), bez dzielenia znaków UTF-8.
  function icsFold(line) {
    const bytes = (ch) => { const c = ch.codePointAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; };
    const parts = [];
    let cur = '';
    let len = 0;
    for (const ch of line) {
      const b = bytes(ch);
      const limit = parts.length ? 74 : 75; // kolejne linie zaczynają się od spacji
      if (len + b > limit) { parts.push(cur); cur = ''; len = 0; }
      cur += ch;
      len += b;
    }
    parts.push(cur);
    return parts.join('\r\n ');
  }

  const icsDate = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const icsStamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

  // Przypomnienie o 9:00, `days` dni przed wydarzeniem całodniowym.
  function icsTrigger(days) {
    return days > 0 ? `-P${days - 1}DT15H` : 'PT9H';
  }

  function rruleFor(sub) {
    const c = cycleOf(sub);
    if (c.unit === 'week') return `FREQ=WEEKLY;INTERVAL=${c.n}`;
    const day = parseDate(sub.date).getDate();
    let rule = `FREQ=MONTHLY;INTERVAL=${c.n}`;
    if (day > 28) {
      // „ostatni dostępny dzień ≤ day” — tak samo jak w aplikacji (31 → 30/28/29)
      const days = [];
      for (let x = 28; x <= day; x++) days.push(x);
      rule += `;BYMONTHDAY=${days.join(',')};BYSETPOS=-1`;
    }
    return rule;
  }

  function buildICS(subs, settings, now) {
    const stamp = icsStamp(now || new Date());
    const remind = settings && Number.isFinite(+settings.remindDays) ? +settings.remindDays : 3;
    const L = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Subskrypcje//PL', 'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH', 'X-WR-CALNAME:Subskrypcje',
    ];
    const alarm = (text, days) => [
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(text)}`, `TRIGGER:${icsTrigger(days)}`, 'END:VALARM',
    ];
    for (const sub of subs) {
      if (!isActive(sub)) continue;
      const start = parseDate(sub.date);
      if (!start) continue;
      const price = formatMoney(sub.amount, sub.currency);
      const desc = [
        `Kwota: ${price} (${cycleOf(sub).label.toLowerCase()})`,
        sub.paymentMethod ? `Płatność: ${sub.paymentMethod}` : '',
        sub.category ? `Kategoria: ${sub.category}` : '',
        sub.url ? `Zarządzaj: ${sub.url}` : '',
        sub.notes || '',
      ].filter(Boolean).join('\n');
      L.push(
        'BEGIN:VEVENT',
        `UID:${sub.id}@subskrypcje`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${icsDate(start)}`,
        `DTEND;VALUE=DATE:${icsDate(addDays(start, 1))}`,
        `RRULE:${rruleFor(sub)}`,
        `SUMMARY:${icsEscape(`💳 ${sub.name} — ${price}`)}`,
        `DESCRIPTION:${icsEscape(desc)}`,
        'TRANSP:TRANSPARENT',
        ...alarm(`Płatność za ${sub.name}: ${price}`, remind),
        'END:VEVENT',
      );
      const trial = parseDate(sub.trialEnd);
      if (trial) {
        L.push(
          'BEGIN:VEVENT',
          `UID:${sub.id}-trial@subskrypcje`,
          `DTSTAMP:${stamp}`,
          `DTSTART;VALUE=DATE:${icsDate(trial)}`,
          `DTEND;VALUE=DATE:${icsDate(addDays(trial, 1))}`,
          `SUMMARY:${icsEscape(`⏳ Koniec okresu próbnego: ${sub.name}`)}`,
          `DESCRIPTION:${icsEscape('Zdecyduj, czy zostajesz, zanim zacznie się płatna subskrypcja.')}`,
          'TRANSP:TRANSPARENT',
          ...alarm(`Kończy się okres próbny: ${sub.name}`, Math.max(remind, 1)),
          'END:VEVENT',
        );
      }
    }
    L.push('END:VCALENDAR');
    return L.map(icsFold).join('\r\n') + '\r\n';
  }

  /* ---------- Base64 z UTF-8 (API GitHuba) ---------- */

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const bin = atob(String(b64).replace(/\s/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  /* ---------- Przykładowe dane ---------- */

  function sampleSubscriptions(ref) {
    const t = ref || today();
    const d = (k) => toISODate(addDays(t, k));
    const m = (k, day) => toISODate(new Date(t.getFullYear(), t.getMonth() + k, day));
    const stamp = nowISO();
    const rows = [
      { name: 'Netflix', amount: 49, cycle: 'monthly', date: d(3), category: 'Streaming', paymentMethod: 'Karta Visa', color: 0 },
      { name: 'Spotify Premium', amount: 23.99, cycle: 'monthly', date: d(11), category: 'Muzyka', paymentMethod: 'Karta Visa', color: 1 },
      { name: 'Microsoft 365', amount: 429.99, cycle: 'yearly', date: m(2, 14), category: 'Oprogramowanie', paymentMethod: 'PayPal', color: 2 },
      { name: 'iCloud+ 200 GB', amount: 14.99, cycle: 'monthly', date: d(-9), category: 'Chmura i dane', paymentMethod: 'Apple Pay', color: 3 },
      { name: 'Siłownia', amount: 139, cycle: 'monthly', date: m(0, 1), category: 'Zdrowie i sport', paymentMethod: 'Przelew', color: 4 },
      { name: 'ChatGPT Plus', amount: 20, currency: 'USD', cycle: 'monthly', date: d(6), category: 'Oprogramowanie', paymentMethod: 'Karta Revolut', color: 5 },
      { name: 'Domena + hosting', amount: 249, cycle: 'yearly', date: m(5, 20), category: 'Oprogramowanie', paymentMethod: 'Przelew', color: 6 },
      { name: 'Disney+', amount: 37.99, cycle: 'monthly', date: d(15), category: 'Streaming', status: 'paused', color: 7 },
      { name: 'Duolingo Super', amount: 239.99, cycle: 'yearly', date: d(40), category: 'Prasa i edukacja', status: 'cancelled', color: 2 },
      { name: 'Max', amount: 29.99, cycle: 'monthly', date: d(5), category: 'Streaming', trialEnd: d(4), paymentMethod: 'Karta Visa', color: 3 },
    ];
    return rows.map((r, i) => normalizeSub(Object.assign({ id: uid(), currency: 'PLN', createdAt: stamp, updatedAt: stamp }, r), i));
  }

  return {
    CYCLES, STATUSES, CURRENCIES, DEFAULT_RATES, DEFAULT_CATEGORIES, COLOR_COUNT,
    uid, nowISO, round2, sum, parseAmount,
    parseDate, toISODate, today, daysInMonth, addDays, diffDays, addMonthsClamped,
    isActive, occurrence, nextPayment, occurrencesBetween, paymentsBetween,
    rateOf, convert, toBase, chargeInBase, monthlyCost, yearlyCost, totals, byCategory, formatMoney,
    defaultSettings, normalizeSub, normalizeData, mergeData,
    buildICS, icsFold, utf8ToBase64, base64ToUtf8, sampleSubscriptions,
  };
});
