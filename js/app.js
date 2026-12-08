/*
 * Subskrypcje — interfejs.
 * Dane: localStorage tej przeglądarki (+ opcjonalnie prywatne repo GitHub, patrz sync.js).
 */
(function () {
  'use strict';

  const C = window.SubCore;
  const S = window.SubSync;

  const LS_DATA = 'subskrypcje.data.v1';
  const LS_SYNC = 'subskrypcje.sync.v1';
  const LS_UI = 'subskrypcje.ui.v1';
  const VIEWS = ['dashboard', 'list', 'calendar', 'settings'];

  /* ---------- Pomocnicze ---------- */

  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => [...(el || document).querySelectorAll(sel)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (v, cur) => C.formatMoney(v, cur || data.settings.baseCurrency);
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

  const fmt = {
    day: new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short' }),
    dayLong: new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' }),
    full: new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' }),
    weekdayShort: new Intl.DateTimeFormat('pl-PL', { weekday: 'short' }),
    monthYear: new Intl.DateTimeFormat('pl-PL', { month: 'long', year: 'numeric' }),
    monthName: new Intl.DateTimeFormat('pl-PL', { month: 'long' }),
    monthShort: new Intl.DateTimeFormat('pl-PL', { month: 'short' }),
    time: new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
  };

  function plural(n, one, few, many) {
    const n10 = n % 10;
    const n100 = n % 100;
    if (n === 1) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
    return many;
  }

  function relDays(n) {
    if (n === 0) return 'dziś';
    if (n === 1) return 'jutro';
    if (n === 2) return 'pojutrze';
    if (n === -1) return 'wczoraj';
    if (n < 0) return `${-n} ${plural(-n, 'dzień', 'dni', 'dni')} temu`;
    return `za ${n} ${plural(n, 'dzień', 'dni', 'dni')}`;
  }

  function dateWithYear(d) {
    return d.getFullYear() === C.today().getFullYear() ? fmt.day.format(d) : fmt.full.format(d);
  }

  const ICONS = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4a6 6 0 0 1 4.8 9.6l5.3 5.3-1.4 1.4-5.3-5.3A6 6 0 1 1 10 4zm0 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/></svg>',
    link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h7v7h-2V6.4l-8.3 8.3-1.4-1.4L17.6 5H14zM5 5h6v2H6v11h11v-5h2v7H4V5z"/></svg>',
    warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 1 21h22zm-1 7h2v6h-2zm0 8h2v2h-2z"/></svg>',
    bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22a2.5 2.5 0 0 0 2.5-2.5h-5A2.5 2.5 0 0 0 12 22zm7-6V11a7 7 0 0 0-5.5-6.8V3a1.5 1.5 0 0 0-3 0v1.2A7 7 0 0 0 5 11v5l-2 2v1h18v-1z"/></svg>',
    hourglass: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h12v5l-4.5 5 4.5 5v5H6v-5l4.5-5L6 7zm2 2v2.2l4 4.4 4-4.4V4zm4 9.4-4 4.4V20h8v-2.2z"/></svg>',
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1 8v7h2v-7zm0-3v2h2V7z"/></svg>',
    piggy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 9.5V6l-2.6 1.5A7.6 7.6 0 0 0 12 6c-4.4 0-8 2.9-8 6.5 0 1.8.9 3.4 2.3 4.6L6 21h3l.6-2.1a10 10 0 0 0 4.8 0L15 21h3l.4-3.4a6 6 0 0 0 1.6-2.1H22v-5zM16 12a1 1 0 1 1 0-2 1 1 0 0 1 0 2z"/></svg>',
    card: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm1 2v2h16V7zm0 5v5h16v-5zm2 2h5v1.5H6z"/></svg>',
    chevL: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.4 6.4 14 5l-7 7 7 7 1.4-1.4L9.8 12z"/></svg>',
    chevR: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 6.4 10 5l7 7-7 7-1.4-1.4 5.6-5.6z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6L20.1 8.4 18.7 7z"/></svg>',
  };

  /* ---------- Raty: przełącznik „opłacona / do zapłaty” ---------- */

  const unitWord = (sub, n) => (sub.kind === 'installment'
    ? plural(n, 'rata', 'raty', 'rat')
    : plural(n, 'płatność', 'płatności', 'płatności'));

  function paidToggle(sub, n, date, withLabel) {
    const on = sub.paid.includes(n);
    const late = !on && date && date < C.today();
    const what = C.isLimited(sub)
      ? `${sub.name}: ${sub.kind === 'installment' ? 'rata' : 'płatność'} ${n} z ${sub.count}${date ? ', ' + fmt.full.format(date) : ''}`
      : `${sub.name}: termin ${date ? fmt.full.format(date) : n}`;
    return `<button type="button" class="paid-toggle${on ? ' on' : ''}${late ? ' late' : ''}${withLabel ? ' labeled' : ''}"
        data-action="toggle-paid" data-id="${esc(sub.id)}" data-n="${n}" aria-pressed="${on}"
        aria-label="${esc(what)} — opłacona" title="${on ? 'Opłacona — kliknij, aby cofnąć' : 'Kliknij, gdy zapłacisz'}">
      <span class="paid-box">${ICONS.check}</span>${withLabel ? `<span class="paid-text">${on ? 'Opłacona' : late ? 'Zaległa' : 'Do zapłaty'}</span>` : ''}
    </button>`;
  }

  function progressBar(sub) {
    const pct = sub.count ? Math.round((C.paidCount(sub) / sub.count) * 100) : 0;
    return `<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${sub.count}" aria-valuenow="${C.paidCount(sub)}"
      aria-label="Opłacone ${C.paidCount(sub)} z ${sub.count}"><span style="width:${pct}%"></span></div>`;
  }

  /* ---------- Stan ---------- */

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.error('Nie udało się odczytać', key, e);
      return fallback;
    }
  }

  let data = C.normalizeData(readJSON(LS_DATA, null));
  const sync = Object.assign(
    { repo: '', token: '', path: 'subskrypcje.json', branch: '', auto: true, sha: null, dirty: false, lastSyncAt: null, lastError: null },
    readJSON(LS_SYNC, {}),
  );
  const ui = Object.assign(
    { theme: 'auto', status: 'active', category: '', kind: '', sort: 'next', q: '', ratesCheckedAt: null },
    readJSON(LS_UI, {}),
  );
  let view = 'dashboard';
  let calMonth = new Date(C.today().getFullYear(), C.today().getMonth(), 1);
  let calSelected = C.toISODate(C.today());
  let editingId = null;
  let localRev = 0;

  function saveLocal() { localStorage.setItem(LS_DATA, JSON.stringify(data)); }
  function saveSync() { localStorage.setItem(LS_SYNC, JSON.stringify(sync)); }
  function saveUi() {
    const { q, ...persist } = ui;
    localStorage.setItem(LS_UI, JSON.stringify(persist));
  }

  // Każda zmiana danych przechodzi tędy: zapis lokalny + synchronizacja.
  function commit(mutate, message) {
    mutate(data);
    data.updatedAt = C.nowISO();
    saveLocal();
    localRev++;
    if (syncConfigured()) {
      sync.dirty = true;
      saveSync();
      scheduleSync();
    }
    render();
    if (message) toast(message);
  }

  /* ---------- Synchronizacja z GitHubem ---------- */

  let syncState = 'idle'; // idle | syncing
  let syncRunning = null;
  let syncAgain = false;
  let syncTimer = null;

  const syncConfigured = () => !!(sync.repo && sync.token && sync.path);

  function scheduleSync(delay) {
    if (!syncConfigured() || !sync.auto) { renderSyncBadge(); return; }
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => runSync(), delay == null ? 1200 : delay);
    renderSyncBadge();
  }

  function runSync(opts) {
    const manual = !!(opts && opts.manual);
    if (!syncConfigured()) return Promise.resolve();
    if (syncRunning) { syncAgain = true; return syncRunning; }
    clearTimeout(syncTimer);
    syncState = 'syncing';
    renderSyncBadge();

    syncRunning = (async () => {
      try {
        let done = false;
        for (let attempt = 0; attempt < 3 && !done; attempt++) {
          const remote = await S.readFile(sync);
          if (remote && remote.sha !== sync.sha) {
            const remoteData = C.normalizeData(remote.data);
            data = sync.dirty ? C.mergeData(data, remoteData) : remoteData;
            saveLocal();
            sync.sha = remote.sha;
            saveSync();
            render();
          }
          if (!sync.dirty && remote) { done = true; break; }
          const rev = localRev;
          try {
            sync.sha = await S.writeFile(sync, data, remote ? remote.sha : null, commitMessage());
            sync.dirty = localRev !== rev; // zmiany w trakcie zapisu → kolejna runda
            saveSync();
            done = true;
          } catch (e) {
            if (e.status === 409 || e.status === 422) continue; // ktoś zapisał w międzyczasie — spróbuj ponownie
            throw e;
          }
        }
        sync.lastSyncAt = C.nowISO();
        sync.lastError = null;
        saveSync();
        if (manual) toast('Zsynchronizowano z GitHubem');
      } catch (e) {
        console.error(e);
        sync.lastError = e.message || String(e);
        saveSync();
        if (manual) toast(sync.lastError, 'error');
      } finally {
        syncState = 'idle';
        syncRunning = null;
        renderSyncBadge();
        if (view === 'settings') renderSyncStatus();
        if (syncAgain || sync.dirty) {
          syncAgain = false;
          if (sync.dirty && !sync.lastError) scheduleSync(800);
        }
      }
    })();
    return syncRunning;
  }

  function commitMessage() {
    const n = data.subscriptions.filter(C.isRunning).length;
    const device = /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'telefon' : 'komputer';
    return `Subskrypcje: ${n} ${plural(n, 'aktywna', 'aktywne', 'aktywnych')} (${device})`;
  }

  function renderSyncBadge() {
    const b = $('#syncBadge');
    if (!syncConfigured()) {
      b.hidden = false;
      b.className = 'sync-badge local';
      b.innerHTML = '<span class="label">Tylko lokalnie</span>';
      b.title = 'Dane są tylko w tej przeglądarce. Kliknij, aby włączyć zapis w prywatnym repozytorium GitHub.';
      return;
    }
    b.hidden = false;
    let cls = 'ok';
    let label = 'Zapisano';
    let title = sync.lastSyncAt ? `Ostatnia synchronizacja: ${fmt.time.format(new Date(sync.lastSyncAt))}` : '';
    if (syncState === 'syncing') { cls = 'syncing'; label = 'Synchronizacja…'; }
    else if (sync.lastError) { cls = 'error'; label = 'Błąd synchronizacji'; title = sync.lastError; }
    else if (sync.dirty) { cls = 'pending'; label = 'Niezapisane'; title = 'Zmiany czekają na wysłanie do GitHuba.'; }
    b.className = `sync-badge ${cls}`;
    b.innerHTML = `<span class="label">${esc(label)}</span>`;
    b.title = title;
    b.setAttribute('aria-label', label + (title ? ' — ' + title : ''));
  }

  /* ---------- Kursy walut (NBP) ---------- */

  async function fetchNbpRates(manual) {
    try {
      const res = await fetch('https://api.nbp.pl/api/exchangerates/tables/a/?format=json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const [table] = await res.json();
      const rates = {};
      for (const r of table.rates) if (C.CURRENCIES.includes(r.code) && r.mid > 0) rates[r.code] = r.mid;
      ui.ratesCheckedAt = C.nowISO();
      saveUi();
      const changed = table.effectiveDate !== data.settings.ratesDate ||
        Object.keys(rates).some((k) => rates[k] !== data.settings.rates[k]);
      if (changed) {
        commit((d) => {
          d.settings.rates = Object.assign({}, d.settings.rates, rates);
          d.settings.ratesDate = table.effectiveDate;
          d.settings.updatedAt = C.nowISO();
        }, manual ? `Pobrano kursy NBP z ${table.effectiveDate}` : null);
      } else if (manual) {
        toast(`Kursy są aktualne (NBP, ${table.effectiveDate})`);
      }
    } catch (e) {
      console.warn('NBP', e);
      if (manual) toast('Nie udało się pobrać kursów NBP — możesz wpisać je ręcznie.', 'error');
    }
  }

  function maybeRefreshRates() {
    if (!data.settings.autoRates) return;
    const base = data.settings.baseCurrency;
    const needs = data.subscriptions.some((s) => s.currency !== base) || base !== 'PLN';
    if (!needs) return;
    const last = ui.ratesCheckedAt ? new Date(ui.ratesCheckedAt).getTime() : 0;
    if (Date.now() - last > 12 * 3600 * 1000) fetchNbpRates(false);
  }

  /* ---------- Toast, tooltip, potwierdzenie ---------- */

  let toastTimer = null;
  function toast(text, kind) {
    const t = $('#toast');
    t.textContent = text;
    t.className = 'toast show' + (kind === 'error' ? ' error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = 'toast'; }, kind === 'error' ? 5000 : 2600);
  }

  function confirmDialog(title, text, okLabel, danger) {
    const dlg = $('#confirmDialog');
    $('#confirmTitle').textContent = title;
    $('#confirmText').textContent = text;
    const ok = $('#confirmOk');
    ok.textContent = okLabel || 'OK';
    ok.className = 'btn ' + (danger ? 'danger' : 'primary');
    dlg.returnValue = '';
    dlg.showModal();
    return new Promise((resolve) => {
      dlg.addEventListener('close', () => resolve(dlg.returnValue === 'ok'), { once: true });
    });
  }

  const tip = $('#tooltip');
  function showTip(target, x, y) {
    tip.innerHTML = target.dataset.tip;
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let left = x + 14;
    let top = y + 14;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - 14;
    if (top + r.height > window.innerHeight - 8) top = y - r.height - 14;
    tip.style.left = Math.max(8, left) + 'px';
    tip.style.top = Math.max(8, top) + 'px';
  }
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (t) showTip(t, e.clientX, e.clientY);
    else tip.hidden = true;
  });
  document.addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });

  /* ---------- Render: ramy ---------- */

  function setView(v) {
    view = VIEWS.includes(v) ? v : 'dashboard';
    $$('.tabs a').forEach((a) => {
      if (a.dataset.view === view) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    render();
    window.scrollTo(0, 0);
  }

  function render() {
    tip.hidden = true;
    const main = $('#main');
    if (view === 'dashboard') main.innerHTML = renderDashboard();
    else if (view === 'list') { main.innerHTML = renderListShell(); renderListBody(); }
    else if (view === 'calendar') main.innerHTML = renderCalendar();
    else if (view === 'settings') { main.innerHTML = renderSettings(); renderSyncStatus(); }
    renderSyncBadge();
    updateDatalists();
  }

  function emptyState() {
    return `
      <section class="empty">
        <div class="empty-icon">${ICONS.card}</div>
        <h1>Ogarnijmy Twoje płatności</h1>
        <p>Dodaj wszystko, za co płacisz cyklicznie: streaming, chmurę, siłownię, raty za komputer, czesne, rachunki.
        Policzę, ile wydajesz miesięcznie i rocznie, ile zostało do spłaty, i przypomnę o najbliższych płatnościach.</p>
        <div class="actions">
          <button class="btn primary" data-action="add">${ICONS.plus}Dodaj pierwszą pozycję</button>
          <button class="btn" data-action="load-sample">Pokaż na przykładowych danych</button>
        </div>
      </section>`;
  }

  /* ---------- Render: Przegląd ---------- */

  function renderDashboard() {
    const subs = data.subscriptions;
    if (!subs.length) return emptyState();
    const st = data.settings;
    const t0 = C.today();
    const tot = C.totals(subs, st, t0);
    const mStart = new Date(t0.getFullYear(), t0.getMonth(), 1);
    const mEnd = new Date(t0.getFullYear(), t0.getMonth() + 1, 0);
    const monthPays = C.paymentsBetween(subs, mStart, mEnd, st);
    const monthTotal = C.sum(monthPays.map((p) => p.amount));
    // Do zapłaty: subskrypcje od dziś, raty — wszystkie nieodhaczone w tym miesiącu.
    const leftPays = monthPays.filter((p) => (p.paid === null ? p.date >= t0 : !p.paid));
    const left = C.sum(leftPays.map((p) => p.amount));
    const upcoming = C.paymentsBetween(subs, t0, C.addDays(t0, 30), st);
    const unpaidUpcoming = upcoming.filter((p) => !p.paid);
    const next = unpaidUpcoming[0];
    const monthName = fmt.monthName.format(t0);

    // Alerty
    const alerts = [];
    for (const s of subs) {
      const late = C.overdue(s, t0);
      if (!late.length) continue;
      const first = late[0];
      const unit = s.kind === 'installment' ? 'rata' : 'płatność';
      const which = C.isLimited(s) ? `${first.n} z ${s.count}, termin` : 'termin';
      alerts.push(`<div class="alert critical">${ICONS.warn}<div class="alert-text">
        ${late.length === 1
          ? `Nieopłacona ${unit} <strong>${esc(s.name)}</strong>: ${which} ${esc(fmt.day.format(first.date))} (${relDays(C.diffDays(t0, first.date))}), ${esc(money(s.amount, s.currency))}.`
          : `<strong>${esc(s.name)}</strong>: ${late.length} ${plural(late.length, 'nieopłacona', 'nieopłacone', 'nieopłaconych')} ${unitWord(s, late.length)} po terminie, najstarsza z ${esc(fmt.day.format(first.date))}. Razem ${esc(money(s.amount * late.length, s.currency))}.`}</div>
        ${late.length === 1
          ? `<button class="btn sm" data-action="toggle-paid" data-id="${esc(s.id)}" data-n="${first.n}">${ICONS.check}Zapłacone</button>`
          : `<button class="btn sm" data-action="edit" data-id="${esc(s.id)}">${s.kind === 'installment' ? 'Pokaż raty' : 'Pokaż terminy'}</button>`}</div>`);
    }
    for (const s of subs) {
      const te = C.parseDate(s.trialEnd);
      if (!te || s.status === 'cancelled') continue;
      const dd = C.diffDays(t0, te);
      if (dd >= 0 && dd <= 7) {
        alerts.push(`<div class="alert warning">${ICONS.hourglass}<div class="alert-text">
          Okres próbny <strong>${esc(s.name)}</strong> kończy się <strong>${relDays(dd)}</strong> (${fmt.day.format(te)}).
          Zdecyduj, czy zostajesz — potem ${esc(money(s.amount, s.currency))} ${esc(C.CYCLES[s.cycle].short)}.</div>
          <button class="btn sm" data-action="edit" data-id="${esc(s.id)}">Edytuj</button></div>`);
      }
    }
    const soon = unpaidUpcoming.filter((p) => C.diffDays(t0, p.date) <= st.remindDays);
    if (soon.length) {
      const items = soon.map((p) => `<strong>${esc(p.sub.name)}</strong> ${relDays(C.diffDays(t0, p.date))} (${esc(money(p.sub.amount, p.sub.currency))})`);
      alerts.push(`<div class="alert info">${ICONS.bell}<div class="alert-text">
        Najbliższe ${soon.length === 1 ? 'obciążenie' : 'obciążenia'}: ${items.join(', ')}.
        Razem ${esc(money(C.sum(soon.map((p) => p.amount))))}.</div></div>`);
    }

    const cats = C.byCategory(subs, st);
    const maxCat = cats.length ? cats[0].monthly : 1;
    const cancelled = subs.filter((s) => s.status === 'cancelled');
    const saved = C.sum(cancelled.map((s) => C.monthlyCost(s, st)));
    const paused = subs.filter((s) => s.status === 'paused');

    return `
      <div class="page-head">
        <div>
          <h1>Przegląd</h1>
          <p>${cap(fmt.dayLong.format(t0))}</p>
        </div>
      </div>

      <section class="stats" aria-label="Podsumowanie">
        <div class="stat hero">
          <div class="stat-label">Średnio miesięcznie</div>
          <div class="stat-value">${esc(money(tot.monthly))}</div>
          <div class="stat-sub">${tot.count} ${plural(tot.count, 'aktywna pozycja', 'aktywne pozycje', 'aktywnych pozycji')}${tot.installments ? ` · w tym ${tot.installments} na raty` : ''}</div>
        </div>
        <div class="stat">
          <div class="stat-label">${tot.remaining ? 'Do spłaty (raty)' : 'Rocznie'}</div>
          <div class="stat-value">${esc(money(tot.remaining || tot.yearly))}</div>
          <div class="stat-sub">${tot.remaining ? `w ciągu roku wydasz ${esc(money(tot.yearly))}` : `≈ ${esc(money(tot.yearly / 365))} dziennie`}</div>
        </div>
        <div class="stat">
          <div class="stat-label">W ${esc(locMonth(monthName))}</div>
          <div class="stat-value">${esc(money(monthTotal))}</div>
          <div class="stat-sub">${leftPays.length ? `zostało ${esc(money(left))} (${leftPays.length} ${plural(leftPays.length, 'płatność', 'płatności', 'płatności')})` : 'wszystko już zapłacone'}</div>
        </div>
        <div class="stat">
          <div class="stat-label">Następna płatność</div>
          ${next ? `
            <div class="stat-value text" title="${esc(next.sub.name)}">${esc(next.sub.name)}</div>
            <div class="stat-sub">${relDays(C.diffDays(t0, next.date))} · ${esc(money(next.sub.amount, next.sub.currency))}</div>`
          : '<div class="stat-value text">—</div><div class="stat-sub">brak w ciągu 30 dni</div>'}
        </div>
      </section>

      ${alerts.length ? `<section class="alerts">${alerts.join('')}</section>` : ''}

      ${(() => {
        const bills = renderBills(subs, t0);
        const loans = renderLoans(subs, t0);
        return bills && loans ? `<div class="grid-2">${bills}${loans}</div>` : bills + loans;
      })()}

      <div class="grid-2">
        <section class="card">
          <div class="card-head">
            <h2>Najbliższe płatności</h2>
            <span class="muted">30 dni · ${esc(money(C.sum(unpaidUpcoming.map((p) => p.amount))))}</span>
          </div>
          ${upcoming.length ? `<ul class="pay-list">${upcoming.slice(0, 12).map(payRow).join('')}</ul>
            ${upcoming.length > 12 ? `<div class="actions"><a class="btn ghost sm" href="#calendar">Zobacz wszystkie w kalendarzu</a></div>` : ''}`
          : '<p class="muted">Brak płatności w ciągu najbliższych 30 dni.</p>'}
        </section>

        <section class="card">
          <div class="card-head">
            <h2>Wydatki według kategorii</h2>
            <span class="muted">miesięcznie</span>
          </div>
          ${cats.length ? `<div class="bars">${cats.map((c) => {
            const share = tot.monthly ? Math.round((c.monthly / tot.monthly) * 100) : 0;
            const tipHtml = `<b>${esc(c.category)}</b><br>${esc(money(c.monthly))} / mies. · ${esc(money(c.monthly * 12))} / rok<br>${c.count} ${plural(c.count, 'pozycja', 'pozycje', 'pozycji')} · ${share}% wydatków`;
            return `<div class="bar-row" data-tip="${esc(tipHtml)}">
              <span class="bar-label">${esc(c.category)}</span>
              <span class="bar-track"><span class="bar-fill" style="width:${Math.max(1, (c.monthly / maxCat) * 100).toFixed(1)}%"></span></span>
              <span class="bar-value">${esc(money(c.monthly))}</span>
            </div>`;
          }).join('')}</div>` : '<p class="muted">Brak aktywnych pozycji.</p>'}
          ${(cancelled.length || paused.length) ? `<div class="chart-foot">
            ${cancelled.length ? `<span>${ICONS.piggy.replace('<svg', '<svg style="width:15px;height:15px;vertical-align:-3px;margin-right:4px"')}Anulowane oszczędzają <b>${esc(money(saved))}</b> / mies.</span>` : ''}
            ${paused.length ? `<span>Wstrzymane: ${paused.length}</span>` : ''}
          </div>` : ''}
        </section>
      </div>`;
  }

  // „W grudniu”, „W styczniu”… — miejscownik nazw miesięcy.
  function locMonth(name) {
    const map = {
      styczeń: 'styczniu', luty: 'lutym', marzec: 'marcu', kwiecień: 'kwietniu', maj: 'maju', czerwiec: 'czerwcu',
      lipiec: 'lipcu', sierpień: 'sierpniu', wrzesień: 'wrześniu', październik: 'październiku', listopad: 'listopadzie', grudzień: 'grudniu',
    };
    return map[name] || name;
  }

  // Karta „Opłaty stałe”: terminy z bieżącego miesiąca (i zaległe) z przełącznikiem „opłacona”.
  function renderBills(subs, t0) {
    const bills = subs.filter((s) => s.kind === 'bill' && !C.isLimited(s) && s.status === 'active');
    if (!bills.length) return '';
    const mStart = new Date(t0.getFullYear(), t0.getMonth(), 1);
    const mEnd = new Date(t0.getFullYear(), t0.getMonth() + 1, 0);
    const rows = [];
    let inMonth = 0;
    let paidInMonth = 0;
    for (const s of bills) {
      const items = [...C.overdue(s, mStart), ...C.numberedBetween(s, mStart, mEnd)];
      for (const x of items) {
        if (x.date >= mStart) { inMonth++; if (s.paid.includes(x.n)) paidInMonth++; }
        rows.push({ s, ...x });
      }
      if (!items.length) {
        // Nic w tym miesiącu (np. opłata co kwartał) — pokaż najbliższy termin.
        const nx = C.nextPayment(s, t0);
        const hit = nx && C.numberedBetween(s, nx, nx)[0];
        if (hit) rows.push({ s, ...hit, ahead: true });
      }
    }
    rows.sort((a, b) => a.date - b.date || a.s.name.localeCompare(b.s.name, 'pl'));
    const html = rows.map(({ s, date, n, ahead }) => {
      const paid = s.paid.includes(n);
      const dd = C.diffDays(t0, date);
      const late = !paid && dd < 0;
      const cls = paid ? 'paid' : late ? 'late' : dd <= data.settings.remindDays ? 'soon' : '';
      const when = paid ? `opłacona · termin ${esc(dateWithYear(date))}`
        : late ? `zaległa · termin ${esc(dateWithYear(date))} (${relDays(dd)})`
        : `${ahead ? 'następny termin' : 'termin'} ${esc(dateWithYear(date))} · ${relDays(dd)}`;
      return `<li class="bill-row${paid ? ' is-paid' : ''}" data-action="edit" data-id="${esc(s.id)}" tabindex="0" role="button">
        <span class="dot k${s.color}"></span>
        <span style="min-width:0"><div class="pay-name">${esc(s.name)}</div><div class="pay-when ${cls}">${when}</div></span>
        <span class="pay-amount">${esc(money(s.amount, s.currency))}</span>
        ${paidToggle(s, n, date, true)}
      </li>`;
    });
    return `<section class="card bills-card">
      <div class="card-head">
        <h2>Opłaty stałe</h2>
        <span class="muted">${inMonth ? `w ${esc(locMonth(fmt.monthName.format(t0)))}: opłacone ${paidInMonth} z ${inMonth}` : ''}</span>
      </div>
      <ul class="pay-list">${html.join('')}</ul>
    </section>`;
  }

  // Karta „Raty i spłaty”: postęp każdej pozycji z ograniczoną liczbą płatności.
  function renderLoans(subs, t0) {
    const loans = subs.filter((s) => C.isLimited(s) && s.status !== 'cancelled');
    if (!loans.length) return '';
    const running = loans.filter((s) => !C.isFinished(s));
    const done = loans.length - running.length;
    const st = data.settings;
    const endOf = (s) => (C.lastPayment(s) || t0).getTime();
    const items = running.sort((a, b) => endOf(a) - endOf(b)).map((s) => {
      const paid = C.paidCount(s);
      const last = C.lastPayment(s);
      const nextRow = C.schedule(s).find((r) => !r.paid);
      const left = C.remainingAmount(s, st);
      return `<div class="loan k${s.color}${s.status === 'paused' ? ' inactive' : ''}">
        <button type="button" class="loan-main" data-action="edit" data-id="${esc(s.id)}" aria-label="Edytuj ${esc(s.name)}">
          <span class="loan-top"><span class="dot"></span><span class="loan-name">${esc(s.name)}</span>
            <span class="loan-left">zostało ${esc(money(left))}</span></span>
          ${progressBar(s)}
          <span class="loan-meta"><span>Opłacone <b>${paid} z ${s.count}</b> ${unitWord(s, s.count)}</span>
            <span>${last ? `koniec: ${esc(fmt.monthYear.format(last))}` : ''}</span></span>
        </button>
        ${nextRow ? `<div class="loan-next">
          <span>${nextRow.date < t0 ? '<b class="late-text">Zaległa</b>' : 'Następna'}: ${s.kind === 'installment' ? 'rata' : 'płatność'} ${nextRow.n} · ${esc(dateWithYear(nextRow.date))} · ${esc(money(s.amount, s.currency))}</span>
          ${paidToggle(s, nextRow.n, nextRow.date, true)}
        </div>` : ''}
      </div>`;
    });
    return `<section class="card loans-card">
      <div class="card-head">
        <h2>Raty i spłaty</h2>
        <span class="muted">${running.length ? `do spłaty ${esc(money(C.sum(running.map((s) => C.remainingAmount(s, st)))))}` : ''}${done ? `${running.length ? ' · ' : ''}spłacone: ${done}` : ''}</span>
      </div>
      ${items.length ? `<div class="loans">${items.join('')}</div>` : `<p class="muted">Wszystko spłacone. 🎉</p>`}
    </section>`;
  }

  function payRow(p) {
    const t0 = C.today();
    const dd = C.diffDays(t0, p.date);
    const tracked = p.paid !== null;
    const cls = p.paid ? 'paid' : dd === 0 ? 'today' : dd <= data.settings.remindDays ? 'soon' : '';
    const foreign = p.sub.currency !== data.settings.baseCurrency;
    const limited = C.isLimited(p.sub);
    const when = [
      p.paid ? 'opłacona' : tracked && !limited ? `termin ${relDays(dd)}` : relDays(dd),
      limited ? `${p.sub.kind === 'installment' ? 'rata' : 'płatność'} ${p.n}/${p.sub.count}${p.last ? ' (ostatnia)' : ''}` : '',
      !limited && p.sub.paymentMethod ? esc(p.sub.paymentMethod) : '',
    ].filter(Boolean).join(' · ');
    return `<li class="pay-row${tracked ? ' tracked' : ''}${p.paid ? ' is-paid' : ''}" data-action="edit" data-id="${esc(p.sub.id)}" tabindex="0" role="button">
      <span class="pay-date"><b>${p.date.getDate()}</b><span>${esc(fmt.weekdayShort.format(p.date).replace('.', ''))}</span></span>
      <span class="dot k${p.sub.color}"></span>
      <span style="min-width:0">
        <div class="pay-name">${esc(p.sub.name)}</div>
        <div class="pay-when ${cls}">${when}</div>
      </span>
      <span class="pay-amount">${esc(money(p.sub.amount, p.sub.currency))}${foreign ? `<small>≈ ${esc(money(p.amount))}</small>` : ''}</span>
      ${tracked ? paidToggle(p.sub, p.n, p.date, false) : ''}
    </li>`;
  }

  /* ---------- Render: Lista ---------- */

  function renderListShell() {
    if (!data.subscriptions.length) return emptyState();
    const counts = { active: 0, paused: 0, cancelled: 0 };
    data.subscriptions.forEach((s) => { counts[s.status]++; });
    const cats = [...new Set(data.subscriptions.map((s) => s.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pl'));
    const seg = [['active', 'Aktywne'], ['paused', 'Wstrzymane'], ['cancelled', 'Anulowane'], ['all', 'Wszystkie']];
    return `
      <div class="page-head">
        <div><h1>Lista płatności</h1><p>Kliknij pozycję, aby ją edytować.</p></div>
      </div>
      <div class="toolbar">
        <label class="search">${ICONS.search}<input type="search" id="q" placeholder="Szukaj po nazwie, kategorii, notatce…" value="${esc(ui.q)}" aria-label="Szukaj"></label>
        <select id="kindFilter" aria-label="Rodzaj">
          <option value="">Wszystkie rodzaje</option>
          ${[['subscription', 'Subskrypcje'], ['installment', 'Raty'], ['bill', 'Opłaty stałe']]
            .map(([v, l]) => `<option value="${v}" ${ui.kind === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
        <select id="catFilter" aria-label="Kategoria">
          <option value="">Wszystkie kategorie</option>
          ${cats.map((c) => `<option ${c === ui.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}
        </select>
        <select id="sortBy" aria-label="Sortowanie">
          ${[['next', 'Najbliższa płatność'], ['cost', 'Najdroższe'], ['name', 'Nazwa A–Z'], ['new', 'Ostatnio dodane']]
            .map(([v, l]) => `<option value="${v}" ${ui.sort === v ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
        <div class="seg" role="group" aria-label="Status">
          ${seg.map(([v, l]) => `<button type="button" data-action="status-filter" data-value="${v}" aria-pressed="${ui.status === v}">${l}<span class="count">${v === 'all' ? data.subscriptions.length : counts[v]}</span></button>`).join('')}
        </div>
      </div>
      <section class="card sub-list" id="listBody"></section>`;
  }

  function filteredSubs() {
    const st = data.settings;
    const q = ui.q.trim().toLocaleLowerCase('pl');
    let list = data.subscriptions.filter((s) =>
      (ui.status === 'all' || s.status === ui.status) &&
      (!ui.kind || s.kind === ui.kind) &&
      (!ui.category || s.category === ui.category) &&
      (!q || [s.name, s.category, s.paymentMethod, s.notes].join(' ').toLocaleLowerCase('pl').includes(q)));
    const t0 = C.today();
    const nextOf = (s) => { const d = C.nextPayment(s, t0); return d ? d.getTime() : Infinity; };
    const sorters = {
      next: (a, b) => nextOf(a) - nextOf(b) || a.name.localeCompare(b.name, 'pl'),
      cost: (a, b) => C.monthlyCost(b, st) - C.monthlyCost(a, st),
      name: (a, b) => a.name.localeCompare(b.name, 'pl'),
      new: (a, b) => (a.createdAt < b.createdAt ? 1 : -1),
    };
    list = list.slice().sort(sorters[ui.sort] || sorters.next);
    return list;
  }

  /*
   * Bieżący termin odhaczanej pozycji (do przełącznika na liście): najstarszy zaległy,
   * a jeśli nie ma — termin z tego miesiąca (także już opłacony, żeby było widać „Opłacona”),
   * a jeśli w tym miesiącu nic nie przypada — najbliższy nieopłacony.
   */
  function currentTerm(s, t0) {
    if (!C.isTracked(s) || s.status !== 'active' || C.isFinished(s)) return null;
    const late = C.overdue(s, t0);
    if (late.length) return late[0];
    const inMonth = C.numberedBetween(s, new Date(t0.getFullYear(), t0.getMonth(), 1), new Date(t0.getFullYear(), t0.getMonth() + 1, 0));
    if (inMonth.length) return inMonth.find((x) => !s.paid.includes(x.n)) || inMonth[inMonth.length - 1];
    const nx = C.nextPayment(s, t0);
    return nx ? C.numberedBetween(s, nx, nx)[0] : null;
  }

  function termRow(s, t0) {
    const term = currentTerm(s, t0);
    if (!term) return '';
    const paid = s.paid.includes(term.n);
    const dd = C.diffDays(t0, term.date);
    const label = C.isLimited(s)
      ? `${s.kind === 'installment' ? 'rata' : 'płatność'} ${term.n} z ${s.count} · ${esc(dateWithYear(term.date))}`
      : `${esc(cap(fmt.monthName.format(term.date)))} · termin ${esc(dateWithYear(term.date))}`;
    const rel = paid ? '' : dd < 0 ? ` (${relDays(dd)})` : ` · ${relDays(dd)}`;
    return `<div class="row-pay">${paidToggle(s, term.n, term.date, true)}<span class="row-pay-text${!paid && dd < 0 ? ' late-text' : ''}">${label}${rel}</span></div>`;
  }

  function renderListBody() {
    const body = $('#listBody');
    if (!body) return;
    const st = data.settings;
    const list = filteredSubs();
    const t0 = C.today();
    if (!list.length) {
      body.innerHTML = `<div class="no-results">Nic nie pasuje do filtrów.</div>`;
      return;
    }
    const rows = list.map((s) => {
      const next = C.nextPayment(s, t0);
      const foreign = s.currency !== st.baseCurrency;
      const monthly = C.monthlyCost(s, st);
      const limited = C.isLimited(s);
      const finished = C.isFinished(s);
      const late = C.overdue(s, t0).length;
      const badges = [];
      if (s.kind === 'installment') badges.push('<span class="badge kind">raty</span>');
      if (s.kind === 'bill') badges.push('<span class="badge kind">opłata</span>');
      if (s.status === 'paused') badges.push('<span class="badge">Wstrzymana</span>');
      if (s.status === 'cancelled') badges.push('<span class="badge cancelled">Anulowana</span>');
      if (finished) badges.push(`<span class="badge good">${ICONS.check}Spłacone</span>`);
      else if (late) badges.push(`<span class="badge cancelled">zaległe: ${late}</span>`);
      const te = C.parseDate(s.trialEnd);
      if (te && C.diffDays(t0, te) >= 0 && s.status !== 'cancelled') badges.push(`<span class="badge trial">próbny do ${esc(fmt.day.format(te))}</span>`);
      const meta = [limited ? `opłacone ${C.paidCount(s)}/${s.count}` : '', s.category, s.paymentMethod].filter(Boolean).map(esc).join(' · ');
      const nextTxt = next ? `${esc(dateWithYear(next))}` : '—';
      const nextRel = next ? relDays(C.diffDays(t0, next))
        : finished ? 'spłacone'
        : (s.status === 'active' ? '' : esc(C.STATUSES[s.status].toLowerCase()));
      const amountSub = limited
        ? (finished ? 'spłacone' : `zostało ${esc(money(C.remainingAmount(s, st)))}`)
        : (s.cycle === 'monthly' && !foreign ? esc(C.CYCLES[s.cycle].short) : `≈ ${esc(money(monthly))} / mies.`);
      return `<div class="sub-row k${s.color} ${s.status !== 'active' || finished ? 'inactive' : ''}" data-action="edit" data-id="${esc(s.id)}" tabindex="0" role="button" aria-label="Edytuj ${esc(s.name)}">
        <span class="sub-stripe"></span>
        <span style="min-width:0">
          <span class="sub-title"><span class="sub-name">${esc(s.name)}</span>${badges.join('')}
            ${s.url ? `<a class="sub-link" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" title="Otwórz stronę konta" data-stop>${ICONS.link}</a>` : ''}</span>
          <div class="sub-meta">${meta || '&nbsp;'}<span class="next-inline">${next ? `${meta ? ' · ' : ''}${nextRel}` : ''}</span></div>
          ${limited && !finished ? progressBar(s) : ''}
          ${termRow(s, t0)}
        </span>
        <span class="sub-cycle">${esc(C.CYCLES[s.cycle].label)}${limited ? `<br>${s.count} ${unitWord(s, s.count)}` : ''}</span>
        <span class="sub-next"><span>${nextTxt}</span><small>${nextRel}</small></span>
        <span class="sub-amount"><strong>${esc(money(s.amount, s.currency))}</strong><small>${amountSub}</small></span>
      </div>`;
    });
    const running = list.filter(C.isRunning);
    const m = C.sum(running.map((s) => C.monthlyCost(s, st)));
    const y = C.sum(running.map((s) => C.yearlyCost(s, st, t0)));
    body.innerHTML = rows.join('') + `
      <div class="list-foot">
        <span>${list.length} ${plural(list.length, 'pozycja', 'pozycje', 'pozycji')}${running.length !== list.length ? ` (aktywnych: ${running.length})` : ''}</span>
        <span>Razem: <b>${esc(money(m))}</b> / mies. · <b>${esc(money(y))}</b> w ciągu roku</span>
      </div>`;
  }

  /* ---------- Render: Kalendarz ---------- */

  function renderCalendar() {
    const st = data.settings;
    const y = calMonth.getFullYear();
    const m = calMonth.getMonth();
    const first = new Date(y, m, 1);
    const last = new Date(y, m + 1, 0);
    const offset = (first.getDay() + 6) % 7; // poniedziałek = 0
    const gridStart = C.addDays(first, -offset);
    const cells = Math.ceil((offset + last.getDate()) / 7) * 7;
    const gridEnd = C.addDays(gridStart, cells - 1);
    const pays = C.paymentsBetween(data.subscriptions, gridStart, gridEnd, st);
    const byDay = new Map();
    for (const p of pays) {
      const k = C.toISODate(p.date);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(p);
    }
    const inMonth = pays.filter((p) => p.date >= first && p.date <= last);
    const total = C.sum(inMonth.map((p) => p.amount));
    const todayIso = C.toISODate(C.today());
    const dows = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];

    let grid = dows.map((d) => `<div class="cal-dow">${d}</div>`).join('');
    for (let i = 0; i < cells; i++) {
      const d = C.addDays(gridStart, i);
      const iso = C.toISODate(d);
      const list = byDay.get(iso) || [];
      const out = d.getMonth() !== m;
      const dayTotal = C.sum(list.map((p) => p.amount));
      const chips = list.slice(0, 3).map((p) => `<span class="chip k${p.sub.color}${p.paid ? ' paid' : ''}"><span class="dot"></span><span class="chip-name">${p.paid ? '✓ ' : ''}${esc(p.sub.name)}</span></span>`).join('');
      const state = (p) => (p.paid === true ? ' ✓ opłacona'
        : p.paid === false ? (C.isLimited(p.sub) ? ` (rata ${p.n}/${p.sub.count}, do zapłaty)` : ' (do zapłaty)') : '');
      const tipHtml = list.length
        ? `<b>${esc(cap(fmt.dayLong.format(d)))}</b><br>` + list.map((p) => `${esc(p.sub.name)}: ${esc(money(p.sub.amount, p.sub.currency))}${state(p)}`).join('<br>') + (list.length > 1 ? `<br><b>Razem: ${esc(money(dayTotal))}</b>` : '')
        : '';
      grid += `<button type="button" class="cal-day ${out ? 'out' : ''} ${iso === todayIso ? 'today' : ''} ${iso === calSelected ? 'selected' : ''}"
          data-action="pick-day" data-date="${iso}" ${tipHtml ? `data-tip="${esc(tipHtml)}"` : ''}
          aria-label="${esc(fmt.dayLong.format(d))}${list.length ? `, ${list.length} ${plural(list.length, 'płatność', 'płatności', 'płatności')}, ${esc(money(dayTotal))}` : ''}">
        <span class="cal-num">${d.getDate()}</span>
        ${chips}${list.length > 3 ? `<span class="chip-more">+${list.length - 3} więcej</span>` : ''}
        ${list.length ? `<span class="cal-dots">${list.slice(0, 4).map((p) => `<span class="dot k${p.sub.color}"></span>`).join('')}</span>` : ''}
        ${list.length ? `<span class="cal-total">${esc(money(dayTotal))}</span>` : ''}
      </button>`;
    }

    const sel = C.parseDate(calSelected);
    const selList = byDay.get(calSelected) || [];
    const detail = sel && sel >= gridStart && sel <= gridEnd ? `
      <section class="card day-detail">
        <div class="card-head"><h2>${esc(cap(fmt.dayLong.format(sel)))}</h2>
          <span class="muted">${selList.length ? esc(money(C.sum(selList.map((p) => p.amount)))) : ''}</span></div>
        ${selList.length ? `<ul class="pay-list">${selList.map(payRow).join('')}</ul>` : '<p class="muted">Brak płatności tego dnia.</p>'}
      </section>` : '';

    return `
      <div class="cal-head">
        <button class="icon-btn" data-action="cal-prev" aria-label="Poprzedni miesiąc">${ICONS.chevL}</button>
        <h2>${esc(cap(fmt.monthYear.format(first)))}</h2>
        <button class="icon-btn" data-action="cal-next" aria-label="Następny miesiąc">${ICONS.chevR}</button>
        <button class="btn sm" data-action="cal-today">Dziś</button>
        <div class="cal-sum">Suma w miesiącu: <b>${esc(money(total))}</b><br>${inMonth.length} ${plural(inMonth.length, 'płatność', 'płatności', 'płatności')}</div>
      </div>
      <div class="cal-grid">${grid}</div>
      ${detail}`;
  }

  /* ---------- Render: Ustawienia ---------- */

  function renderSettings() {
    const st = data.settings;
    const used = new Set(data.subscriptions.map((s) => s.currency));
    const shownRates = C.CURRENCIES.filter((c) => c !== 'PLN' && (used.has(c) || ['EUR', 'USD', 'GBP'].includes(c) || st.baseCurrency === c));
    return `
      <div class="page-head"><div><h1>Ustawienia</h1><p>Wszystko zapisuje się automatycznie.</p></div></div>
      <div class="settings">

        <section class="card">
          <div class="card-head"><h2>Zapis w prywatnym repozytorium GitHub</h2></div>
          <p class="lead">Dane trzymane są w tej przeglądarce. Po podłączeniu GitHuba zapisują się też w pliku
          <code>${esc(sync.path || 'subskrypcje.json')}</code> w Twoim <b>prywatnym</b> repozytorium — dzięki temu masz je na
          telefonie i komputerze, z historią zmian. Token zostaje tylko na tym urządzeniu i jest wysyłany wyłącznie do api.github.com.</p>
          <details class="help" ${syncConfigured() ? '' : 'open'}>
            <summary>Jak to ustawić (2 minuty)</summary>
            <ol class="steps">
              <li>Utwórz na GitHubie <b>prywatne</b> repozytorium na dane, np. <code>subskrypcje-dane</code> (zaznacz „Add a README”).</li>
              <li>Wejdź w <b>Settings → Developer settings → Fine-grained tokens → Generate new token</b>.</li>
              <li>W „Repository access” wybierz <b>Only select repositories</b> → to repozytorium z danymi.</li>
              <li>W „Permissions → Repository permissions” ustaw <b>Contents: Read and write</b>. Wygeneruj token i wklej go poniżej.</li>
              <li>Na drugim urządzeniu wpisz to samo repozytorium i token (możesz wygenerować osobny) — dane się połączą.</li>
            </ol>
          </details>
          <form id="syncForm" class="fields" autocomplete="off">
            <label class="field"><span>Repozytorium (właściciel/nazwa)</span>
              <input name="repo" placeholder="twoj-login/subskrypcje-dane" value="${esc(sync.repo)}" required spellcheck="false"></label>
            <label class="field"><span>Token dostępu</span>
              <input name="token" type="password" placeholder="github_pat_…" value="${esc(sync.token)}" required spellcheck="false" autocomplete="off"></label>
            <label class="field"><span>Plik z danymi</span>
              <input name="path" placeholder="subskrypcje.json" value="${esc(sync.path)}" spellcheck="false"></label>
            <label class="field"><span>Gałąź (opcjonalnie)</span>
              <input name="branch" placeholder="domyślna" value="${esc(sync.branch)}" spellcheck="false"></label>
          </form>
          <div class="actions">
            <button class="btn primary" data-action="sync-connect">${syncConfigured() ? 'Zapisz i synchronizuj' : 'Połącz i synchronizuj'}</button>
            ${syncConfigured() ? `<button class="btn" data-action="sync-now">Synchronizuj teraz</button>
              <button class="btn danger-ghost" data-action="sync-disconnect">Odłącz</button>` : ''}
            <span class="spacer"></span>
            <label class="check"><input type="checkbox" id="syncAuto" ${sync.auto ? 'checked' : ''}> Synchronizuj automatycznie</label>
          </div>
          <div id="syncStatus" class="status-line"></div>
        </section>

        <section class="card">
          <div class="card-head"><h2>Waluty</h2></div>
          <div class="fields">
            <label class="field"><span>Waluta podsumowań</span>
              <select data-setting="baseCurrency">${C.CURRENCIES.map((c) => `<option ${c === st.baseCurrency ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
            <label class="check" style="align-self:end;min-height:40px"><input type="checkbox" data-setting="autoRates" ${st.autoRates ? 'checked' : ''}> Aktualizuj kursy z NBP automatycznie</label>
          </div>
          <div class="rates">
            ${shownRates.map((c) => `<label class="rate"><span>${c}</span><input inputmode="decimal" data-rate="${c}" value="${String(C.rateOf(c, st)).replace('.', ',')}" aria-label="Kurs ${c} w PLN"><small class="muted">zł</small></label>`).join('')}
          </div>
          <div class="actions">
            <button class="btn" data-action="nbp">Pobierz kursy NBP</button>
            <span class="muted small">${st.ratesDate ? `Kursy średnie NBP z ${esc(st.ratesDate)}` : 'Kursy przybliżone — kliknij, aby pobrać aktualne z NBP.'}</span>
          </div>
        </section>

        <section class="card">
          <div class="card-head"><h2>Przypomnienia i kalendarz</h2></div>
          <p class="lead">Pobierz plik kalendarza i zaimportuj go do Kalendarza Google, iPhone’a lub Outlooka — każda płatność
          pojawi się jako wydarzenie cykliczne z przypomnieniem. Po dodaniu lub zmianie subskrypcji pobierz plik ponownie.</p>
          <div class="fields">
            <label class="field"><span>Przypominaj (dni przed płatnością)</span>
              <input type="number" min="0" max="30" data-setting="remindDays" value="${st.remindDays}"></label>
            <label class="field"><span>Motyw</span>
              <select id="themeSel">
                ${[['auto', 'Jak w systemie'], ['light', 'Jasny'], ['dark', 'Ciemny']].map(([v, l]) => `<option value="${v}" ${ui.theme === v ? 'selected' : ''}>${l}</option>`).join('')}
              </select></label>
          </div>
          <div class="actions"><button class="btn" data-action="export-ics">Pobierz kalendarz (.ics)</button></div>
        </section>

        <section class="card">
          <div class="card-head"><h2>Kopia zapasowa</h2></div>
          <p class="lead">Eksport zapisuje wszystkie subskrypcje i ustawienia do pliku JSON (bez tokenu GitHuba).</p>
          <div class="actions">
            <button class="btn" data-action="export-json">Eksportuj JSON</button>
            <button class="btn" data-action="import-json">Importuj JSON…</button>
            <button class="btn" data-action="export-csv">Eksportuj CSV (Excel)</button>
          </div>
        </section>

        <section class="card danger-zone">
          <div class="card-head"><h2>Strefa niebezpieczna</h2></div>
          <p class="lead">Usuwa dane z tej przeglądarki. Jeśli GitHub jest podłączony, plik w repozytorium zostaje (historia też).</p>
          <div class="actions"><button class="btn danger-ghost" data-action="wipe">Usuń dane z tej przeglądarki</button></div>
        </section>
      </div>`;
  }

  function renderSyncStatus() {
    const el = $('#syncStatus');
    if (!el) return;
    if (!syncConfigured()) { el.className = 'status-line'; el.textContent = 'Niepodłączone — dane są tylko w tej przeglądarce.'; return; }
    if (syncState === 'syncing') { el.className = 'status-line'; el.textContent = 'Synchronizacja…'; return; }
    if (sync.lastError) { el.className = 'status-line error'; el.textContent = '⚠ ' + sync.lastError; return; }
    el.className = 'status-line ok';
    el.textContent = `✓ Połączono z ${sync.repo}` + (sync.lastSyncAt ? ` · ostatnio ${fmt.time.format(new Date(sync.lastSyncAt))}` : '');
  }

  /* ---------- Formularz subskrypcji ---------- */

  const dlg = $('#subDialog');
  const form = $('#subForm');

  const KIND_UI = {
    subscription: {
      name: 'np. Netflix', amount: 'Kwota *', date: 'Data płatności *',
      dateHint: 'Najbliższa lub pierwsza — kolejne wyliczę sam.',
      count: 'Liczba płatności', countHint: 'Puste = bez końca. Jeśli wpiszesz liczbę, podaj datę pierwszej płatności.',
      url: 'Link do konta / anulowania', trial: true,
    },
    installment: {
      name: 'np. Laptop, czesne za semestr', amount: 'Kwota raty *', date: 'Data pierwszej raty *',
      dateHint: 'Kolejne raty wyliczę sam.', count: 'Liczba rat *', countHint: 'Ile rat łącznie, np. 10 albo 24.',
      url: 'Link (sklep, bank, uczelnia)', trial: false,
    },
    bill: {
      name: 'np. Mieszkanie, prąd, internet', amount: 'Kwota *', date: 'Termin płatności *',
      dateHint: 'Do kiedy trzeba zapłacić, np. 16. dnia miesiąca. Kolejne terminy wyliczę sam, a gdy zapłacisz (nawet wcześniej), odhaczysz to przełącznikiem.',
      count: 'Liczba płatności', countHint: 'Puste = bez końca. Jeśli wpiszesz liczbę, podaj termin pierwszej płatności.',
      url: 'Link (np. do konta u dostawcy)', trial: false,
    },
  };

  const formKind = () => { const r = form.querySelector('input[name="kind"]:checked'); return r ? r.value : 'subscription'; };

  function updateKindUI() {
    const k = KIND_UI[formKind()];
    form.name.placeholder = k.name;
    $('#amountLabel').textContent = k.amount;
    $('#dateLabel').textContent = k.date;
    $('#dateHint').textContent = k.dateHint;
    $('#countLabel').textContent = k.count;
    $('#countHint').textContent = k.countHint;
    $('#urlLabel').textContent = k.url;
    form.count.required = formKind() === 'installment';
    form.count.placeholder = formKind() === 'installment' ? 'np. 12' : 'bez końca';
    $('#trialField').hidden = !k.trial;
    updateSummary();
  }

  // „Razem 20 × 249 zł = 4980 zł · ostatnia rata 18 lipca 2027” pod polami formularza.
  function updateSummary() {
    const el = $('#formSummary');
    const count = parseInt(form.count.value, 10);
    const amount = C.parseAmount(form.amount.value);
    const sub = editingId && data.subscriptions.find((s) => s.id === editingId);
    const stale = sub && C.isTracked(sub) &&
      ((sub.count || 0) !== (count > 0 ? count : 0) || sub.date !== form.date.value || sub.cycle !== form.cycle.value);
    $('#scheduleBox').classList.toggle('stale', !!stale);
    if (!(count > 0 && count <= C.MAX_COUNT) || !C.parseDate(form.date.value)) { el.hidden = true; return; }
    const draft = { count, date: form.date.value, cycle: form.cycle.value, status: 'active' };
    const last = C.lastPayment(draft);
    const unit = formKind() === 'installment' ? 'ostatnia rata' : 'ostatnia płatność';
    el.innerHTML = (Number.isFinite(amount)
      ? `Razem: ${count} × ${esc(money(amount, form.currency.value))} = <b>${esc(money(amount * count, form.currency.value))}</b> · `
      : '') + `${unit}: <b>${esc(fmt.full.format(last))}</b>`;
    el.hidden = false;
  }

  // Harmonogram w oknie edycji: wszystkie raty albo — dla opłat bez końca — terminy od 3 mies. wstecz do 6 mies. naprzód.
  function renderSchedule() {
    const box = $('#scheduleBox');
    const sub = editingId && data.subscriptions.find((s) => s.id === editingId);
    if (!sub || !C.isTracked(sub)) { box.hidden = true; return; }
    const t0 = C.today();
    const limited = C.isLimited(sub);
    const late = C.overdue(sub, t0);
    let rows;
    if (limited) {
      rows = C.schedule(sub);
      $('#scheduleTitle').textContent = sub.kind === 'installment' ? 'Harmonogram rat' : 'Harmonogram płatności';
      $('#scheduleSum').innerHTML = `Opłacone <b>${C.paidCount(sub)} z ${sub.count}</b> · zostało ${esc(money(C.remainingAmount(sub, data.settings)))}`;
      $('#scheduleProgress').outerHTML = progressBar(sub).replace('class="progress"', 'class="progress" id="scheduleProgress"');
    } else {
      const base = C.parseDate(sub.date);
      const back = C.addMonthsClamped(t0, -3);
      const from = back > base ? back : base;
      const win = C.numberedBetween({ ...sub, status: 'active' }, from, C.addMonthsClamped(t0, 6));
      rows = [...late.filter((x) => x.date < from), ...win].map((x) => ({ ...x, paid: sub.paid.includes(x.n) }));
      $('#scheduleTitle').textContent = 'Terminy płatności';
      $('#scheduleSum').innerHTML = late.length
        ? `<span class="late-text">Po terminie: <b>${late.length}</b> · ${esc(money(sub.amount * late.length, sub.currency))}</span>`
        : 'Wszystko opłacone na bieżąco';
      $('#scheduleProgress').hidden = true;
    }
    $('#scheduleList').innerHTML = rows.map((r) => {
      const isLate = !r.paid && r.date < t0;
      const rel = r.paid ? '' : isLate ? `zaległa · ${relDays(C.diffDays(t0, r.date))}` : relDays(C.diffDays(t0, r.date));
      return `<li class="sched-row${r.paid ? ' paid' : ''}${isLate ? ' late' : ''}">
        <span class="sched-n${limited ? '' : ' wide'}">${limited ? r.n : esc(fmt.monthShort.format(r.date))}</span>
        <span class="sched-date">${esc(fmt.full.format(r.date))}${rel ? `<small>${rel}</small>` : ''}</span>
        <span class="sched-amount">${esc(money(sub.amount, sub.currency))}</span>
        ${paidToggle(sub, r.n, r.date, true)}
      </li>`;
    }).join('') + (late.length > 1
      ? `<li class="sched-actions"><button type="button" class="btn sm" data-action="pay-overdue">${ICONS.check}Oznacz ${late.length} zaległe jako opłacone</button></li>`
      : '');
    box.hidden = false;
  }

  function initForm() {
    $('#kindRow').innerHTML = Object.entries(C.KINDS).map(([k, v]) =>
      `<label class="kind-opt"><input type="radio" name="kind" value="${k}"><span>${v}</span></label>`).join('');
    form.currency.innerHTML = C.CURRENCIES.map((c) => `<option>${c}</option>`).join('');
    form.cycle.innerHTML = Object.entries(C.CYCLES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
    form.status.innerHTML = Object.entries(C.STATUSES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
    $('#swatchRow').innerHTML = Array.from({ length: C.COLOR_COUNT }, (_, i) =>
      `<label class="swatch k${i}"><input type="radio" name="color" value="${i}" aria-label="Kolor ${i + 1}"><span></span></label>`).join('');
  }

  function updateDatalists() {
    const cats = new Set(C.DEFAULT_CATEGORIES);
    const methods = new Set();
    data.subscriptions.forEach((s) => { if (s.category) cats.add(s.category); if (s.paymentMethod) methods.add(s.paymentMethod); });
    $('#categoryList').innerHTML = [...cats].map((c) => `<option value="${esc(c)}">`).join('');
    $('#methodList').innerHTML = [...methods].map((c) => `<option value="${esc(c)}">`).join('');
  }

  function openForm(id) {
    const sub = id ? data.subscriptions.find((s) => s.id === id) : null;
    editingId = sub ? sub.id : null;
    form.reset();
    $('#formError').hidden = true;
    $$('[aria-invalid]', form).forEach((el) => el.removeAttribute('aria-invalid'));
    $('#subDialogTitle').textContent = sub ? 'Edytuj pozycję' : 'Nowa pozycja';
    $('#deleteBtn').hidden = !sub;
    const s = sub || {
      kind: 'subscription', count: 0,
      name: '', amount: '', currency: data.settings.baseCurrency, cycle: 'monthly', date: C.toISODate(C.today()),
      category: '', paymentMethod: '', status: 'active', trialEnd: '', url: '', notes: '',
      color: data.subscriptions.length % C.COLOR_COUNT,
    };
    const kindRadio = form.querySelector(`input[name="kind"][value="${s.kind || 'subscription'}"]`);
    if (kindRadio) kindRadio.checked = true;
    form.count.value = s.count > 0 ? String(s.count) : '';
    form.name.value = s.name;
    form.amount.value = s.amount === '' ? '' : String(s.amount).replace('.', ',');
    form.currency.value = s.currency;
    form.cycle.value = s.cycle;
    form.date.value = s.date;
    form.category.value = s.category;
    form.paymentMethod.value = s.paymentMethod;
    form.status.value = s.status;
    form.trialEnd.value = s.trialEnd;
    form.url.value = s.url;
    form.notes.value = s.notes;
    const radio = form.querySelector(`input[name="color"][value="${s.color}"]`);
    if (radio) radio.checked = true;
    updateKindUI();
    renderSchedule();
    dlg.showModal();
    if (!sub) form.name.focus();
    // Przewiń harmonogram tak, by widać było ostatnią opłaconą i pierwszą nieopłaconą ratę.
    const list = $('#scheduleList');
    const firstOpen = $('.sched-row:not(.paid)', list);
    if (sub && firstOpen) {
      const prev = firstOpen.previousElementSibling;
      const anchor = prev && prev.classList.contains('sched-row') ? prev : firstOpen;
      list.scrollTop += anchor.getBoundingClientRect().top - list.getBoundingClientRect().top;
    }
  }

  function formError(msg, field) {
    const e = $('#formError');
    e.textContent = msg;
    e.hidden = false;
    if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    $$('[aria-invalid]', form).forEach((el) => el.removeAttribute('aria-invalid'));
    const name = form.name.value.trim();
    const amount = C.parseAmount(form.amount.value);
    const url = form.url.value.trim();
    const kind = formKind();
    const countRaw = form.count.value.trim();
    const count = countRaw ? Number(countRaw) : 0;
    if (!name) return formError('Podaj nazwę.', form.name);
    if (!Number.isFinite(amount) || amount < 0) return formError('Podaj kwotę, np. 29,99.', form.amount);
    if (!C.parseDate(form.date.value)) return formError('Wybierz datę płatności.', form.date);
    if (kind === 'installment' && !countRaw) return formError('Podaj liczbę rat, np. 12.', form.count);
    if (countRaw && !(Number.isInteger(count) && count >= 1 && count <= C.MAX_COUNT)) return formError(`Liczba płatności musi być liczbą od 1 do ${C.MAX_COUNT}.`, form.count);
    if (url && !/^https?:\/\//i.test(url)) return formError('Link musi zaczynać się od https://', form.url);
    const now = C.nowISO();
    const colorInput = form.querySelector('input[name="color"]:checked');
    const values = {
      kind,
      count,
      name,
      amount: C.round2(amount),
      currency: form.currency.value,
      cycle: form.cycle.value,
      date: form.date.value,
      category: form.category.value.trim(),
      paymentMethod: form.paymentMethod.value.trim(),
      status: form.status.value,
      trialEnd: KIND_UI[kind].trial && C.parseDate(form.trialEnd.value) ? form.trialEnd.value : '',
      url,
      notes: form.notes.value.trim(),
      color: colorInput ? Number(colorInput.value) : 0,
      updatedAt: now,
    };
    const id = editingId;
    const prev = id ? data.subscriptions.find((s) => s.id === id) : null;
    // Raty/opłaty, które już trwają: wcześniejsze terminy uznajemy za opłacone (można to odznaczyć w harmonogramie).
    let autoPaid = 0;
    if (!C.isTracked(values)) values.paid = [];
    else if (!prev || !C.isTracked(prev)) { values.paid = C.paidBefore(values); autoPaid = values.paid.length; }
    else if (prev.date !== values.date || prev.cycle !== values.cycle || C.isLimited(prev) !== C.isLimited(values)) values.paid = C.remapPaid(prev, values);
    else values.paid = C.togglePaid({ ...values, paid: prev.paid }, 0, false); // przycina do nowej liczby płatności
    const unit = kind === 'installment' ? plural(autoPaid, 'wcześniejszą ratę', 'wcześniejsze raty', 'wcześniejszych rat')
      : plural(autoPaid, 'wcześniejszą płatność', 'wcześniejsze płatności', 'wcześniejszych płatności');
    const msg = (id ? 'Zapisano zmiany' : `Dodano: ${name}`) + (autoPaid ? ` · ${autoPaid} ${unit} oznaczono jako opłacone` : '');
    commit((d) => {
      if (id) {
        const i = d.subscriptions.findIndex((s) => s.id === id);
        if (i >= 0) d.subscriptions[i] = Object.assign({}, d.subscriptions[i], values);
      } else {
        d.subscriptions.push(Object.assign({ id: C.uid(), createdAt: now }, values));
      }
    }, msg);
    dlg.close();
    if (values.currency !== data.settings.baseCurrency) maybeRefreshRates();
  });

  async function deleteSub(id) {
    const sub = data.subscriptions.find((s) => s.id === id);
    if (!sub) return;
    const ok = await confirmDialog(`Usunąć „${sub.name}”?`,
      'Tej operacji nie można cofnąć. Jeśli po prostu zrezygnowałeś z subskrypcji, lepiej ustaw status „Anulowana” — zobaczysz, ile oszczędzasz.',
      'Usuń', true);
    if (!ok) return;
    dlg.close();
    commit((d) => {
      d.subscriptions = d.subscriptions.filter((s) => s.id !== id);
      d.deleted[id] = C.nowISO();
    }, `Usunięto: ${sub.name}`);
  }

  /* ---------- Import / eksport ---------- */

  function download(filename, content, type) {
    const blob = new Blob([content], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  const stampName = () => C.toISODate(C.today());

  function exportCSV() {
    const st = data.settings;
    const head = ['Nazwa', 'Rodzaj', 'Kwota', 'Waluta', 'Cykl', 'Data płatności', 'Liczba płatności', 'Opłacone', 'Do spłaty (' + st.baseCurrency + ')', 'Następna płatność', 'Miesięcznie (' + st.baseCurrency + ')', 'W ciągu roku (' + st.baseCurrency + ')', 'Kategoria', 'Metoda płatności', 'Status', 'Okres próbny do', 'Link', 'Notatki'];
    const num = (v) => C.round2(v).toFixed(2).replace('.', ',');
    const cell = (v) => { const s = String(v == null ? '' : v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const rows = data.subscriptions.map((s) => {
      const next = C.nextPayment(s);
      const limited = C.isLimited(s);
      const running = C.isRunning(s);
      return [s.name, C.KINDS[s.kind], num(s.amount), s.currency, C.CYCLES[s.cycle].label, s.date,
        limited ? s.count : '', limited ? C.paidCount(s) : '', limited ? num(C.remainingAmount(s, st)) : '',
        next ? C.toISODate(next) : '',
        running ? num(C.monthlyCost(s, st)) : '', running ? num(C.yearlyCost(s, st)) : '',
        s.category, s.paymentMethod, C.isFinished(s) ? 'Spłacona' : C.STATUSES[s.status], s.trialEnd, s.url, s.notes];
    });
    const csv = '﻿' + [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
    download(`subskrypcje-${stampName()}.csv`, csv, 'text/csv;charset=utf-8');
  }

  async function importJSON(file) {
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (e) {
      toast('To nie jest poprawny plik JSON.', 'error');
      return;
    }
    const incoming = C.normalizeData(Array.isArray(parsed) ? { subscriptions: parsed } : parsed);
    if (!incoming.subscriptions.length) { toast('W pliku nie ma żadnych subskrypcji.', 'error'); return; }
    const replace = data.subscriptions.length
      ? await confirmDialog('Importować dane?',
        `W pliku jest ${incoming.subscriptions.length} ${plural(incoming.subscriptions.length, 'subskrypcja', 'subskrypcje', 'subskrypcji')}. ` +
        'Zostaną połączone z obecnymi (przy tych samych pozycjach wygra nowsza wersja).', 'Importuj')
      : true;
    if (!replace) return;
    commit((d) => {
      const merged = C.mergeData(incoming, d);
      d.subscriptions = merged.subscriptions;
      d.deleted = merged.deleted;
      d.settings = merged.settings;
    }, `Zaimportowano ${incoming.subscriptions.length} ${plural(incoming.subscriptions.length, 'pozycję', 'pozycje', 'pozycji')}`);
  }

  /* ---------- Zdarzenia ---------- */

  // Odhacza / cofa ratę i przywraca fokus na ten sam przełącznik po przerysowaniu.
  function setPaid(id, numbers, value) {
    const sub = data.subscriptions.find((s) => s.id === id);
    if (!sub || !numbers.length) return;
    let paid = sub.paid;
    for (const n of numbers) paid = C.togglePaid({ ...sub, paid }, n, value);
    const limited = C.isLimited(sub);
    const finished = limited && paid.length >= sub.count;
    const n = numbers[0];
    const label = limited
      ? `${sub.kind === 'installment' ? 'Rata' : 'Płatność'} ${n} z ${sub.count}`
      : `${sub.name}, termin ${fmt.day.format(C.occurrence(sub, n - 1))}`;
    const msg = numbers.length > 1 ? `Oznaczono ${numbers.length} jako opłacone`
      : value === false ? `${label}: cofnięto „opłacona”`
      : finished ? `🎉 ${sub.name}: wszystko spłacone!`
      : `${label}: opłacona`;
    commit((d) => {
      const s = d.subscriptions.find((x) => x.id === id);
      if (s) { s.paid = paid; s.updatedAt = C.nowISO(); }
    }, msg);
    if (dlg.open && editingId === id) renderSchedule();
  }

  function refocusToggle(id, n) {
    const sel = `.paid-toggle[data-id="${CSS.escape(id)}"][data-n="${n}"]`;
    const el = (dlg.open ? dlg : document).querySelector(sel);
    if (el) el.focus({ preventScroll: true });
  }

  const actions = {
    add: () => openForm(null),
    edit: (el) => openForm(el.dataset.id),
    'toggle-paid': (el) => {
      const id = el.dataset.id;
      const n = Number(el.dataset.n);
      const sub = data.subscriptions.find((s) => s.id === id);
      if (!sub) return;
      const hadFocus = document.activeElement === el;
      setPaid(id, [n], !sub.paid.includes(n));
      if (hadFocus) refocusToggle(id, n);
    },
    'pay-overdue': () => {
      const sub = editingId && data.subscriptions.find((s) => s.id === editingId);
      if (sub) setPaid(sub.id, C.overdue(sub).map((r) => r.n), true);
    },
    'close-dialog': () => dlg.close(),
    'delete-sub': () => editingId && deleteSub(editingId),
    'load-sample': () => commit((d) => { d.subscriptions = C.sampleSubscriptions(); }, 'Wczytano przykładowe dane — możesz je potem usunąć w Ustawieniach.'),
    'status-filter': (el) => { ui.status = el.dataset.value; saveUi(); $$('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(b === el))); renderListBody(); },
    'cal-prev': () => { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1); render(); },
    'cal-next': () => { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1); render(); },
    'cal-today': () => { const t = C.today(); calMonth = new Date(t.getFullYear(), t.getMonth(), 1); calSelected = C.toISODate(t); render(); },
    'pick-day': (el) => {
      calSelected = el.dataset.date;
      const d = C.parseDate(calSelected);
      if (d.getMonth() !== calMonth.getMonth()) calMonth = new Date(d.getFullYear(), d.getMonth(), 1);
      render();
      const det = $('.day-detail');
      if (det && window.innerWidth <= 720) det.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },
    'sync-badge': () => { location.hash = 'settings'; },
    'sync-connect': connectSync,
    'sync-now': () => runSync({ manual: true }).then(() => view === 'settings' && renderSyncStatus()),
    'sync-disconnect': async () => {
      const ok = await confirmDialog('Odłączyć GitHuba?', 'Dane zostaną w tej przeglądarce i w repozytorium, ale przestaną się synchronizować. Token zostanie usunięty z tego urządzenia.', 'Odłącz', true);
      if (!ok) return;
      Object.assign(sync, { token: '', sha: null, dirty: false, lastSyncAt: null, lastError: null });
      saveSync();
      render();
      toast('Odłączono GitHuba');
    },
    nbp: () => fetchNbpRates(true),
    'export-ics': () => {
      const active = data.subscriptions.filter(C.isRunning);
      if (!active.length) { toast('Brak aktywnych pozycji do eksportu.', 'error'); return; }
      download(`subskrypcje-${stampName()}.ics`, C.buildICS(data.subscriptions, data.settings), 'text/calendar;charset=utf-8');
      toast('Pobrano plik kalendarza');
    },
    'export-json': () => download(`subskrypcje-${stampName()}.json`, JSON.stringify(data, null, 2), 'application/json'),
    'import-json': () => $('#importFile').click(),
    'export-csv': exportCSV,
    wipe: async () => {
      const ok = await confirmDialog('Usunąć wszystkie dane z tej przeglądarki?', 'Subskrypcje i ustawienia znikną z tego urządzenia. Zrób najpierw eksport, jeśli nie masz kopii.', 'Usuń wszystko', true);
      if (!ok) return;
      localStorage.removeItem(LS_DATA);
      localStorage.removeItem(LS_SYNC);
      location.hash = 'dashboard';
      location.reload();
    },
  };

  async function connectSync() {
    const f = $('#syncForm');
    const repo = S.parseRepo(f.repo.value);
    const token = f.token.value.trim();
    const path = (f.path.value.trim() || 'subskrypcje.json').replace(/^\/+/, '');
    const branch = f.branch.value.trim();
    if (!repo) { toast('Wpisz repozytorium w formacie właściciel/nazwa.', 'error'); f.repo.focus(); return; }
    if (!token) { toast('Wklej token dostępu.', 'error'); f.token.focus(); return; }
    const cfg = { repo, token, path, branch };
    const el = $('#syncStatus');
    el.className = 'status-line';
    el.textContent = 'Sprawdzam repozytorium…';
    try {
      const info = await S.checkRepo(cfg);
      if (!info.private) {
        el.className = 'status-line error';
        el.textContent = `⚠ Repozytorium ${info.fullName} jest PUBLICZNE — każdy widziałby Twoje dane. Użyj prywatnego repozytorium.`;
        return;
      }
      if (info.canPush === false) throw new S.SyncError('Token nie ma prawa zapisu w tym repozytorium.');
    } catch (e) {
      el.className = 'status-line error';
      el.textContent = '⚠ ' + e.message;
      return;
    }
    const changedTarget = repo !== sync.repo || path !== sync.path || branch !== sync.branch;
    Object.assign(sync, cfg, { lastError: null });
    if (changedTarget || !sync.sha) {
      sync.sha = null;
      // Lokalne dane połączą się z tymi z GitHuba (nic nie zginie).
      sync.dirty = data.subscriptions.length > 0 || Object.keys(data.deleted).length > 0;
    }
    saveSync();
    await runSync({ manual: true });
    render();
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-stop]')) return; // linki zewnętrzne w wierszach
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const fn = actions[el.dataset.action];
    if (fn) { e.preventDefault(); fn(el); }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"][data-action]')) {
      e.preventDefault();
      e.target.click();
    }
    if (e.key === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input, textarea, select, dialog')) {
      e.preventDefault();
      openForm(null);
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target.id === 'q') { ui.q = e.target.value; renderListBody(); }
  });

  form.addEventListener('input', (e) => {
    if (['amount', 'count', 'date'].includes(e.target.name)) updateSummary();
  });
  form.addEventListener('change', (e) => {
    if (e.target.name === 'kind') updateKindUI();
    else if (['cycle', 'currency', 'date', 'count'].includes(e.target.name)) updateSummary();
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'catFilter') { ui.category = t.value; saveUi(); renderListBody(); }
    else if (t.id === 'kindFilter') { ui.kind = t.value; saveUi(); renderListBody(); }
    else if (t.id === 'sortBy') { ui.sort = t.value; saveUi(); renderListBody(); }
    else if (t.id === 'themeSel') {
      ui.theme = t.value;
      saveUi();
      if (ui.theme === 'auto') delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = ui.theme;
    } else if (t.id === 'syncAuto') {
      sync.auto = t.checked;
      saveSync();
      if (sync.auto && sync.dirty) scheduleSync(200);
    } else if (t.id === 'importFile') {
      if (t.files[0]) importJSON(t.files[0]);
      t.value = '';
    } else if (t.dataset.setting) {
      const key = t.dataset.setting;
      let val = t.type === 'checkbox' ? t.checked : t.value;
      if (key === 'remindDays') val = Math.max(0, Math.min(30, parseInt(val, 10) || 0));
      commit((d) => { d.settings[key] = val; d.settings.updatedAt = C.nowISO(); }, 'Zapisano');
      if (key === 'baseCurrency' || (key === 'autoRates' && val)) maybeRefreshRates();
    } else if (t.dataset.rate) {
      const v = C.parseAmount(t.value);
      if (!(v > 0)) { toast('Kurs musi być liczbą większą od zera.', 'error'); t.value = String(C.rateOf(t.dataset.rate, data.settings)).replace('.', ','); return; }
      commit((d) => { d.settings.rates[t.dataset.rate] = v; d.settings.ratesDate = null; d.settings.updatedAt = C.nowISO(); }, 'Zapisano kurs');
    }
  });

  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); // klik w tło zamyka

  window.addEventListener('hashchange', () => setView(location.hash.slice(1)));

  // Dane zmienione w innej karcie tej samej przeglądarki.
  window.addEventListener('storage', (e) => {
    if (e.key === LS_DATA) { data = C.normalizeData(readJSON(LS_DATA, null)); render(); }
    if (e.key === LS_SYNC) { Object.assign(sync, readJSON(LS_SYNC, {})); renderSyncBadge(); }
  });

  // Po powrocie do aplikacji — pobierz zmiany z innych urządzeń.
  let lastFocusSync = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !syncConfigured() || !sync.auto) return;
    if (Date.now() - lastFocusSync < 30000) return;
    lastFocusSync = Date.now();
    runSync();
  });
  window.addEventListener('online', () => { if (syncConfigured() && sync.auto) runSync(); });

  /* ---------- Start ---------- */

  initForm();
  setView(location.hash.slice(1) || 'dashboard');
  if (syncConfigured() && sync.auto) { lastFocusSync = Date.now(); runSync(); }
  maybeRefreshRates();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW', e));
  }
})();
