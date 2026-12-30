/**
 * SaveSystem — salvamento local em IndexedDB com versionamento e tratamento de erros.
 *
 * Banco: "brasil-open-world" (nome antigo do jogo; não mudar, senão as partidas salvas somem)
 *   - store "saves":    partidas (chave = slot)
 *   - store "settings": configurações do jogador (chave = "user")
 *
 * Caso o IndexedDB não esteja disponível (ex.: navegação privada em alguns
 * navegadores), o sistema recorre ao localStorage automaticamente.
 */

const DB_NAME = 'brasil-open-world';
const DB_VERSION = 1;
export const SAVE_VERSION = 3;

/**
 * Migrações de dados salvos. Cada função recebe um save da versão N e
 * devolve um save da versão N+1.
 */
const MIGRATIONS = {
  // v1 -> v2: garagem, peças de tunagem nos veículos e carros de exposição da concessionária
  1: (d) => {
    d.garage = [];
    for (const v of d.vehicles || []) v.mods = v.mods || null;
    d.version = 2;
    return d;
  },
  // v2 -> v3: peças da v0.3 convertidas para o catálogo novo; oficina, corridas e rádio
  2: (d) => {
    const conv = (m) => {
      if (!m) return null;
      const o = {}, set = (k, v) => { if (v) o[k] = v; };
      set('intake', m.engine); set('cams', m.engine); set('ecu', m.engine ? 1 : 0); if (m.turbo) { o.induction = 'turbo'; o.turboSize = 1; }
      set('shift', m.transmission); set('brakes', m.brakes); set('suspension', m.suspension); set('tires', m.tires); set('weight', m.weight); set('exhaust', m.exhaust); set('rims', m.rims); set('spoiler', [0, 1, 3][m.spoiler || 0]); set('neon', m.neon);
      if (m.rimColor !== undefined) o.rimColor = m.rimColor;
      if (m.tint !== undefined) o.tint = m.tint;
      return o;
    };
    for (const v of [...(d.vehicles || []), ...(d.garage || [])]) v.mods = conv(v.mods);
    d.workshop = null; d.races = null; d.radio = -1; d.version = 3;
    return d;
  },
};

export function migrateSave(data) {
  if (!data || typeof data !== 'object') throw new Error('Save inválido');
  let d = data;
  let guard = 0;
  while ((d.version ?? 0) < SAVE_VERSION && guard++ < 50) {
    const m = MIGRATIONS[d.version ?? 0];
    if (!m) throw new Error(`Sem migração para a versão ${d.version}`);
    d = m(d);
  }
  if (d.version > SAVE_VERSION) throw new Error('Save criado por uma versão mais nova do jogo');
  return d;
}

class SaveSystemImpl {
  constructor() {
    this.db = null;
    this.fallback = false;
    this.ready = this._open();
  }

  _open() {
    return new Promise((resolve) => {
      if (!('indexedDB' in globalThis)) {
        this.fallback = true;
        return resolve();
      }
      let req;
      try {
        req = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (err) {
        console.warn('[Save] IndexedDB indisponível, usando localStorage', err);
        this.fallback = true;
        return resolve();
      }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('saves')) db.createObjectStore('saves');
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings');
      };
      req.onsuccess = () => {
        this.db = req.result;
        resolve();
      };
      req.onerror = () => {
        console.warn('[Save] falha ao abrir IndexedDB, usando localStorage', req.error);
        this.fallback = true;
        resolve();
      };
      req.onblocked = () => {
        this.fallback = true;
        resolve();
      };
    });
  }

  async _tx(store, mode, fn) {
    await this.ready;
    if (this.fallback || !this.db) {
      return fn(null);
    }
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(store, mode);
      const os = tx.objectStore(store);
      const req = fn(os);
      tx.oncomplete = () => resolve(req?.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  _lsKey(store, key) {
    return `bow:${store}:${key}`;
  }

  async put(store, key, value) {
    try {
      await this.ready;
      if (this.fallback || !this.db) {
        localStorage.setItem(this._lsKey(store, key), JSON.stringify(value));
        return { ok: true };
      }
      await this._tx(store, 'readwrite', (os) => os.put(value, key));
      return { ok: true };
    } catch (err) {
      console.error('[Save] erro ao gravar', err);
      return { ok: false, error: err?.message || String(err) };
    }
  }

  async get(store, key) {
    try {
      await this.ready;
      if (this.fallback || !this.db) {
        const raw = localStorage.getItem(this._lsKey(store, key));
        return raw ? JSON.parse(raw) : null;
      }
      const v = await this._tx(store, 'readonly', (os) => os.get(key));
      return v ?? null;
    } catch (err) {
      console.error('[Save] erro ao ler', err);
      return null;
    }
  }

  async remove(store, key) {
    try {
      await this.ready;
      if (this.fallback || !this.db) {
        localStorage.removeItem(this._lsKey(store, key));
        return { ok: true };
      }
      await this._tx(store, 'readwrite', (os) => os.delete(key));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message || String(err) };
    }
  }

  // ---- API de alto nível ----

  async saveGame(data, slot = 'slot1') {
    const payload = { ...data, version: SAVE_VERSION, savedAt: Date.now() };
    // cópia de segurança: a partida como estava ao abrir o jogo, uma vez por sessão
    if (!this._bak?.has(slot)) { (this._bak ||= new Set()).add(slot); const old = await this.get('saves', slot); if (old) await this.put('saves', `${slot}.bak`, old); }
    return this.put('saves', slot, payload);
  }

  async loadGame(slot = 'slot1') {
    // a partida; se ela não abrir (corrompida ou de uma versão mais nova), a cópia de segurança.
    // O que não abriu vai para outra gaveta: o próximo salvamento não apaga nada do jogador.
    for (const k of [slot, `${slot}.bak`]) {
      const raw = await this.get('saves', k); if (!raw) continue;
      try { return migrateSave(raw); } catch (err) { console.warn(`[Save] ${k} não abriu`, err?.message || err); if (k === slot) { await this.put('saves', `${slot}.guardado`, raw); (this._bak ||= new Set()).add(slot); } }
    }
    return null;
  }

  async hasSave(slot = 'slot1') {
    return !!(await this.get('saves', slot));
  }

  async deleteSave(slot = 'slot1') {
    await this.remove('saves', `${slot}.bak`); return this.remove('saves', slot);
  }

  async saveSettings(s) {
    return this.put('settings', 'user', s);
  }

  async loadSettings() {
    return this.get('settings', 'user');
  }
}

export const SaveSystem = new SaveSystemImpl();
