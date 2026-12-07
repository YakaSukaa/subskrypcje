/*
 * Subskrypcje — zapis danych w PRYWATNYM repozytorium GitHub (Contents API).
 * Token zostaje wyłącznie w tej przeglądarce (localStorage) i trafia tylko do api.github.com.
 */
(function (root) {
  'use strict';

  const API = 'https://api.github.com';
  const C = root.SubCore;

  class SyncError extends Error {
    constructor(message, status) {
      super(message);
      this.status = status || 0;
    }
  }

  function parseRepo(input) {
    const m = /^\s*(?:https?:\/\/github\.com\/)?([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?\/?\s*$/.exec(input || '');
    return m ? `${m[1]}/${m[2]}` : null;
  }

  function describe(status, message) {
    switch (status) {
      case 401: return 'Token jest nieprawidłowy albo wygasł.';
      case 403: return 'GitHub odmówił dostępu — token potrzebuje uprawnienia „Contents: Read and write” do tego repozytorium.';
      case 404: return 'Nie znaleziono repozytorium albo token nie ma do niego dostępu.';
      case 409: return 'Konflikt wersji na GitHubie.';
      case 422: return 'GitHub odrzucił zapis (' + (message || 'nieprawidłowe dane') + ').';
      default: return `Błąd GitHuba (${status})${message ? ': ' + message : ''}.`;
    }
  }

  async function gh(cfg, path, opts) {
    const o = opts || {};
    let res;
    try {
      res = await fetch(API + path, {
        method: o.method || 'GET',
        cache: 'no-store',
        headers: Object.assign(
          {
            Accept: 'application/vnd.github+json',
            Authorization: 'Bearer ' + cfg.token,
            'X-GitHub-Api-Version': '2022-11-28',
          },
          o.body ? { 'Content-Type': 'application/json' } : {},
        ),
        body: o.body ? JSON.stringify(o.body) : undefined,
      });
    } catch (e) {
      throw new SyncError('Brak połączenia z GitHubem (jesteś offline?).', 0);
    }
    if (res.status === 404 && o.allow404) return null;
    if (!res.ok) {
      let msg = '';
      try { msg = (await res.json()).message || ''; } catch (e) { /* brak treści */ }
      throw new SyncError(describe(res.status, msg), res.status);
    }
    return res.status === 204 ? null : res.json();
  }

  const contentsPath = (cfg) =>
    `/repos/${cfg.repo}/contents/${cfg.path.split('/').filter(Boolean).map(encodeURIComponent).join('/')}`;

  async function checkRepo(cfg) {
    const r = await gh(cfg, `/repos/${cfg.repo}`);
    return {
      fullName: r.full_name,
      private: !!r.private,
      defaultBranch: r.default_branch,
      canPush: r.permissions ? !!r.permissions.push : null,
    };
  }

  async function readFile(cfg) {
    const q = cfg.branch ? `?ref=${encodeURIComponent(cfg.branch)}` : '';
    const r = await gh(cfg, contentsPath(cfg) + q, { allow404: true });
    if (!r) return null;
    if (Array.isArray(r) || r.type !== 'file') throw new SyncError('Podana ścieżka to folder, a nie plik.');
    if (!r.content) throw new SyncError('Plik z danymi jest zbyt duży do odczytu.');
    let data;
    try {
      data = JSON.parse(C.base64ToUtf8(r.content));
    } catch (e) {
      throw new SyncError('Plik na GitHubie nie zawiera poprawnych danych JSON.');
    }
    return { sha: r.sha, data };
  }

  async function writeFile(cfg, data, sha, message) {
    const body = {
      message: message || 'Aktualizacja subskrypcji',
      content: C.utf8ToBase64(JSON.stringify(data, null, 2) + '\n'),
    };
    if (sha) body.sha = sha;
    if (cfg.branch) body.branch = cfg.branch;
    const r = await gh(cfg, contentsPath(cfg), { method: 'PUT', body });
    return r.content.sha;
  }

  root.SubSync = { SyncError, parseRepo, checkRepo, readFile, writeFile };
})(self);
