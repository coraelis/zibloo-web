(() => {
  const $ = id => document.getElementById(id);
  const cv = $('c'), ctx = cv.getContext('2d'), wrap = $('wrap'), hint = $('hint');
  const sizeIn = $('size'), sizeVal = $('sizeVal');
  const COLORS = ['#ffe600', '#7dff4a', '#ff5fb0', '#35c2ff', '#e53935', '#1f6feb', '#111111', '#ffffff'];
  const SHAPE_TOOLS = ['rect', 'ellipse', 'note'];
  const S = {
    tool: 'select',
    colors: { marker: '#ffe600', pen: '#e53935', text: '#e53935', rect: '#35c2ff', ellipse: '#7dff4a', note: '#ffe600', connect: '#5a6b7d' },
    sizes: { marker: 22, pen: 3, text: 16, rect: 15, ellipse: 15, note: 15, connect: 2 },
    fmt: {}   // vorgemerktes Format für den nächsten neuen Text: { head: 1–3, u: true, list: true }
  };
  const GRID = 20, TX = 3, GAPX = 30, GAPY = 60, LINK_COLOR = '#5a6b7d';
  let showGrid = true;
  // Papierfarben. Die Oberfläche selbst ist immer dunkel; exportiert wird immer auf weißem Papier.
  const THEMES = {
    dark:  { dark: true, label: 'Dunkel', paper: '#110f28', grid: '#201c46', miniBg: '#090818', tint: [24, 21, 58], edge: [255, 255, 255],
             accent: '#a48bff', accentSoft: 'rgba(164,139,255,0.40)', accentFaint: 'rgba(164,139,255,0.14)', ph: '#1c1942', phText: '#8f88bd' },
    grey:  { label: 'Grau', paper: '#b4b8be', grid: '#9ba5b0', miniBg: '#090818', tint: [196, 200, 205], edge: [0, 0, 0],
             accent: '#5b3fe0', accentSoft: 'rgba(91,63,224,0.35)', accentFaint: 'rgba(91,63,224,0.12)', ph: '#a6abb2', phText: '#5d636a' },
    light: { label: 'Hell', paper: '#ffffff', grid: '#c9dcef', miniBg: '#090818', tint: [255, 255, 255], edge: [0, 0, 0],
             accent: '#5b3fe0', accentSoft: 'rgba(91,63,224,0.35)', accentFaint: 'rgba(91,63,224,0.10)', ph: '#eef1f5', phText: '#8a939d' }
  };
  const THEME_ORDER = ['dark', 'grey', 'light'];
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  let themeName = THEME_ORDER.includes(ls.get('zb-paper')) ? ls.get('zb-paper') : 'dark';
  let TH = THEMES[themeName];
  document.body.dataset.paper = themeName;
  const DESKTOP = (window.zibloo && window.zibloo.isDesktop) ? window.zibloo : null;
  // Sprache: Die Desktop-App ist deutsch (ihre Spracherkennung ist auf Deutsch eingestellt). Im Browser/auf dem
  // Handy gilt die Sprache des Geräts – Deutsch, Englisch, Griechisch oder Türkisch, sonst Englisch.
  // Zum Ausprobieren am PC: Adresse mit ?lang=el (oder en, tr, de) öffnen.
  const I18N = window.ZIBLOO_I18N, SPEECH_LANGS = window.ZIBLOO_SPEECH;
  const LANG_TAG = (() => {
    if (DESKTOP || !I18N || !SPEECH_LANGS) return 'de-DE';
    const ok = l => ['de', 'en', 'el', 'tr'].includes(String(l).slice(0, 2).toLowerCase());
    let forced = null; try { forced = new URLSearchParams(location.search).get('lang'); } catch (e) {}
    const list = forced ? [forced] : (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']);
    const l = list.find(ok);
    if (!l) return 'en-US';
    const base = String(l).slice(0, 2).toLowerCase();
    return /^[a-z]{2}-[a-z]{2}$/i.test(l) ? l : ({ de: 'de-DE', en: 'en-US', el: 'el-GR', tr: 'tr-TR' })[base];
  })();
  const LANG = LANG_TAG.slice(0, 2).toLowerCase();
  const TR = LANG !== 'de' ? I18N[LANG] : null;
  // Übersetzen: Schlüssel ist der deutsche Text; {0}, {1} … werden durch die weiteren Angaben ersetzt
  const T = (s, ...a) => a.reduce((r, v, i) => r.split('{' + i + '}').join(v), (TR && TR[s]) || s);
  document.documentElement.lang = LANG;
  // Text mit fett gesetzten Teilen: „{0}“ im Text wird zu <b>bold[0]</b>
  function rich(el, s, bold) {
    el.replaceChildren(...s.split(/(\{\d\})/).filter(Boolean).map(p => { const m = /^\{(\d)\}$/.exec(p); return m ? Object.assign(document.createElement('b'), { textContent: bold[+m[1]] }) : p; }));
  }
  // Hinweis auf der leeren Zeichenfläche. Auf Handy/Tablet passt „Strg+V“ nicht – dort steht, wie es mit dem Finger geht.
  {
    const s = hint.querySelector('span'), sm = hint.querySelector('small');
    if (window.matchMedia('(pointer: coarse)').matches) {
      rich(s, T('Tippe auf {0} zum Schreiben oder auf {1}'), [T('T Text'), T('＋ Bild')]);
      sm.textContent = T('Wischen auf freier Fläche oder mit zwei Fingern verschiebt die Ansicht · Doppeltippen bearbeitet · ☰ zeigt Ordner und Dateien');
    } else {
      rich(s, T('Foto kopieren und hier {0} drücken'), [T('Strg+V')]);
      sm.textContent = T('oder Bild hierher ziehen · Kästen & Haftnotizen in der zweiten Leiste · Scrollen = Ansicht verschieben');
    }
  }
  if (TR) {
    for (const e of document.querySelectorAll('[title], [placeholder], [aria-label]'))
      for (const a of ['title', 'placeholder', 'aria-label']) { const v = e.getAttribute(a); if (v && TR[v]) e.setAttribute(a, TR[v]); }
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) { const n = texts.currentNode, k = n.data.trim(); if (k && TR[k]) n.data = n.data.replace(k, TR[k]); }
  }
  // Beschriftungen sind für Windows geschrieben; auf dem Mac werden Tastennamen und Orte übersetzt
  const MAC = DESKTOP ? DESKTOP.platform === 'darwin' : /Mac/.test(navigator.platform);
  const MAC_WORDS = [['Strg+Y', '⇧⌘Z'], ['Strg+', '⌘'], ['(Entf)', '(⌫)'], ['Ctrl+Y', '⇧⌘Z'], ['Ctrl+', '⌘'], ['(Del)', '(⌫)'], ['Dokumente\\Zibloo', 'Dokumente/Zibloo'],
    ['im Windows-Explorer', 'im Finder'], ['Ordner in Windows öffnen', 'Ordner im Finder öffnen'], ['uf diesem PC', 'uf diesem Mac']];
  const os = s => MAC ? MAC_WORDS.reduce((t, [a, b]) => t.split(a).join(b), String(s)) : s;
  if (MAC) {
    document.body.classList.add('mac');
    document.querySelectorAll('[title]').forEach(e => { e.title = os(e.title); });
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) { const n = texts.currentNode, t = os(n.data); if (t !== n.data) n.data = t; }
  }
  document.body.classList.add(DESKTOP ? 'desktop' : 'web');
  // Handy-Ansicht (schmaler Bildschirm oder Handy quer): Ordner als Schublade, Leisten zum Wischen
  const PHONE = window.matchMedia('(max-width: 820px), (pointer: coarse) and (max-height: 520px)');
  const TOUCH = window.matchMedia('(pointer: coarse)');
  function setDrawer(on) { document.body.classList.toggle('drawer', !!on); }
  let items = [], undoStack = [], redoStack = [], sel = null, action = null, editing = null;
  let view = { x: 0, y: 0 }, spaceDown = false, pasteCount = 0;
  let tree = null, currentId = null, exSel = null, ready = false;
  let flashId = null, flashTimer = null;   // Fundstelle der Notizsuche, die gerade kurz eingerahmt wird
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const byId = id => items.find(i => i.id === id);
  const withTimeout = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise(r => setTimeout(() => r(null), ms))]);
  const dpr = () => window.devicePixelRatio || 1;

  // =====================================================================
  // Speicher: Claude-Konto (wenn als Claude-Seite geöffnet) oder Browser
  // =====================================================================
  function idbOpen() {
    return new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('kein IndexedDB'));
      const r = indexedDB.open('bildnotiz', 1);
      r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv'); if (!d.objectStoreNames.contains('img')) d.createObjectStore('img'); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blockiert'));
    });
  }
  function idbDo(db, store, mode, fn) {
    return new Promise((res, rej) => {
      const tx = db.transaction(store, mode); const rq = fn(tx.objectStore(store));
      tx.oncomplete = () => res(rq.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
    });
  }
  const blobToDataURL = b => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error); fr.readAsDataURL(b); });
  function dataURLtoBlob(u) {
    const [h, b] = u.split(','); const mime = (h.match(/:(.*?);/) || [, 'image/png'])[1];
    const bin = atob(b), arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  // =====================================================================
  // Desktop-App: echte Ordner und Dateien unter Dokumente\Zibloo
  // =====================================================================
  // Jeder Ordner im Explorer ist ein Ordner auf der Festplatte, jede Datei eine „Name.zibloo“ darin
  // (Zeichnung samt eingefügter Bilder in einer einzigen Datei). Die Oberfläche arbeitet wie bisher mit
  // ihrem Baum; _sync() gleicht danach die Festplatte an: umbenennen/verschieben, neue Ordner,
  // Gelöschtes in den Papierkorb, neue Dateien.
  const EXT = '.zibloo';
  const EMPTY_FILE = '{"app":"zibloo","version":1,"doc":{"items":[],"view":{"x":0,"y":0}},"images":{}}';
  // Namen so säubern, dass Windows sie als Datei- oder Ordnernamen annimmt
  function cleanName(s, fallback) {
    let v = String(s || '').replace(/[\\/:*?"<>|\x00-\x1f]+/g, '_').replace(/^[.~\s]+/, '').slice(0, 80).replace(/[.\s]+$/, '');
    if (!v) v = fallback || 'Unbenannt';
    if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(v)) v = '_' + v;
    return v;
  }
  const Disk = {
    api: null, root: '',
    synced: new Map(),   // Knoten-ID → { path, type }: wo der Knoten gerade wirklich auf der Festplatte liegt
    imgs: {},            // Bild-Kennung → Bilddaten (data:-Adresse) aller Dateien, die in dieser Sitzung offen waren
    lock: Promise.resolve(),
    // Alle Festplattenzugriffe laufen streng nacheinander
    run(fn) { const p = this.lock.then(fn); this.lock = p.catch(() => {}); return p; },

    // Verzeichnisliste → Knoten für den Explorer. keep: bekannte IDs behalten (Schlüssel „typ:pfad“)
    build(list, keep) {
      const nodes = [], synced = new Map(), folders = new Map();
      for (const e of list) {
        const cut = e.path.lastIndexOf('/');
        let name = cut < 0 ? e.path : e.path.slice(cut + 1);
        if (e.type === 'file') name = name.slice(0, -EXT.length);
        const id = (keep && keep.get(e.type + ':' + e.path)) || uid();
        nodes.push({ id, type: e.type, name, parent: cut < 0 ? null : (folders.get(e.path.slice(0, cut)) || null) });
        synced.set(id, { path: e.path, type: e.type });
        if (e.type === 'folder') folders.set(e.path, id);
      }
      return { nodes, synced };
    },
    loadTree() {
      return this.run(async () => {
        const b = this.build(await this.api.list());
        this.synced = b.synced;
        const idAt = new Map([...b.synced].map(([id, s]) => [s.type + ':' + s.path, id]));
        let openPaths = []; try { openPaths = JSON.parse(ls.get('zb-open') || '[]'); } catch (e) {}
        const open = {};
        for (const p of openPaths) { const id = idAt.get('folder:' + p); if (id) open[id] = true; }
        return { nodes: b.nodes, open, current: idAt.get('file:' + ls.get('zb-current')) || null };
      });
    },
    // Baum durch den Stand der Festplatte ersetzen (IDs bekannter Einträge bleiben erhalten)
    _reload(list) {
      const keep = new Map([...this.synced].map(([id, s]) => [s.type + ':' + s.path, id]));
      const b = this.build(list, keep);
      tree.nodes = b.nodes; this.synced = b.synced;
      for (const id of Object.keys(tree.open)) if (!b.synced.has(id)) delete tree.open[id];
    },
    // Hat sich in Dokumente\Zibloo von außen etwas geändert (z. B. im Windows-Explorer)? Dann übernehmen.
    rescan(stillFresh) {
      return this.run(async () => {
        const list = await this.api.list();
        const now = new Set(list.map(e => e.type + ':' + e.path)), before = [...this.synced.values()].map(s => s.type + ':' + s.path);
        if (now.size === before.length && before.every(k => now.has(k))) return false;
        if (!stillFresh()) return false;
        this._reload(list);
        return true;
      });
    },
    // Namen eindeutig und Windows-tauglich machen. Einträge, die unverändert an ihrem Platz liegen, behalten
    // ihren Namen; bei Gleichnamigen bekommt der neu hinzugekommene ein „(2)“.
    normalize(t) {
      let changed = false; const taken = new Set();
      const key = (n, name) => (n.parent || '') + '|' + n.type + '|' + name.toLowerCase();
      const settled = n => {
        const s = this.synced.get(n.id); if (!s) return false;
        const cut = s.path.lastIndexOf('/'), base = s.path.slice(cut + 1), dir = cut < 0 ? '' : s.path.slice(0, cut);
        const p = n.parent ? this.synced.get(n.parent) : null;
        return (n.type === 'file' ? base.slice(0, -EXT.length) : base) === n.name && !!n.parent === !!p && dir === (p ? p.path : '');
      };
      for (const pass of [true, false]) for (const n of t.nodes) {
        if (settled(n) !== pass) continue;
        const want = pass ? n.name : cleanName(n.name, n.type === 'folder' ? 'Neuer Ordner' : 'Neue Datei');
        let name = want; for (let i = 2; taken.has(key(n, name)); i++) name = `${want} (${i})`;
        taken.add(key(n, name));
        if (name !== n.name) { n.name = name; changed = true; }
      }
      return changed;
    },
    sync() { return this.run(() => this._sync()); },
    async _sync() {
      const t = tree; if (!t) return;
      const ids = new Set(t.nodes.map(n => n.id));
      for (const n of t.nodes) if (n.parent && !ids.has(n.parent)) n.parent = null;
      const renamed = this.normalize(t);
      const byId = new Map(t.nodes.map(n => [n.id, n]));
      const rel = n => { const parts = []; for (let x = n, g = 0; x && g < 60; x = byId.get(x.parent), g++) parts.unshift(x.name); return parts.join('/') + (n.type === 'file' ? EXT : ''); };
      const depth = p => p.split('/').length;
      const want = t.nodes.map(n => ({ id: n.id, type: n.type, path: rel(n) })).sort((a, b) => depth(a.path) - depth(b.path));
      const problems = [];
      const attempt = async fn => {
        try { await fn(); return true; }
        catch (e) { console.error(e); problems.push(String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); return false; }
      };
      // 1. Umbenennen und Verschieben – von oben nach unten, damit Unterordner ihren neuen Platz schon vorfinden
      for (const w of want) {
        const s = this.synced.get(w.id); if (!s || s.path === w.path) continue;
        const from = s.path;
        if (!await attempt(() => this.api.rename(from, w.path))) continue;
        for (const o of this.synced.values()) if (o.path.startsWith(from + '/')) o.path = w.path + o.path.slice(from.length);
        s.path = w.path;
      }
      // 2. Neue Ordner
      for (const w of want) if (w.type === 'folder' && !this.synced.has(w.id) && await attempt(() => this.api.mkdir(w.path))) this.synced.set(w.id, { path: w.path, type: 'folder' });
      // 3. Gelöschtes in den Papierkorb. Ein Ordner nimmt seinen Inhalt mit – deshalb nie einen Ordner
      //    wegwerfen, in dem noch etwas liegt, das im Explorer weiter existiert.
      const gone = [...this.synced].filter(([id]) => !byId.has(id)).sort((a, b) => depth(a[1].path) - depth(b[1].path)), binned = [];
      for (const [id, s] of gone) {
        if (!binned.some(p => s.path.startsWith(p + '/'))) {
          const stillUsed = [...this.synced].some(([id2, s2]) => byId.has(id2) && s2.path.startsWith(s.path + '/'));
          if (stillUsed) { problems.push('Ordner konnte nicht gelöscht werden.'); continue; }
          if (!await attempt(() => this.api.trash(s.path))) continue;
          if (s.type === 'folder') binned.push(s.path);
        }
        this.synced.delete(id);
      }
      // 4. Neue Dateien (eine schon vorhandene Datei wird dabei nie überschrieben)
      for (const w of want) if (w.type === 'file' && !this.synced.has(w.id) && await attempt(() => this.api.create(w.path, EMPTY_FILE))) this.synced.set(w.id, { path: w.path, type: 'file' });
      // Aufgeklappte Ordner und zuletzt geöffnete Datei merken (über den Pfad, IDs gelten nur für diese Sitzung)
      ls.set('zb-open', JSON.stringify(t.nodes.filter(n => n.type === 'folder' && t.open[n.id] && this.synced.has(n.id)).map(n => this.synced.get(n.id).path)));
      const cur = this.synced.get(t.current); ls.set('zb-current', cur ? cur.path : '');
      if (problems.length) {
        // Etwas hat nicht geklappt: anzeigen, was wirklich auf der Festplatte liegt
        toast(problems[0]);
        try { this._reload(await this.api.list()); } catch (e) { console.error(e); }
        treeReloaded();
      } else if (renamed) { renderExplorer(); updateCrumb(); }
    },
    loadFile(id) {
      return this.run(async () => {
        const s = this.synced.get(id); if (!s) return null;          // neu angelegt, noch nicht auf der Festplatte
        const text = await this.api.read(s.path); if (text == null || !text.trim()) return null;
        let o;
        try { o = JSON.parse(text); }
        catch (e) {
          // Beschädigte Datei beiseitelegen, damit das nächste Speichern sie nicht überschreibt
          await this.api.rename(s.path, s.path + '.defekt').catch(() => {});
          throw new Error('Datei ist beschädigt');
        }
        for (const [r, d] of Object.entries((o && o.images) || {})) if (typeof d === 'string' && d.startsWith('data:image/') && !/["\\]/.test(d)) this.imgs[r] = d;
        return (o && o.doc) || (o && Array.isArray(o.items) ? o : null);
      });
    },
    saveFile(id, str) {
      return this.run(async () => {
        if (!this.synced.has(id)) await this._sync();
        const s = this.synced.get(id); if (!s) return;                // Datei wurde inzwischen gelöscht
        // Die Bilder, die in der Zeichnung vorkommen, wandern mit in die Datei
        let imgs = ''; const seen = new Set();
        for (const m of str.matchAll(/"ref":"([^"\\]+)"/g)) {
          const r = m[1]; if (seen.has(r) || !this.imgs[r]) continue;
          seen.add(r); imgs += (imgs ? ',' : '') + JSON.stringify(r) + ':"' + this.imgs[r] + '"';
        }
        await this.api.write(s.path, '{"app":"zibloo","version":1,"doc":' + str + ',"images":{' + imgs + '}}');
      });
    },
    async putImage(blob) { const ref = 'img:' + uid(); this.imgs[ref] = await blobToDataURL(blob); return ref; }
  };

  const Store = {
    mode: 'memory', col: null, assets: null, idb: null, parts: {}, mem: { kv: {}, img: {} },
    async init() {
      if (DESKTOP && DESKTOP.fs) {
        try { Disk.root = await DESKTOP.fs.root(); Disk.api = DESKTOP.fs; this.mode = 'disk'; return; }
        catch (e) { console.error('Dokumente\\Zibloo nicht verfügbar', e); }
      }
      if (window.claude && typeof window.claude.use === 'function') {
        try {
          const [db, user] = await Promise.all([withTimeout(window.claude.use('db'), 10000), withTimeout(window.claude.use('user'), 10000)]);
          if (db && user) {
            const id = await withTimeout(user.id(), 6000);
            if (id) {
              const col = db.collection('data/users/' + id);
              const t = await withTimeout(col.doc('tree').get(), 10000);
              if (t) { this.col = col; this.mode = 'cloud'; this.assets = await withTimeout(window.claude.use('assets'), 6000); }
            }
          }
        } catch (e) { console.warn('Claude-Speicher nicht verfügbar', e); }
      }
      try { this.idb = await idbOpen(); if (this.mode !== 'cloud') this.mode = 'local'; } catch (e) { console.warn('Browser-Speicher nicht verfügbar', e); }
    },
    async kvGet(k) { return this.idb ? idbDo(this.idb, 'kv', 'readonly', s => s.get(k)) : this.mem.kv[k]; },
    async kvSet(k, v) { if (this.idb) return idbDo(this.idb, 'kv', 'readwrite', s => s.put(v, k)); this.mem.kv[k] = v; },
    async kvDel(k) { if (this.idb) return idbDo(this.idb, 'kv', 'readwrite', s => s.delete(k)); delete this.mem.kv[k]; },
    // Notfall-Kopie im Browser: wird vor jedem Speichern in die Cloud sofort lokal geschrieben.
    async journalGet(k) { if (!this.idb) return null; try { const j = await this.kvGet('journal:' + k); return j ? JSON.parse(j) : null; } catch (e) { return null; } },
    async journalSet(k, t, str) { if (!this.idb) return; try { await this.kvSet('journal:' + k, JSON.stringify({ t, s: str })); } catch (e) {} },
    needsPush: {},
    async loadTree() {
      if (this.mode === 'disk') return Disk.loadTree();
      if (this.mode === 'cloud') {
        const d = await this.col.doc('tree').get(), j = await this.journalGet('tree');
        const ct = d.exists ? (d.data().t || 0) : 0;
        if (j && j.t > ct) { this.needsPush.tree = true; return JSON.parse(j.s); }
        return d.exists ? JSON.parse(d.data().json) : null;
      }
      const s = await this.kvGet('tree'); return s ? JSON.parse(s) : null;
    },
    async saveTree(t) {
      if (this.mode === 'disk') return Disk.sync();
      const s = JSON.stringify(t), now = Date.now();
      if (this.mode === 'cloud') { await this.journalSet('tree', now, s); return this.col.doc('tree').set({ json: s, t: now }); }
      return this.kvSet('tree', s);
    },
    async loadFile(id) {
      if (this.mode === 'disk') return Disk.loadFile(id);
      if (this.mode === 'cloud') {
        const m = await this.col.doc('f_' + id).get(), j = await this.journalGet('f_' + id);
        const ct = m.exists ? (m.data().t || 0) : 0;
        if (m.exists) {
          const n = m.data().parts || 0, parts = [];
          for (let i = 0; i < n; i++) { const d = await this.col.doc(`f_${id}_${i}`).get(); parts.push(d.exists ? d.data().s : ''); }
          this.parts[id] = parts;
        }
        // Die Browser-Kopie ist neuer (z. B. nach einem Absturz) → die nehmen und gleich nachspeichern
        if (j && j.t > ct) { this.needsPush[id] = true; try { return JSON.parse(j.s); } catch (e) {} }
        if (!m.exists) return null;
        try { return JSON.parse(this.parts[id].join('')); } catch (e) { return null; }
      }
      const s = await this.kvGet('file:' + id); return s ? JSON.parse(s) : null;
    },
    async saveFile(id, str) {
      if (this.mode === 'disk') return Disk.saveFile(id, str);
      if (this.mode === 'cloud') {
        // in Stücke teilen (max. 256 KB pro Eintrag), nur geänderte Stücke schreiben
        const now = Date.now();
        await this.journalSet('f_' + id, now, str);
        const CH = 100000, n = Math.max(1, Math.ceil(str.length / CH)), old = this.parts[id] || [], parts = [];
        for (let i = 0; i < n; i++) {
          const p = str.slice(i * CH, (i + 1) * CH); parts.push(p);
          if (old[i] !== p) await this.col.doc(`f_${id}_${i}`).set({ s: p });
        }
        await this.col.doc('f_' + id).set({ parts: n, t: now });
        for (let i = n; i < old.length; i++) await this.col.doc(`f_${id}_${i}`).delete();
        this.parts[id] = parts; return;
      }
      return this.kvSet('file:' + id, str);
    },
    async deleteFile(id) {
      if (this.mode === 'disk') return;   // erledigt der Abgleich des Baums (Papierkorb)
      if (this.mode === 'cloud') {
        const m = await this.col.doc('f_' + id).get(); const n = m.exists ? (m.data().parts || 0) : 0;
        for (let i = 0; i < n; i++) await this.col.doc(`f_${id}_${i}`).delete();
        await this.col.doc('f_' + id).delete(); delete this.parts[id];
        if (this.idb) { try { await this.kvDel('journal:f_' + id); } catch (e) {} }
        return;
      }
      return this.kvDel('file:' + id);
    },
    async putImage(blob) {
      if (this.mode === 'disk') return Disk.putImage(blob);
      if (this.mode === 'cloud') {
        if (this.assets) { try { const r = await this.assets.upload(blob); return 'asset:' + r.id; } catch (e) { console.warn('Upload', e); } }
        return await blobToDataURL(blob);
      }
      if (this.idb) { const k = uid(); await idbDo(this.idb, 'img', 'readwrite', s => s.put(blob, k)); return 'idb:' + k; }
      const k = uid(); this.mem.img[k] = blob; return 'mem:' + k;
    },
    async imageBlob(ref) {
      if (this.mode === 'disk') return Disk.imgs[ref] ? dataURLtoBlob(Disk.imgs[ref]) : null;
      if (ref.startsWith('idb:') && this.idb) return idbDo(this.idb, 'img', 'readonly', s => s.get(ref.slice(4)));
      if (ref.startsWith('mem:')) return this.mem.img[ref.slice(4)];
      return null;
    },
    async imageURL(ref) {
      if (ref.startsWith('asset:')) return '/_blob/' + ref.slice(6);
      if (ref.startsWith('data:') || ref.startsWith('blob:')) return ref;
      if (this.mode === 'disk') return Disk.imgs[ref] || null;
      const b = await this.imageBlob(ref); return b ? URL.createObjectURL(b) : null;
    }
  };

  // Bilder-Cache
  const imgCache = new Map();
  function loadImg(ref) {
    let c = imgCache.get(ref); if (c) return c.p;
    c = { img: new Image(), ok: false }; imgCache.set(ref, c);
    c.p = (async () => {
      const url = await Store.imageURL(ref); if (!url) return null;
      await new Promise(r => { c.img.onload = () => { c.ok = true; r(); }; c.img.onerror = () => r(); c.img.src = url; });
      render(); return c.ok ? c.img : null;
    })().catch(() => null);
    return c.p;
  }

  // =====================================================================
  // Verlauf
  // =====================================================================
  const snap = () => items.map(it => ({ ...it, points: it.points ? it.points.map(p => ({ ...p })) : undefined }));
  function pushUndo(state) { undoStack.push(state || snap()); if (undoStack.length > 150) undoStack.shift(); redoStack = []; }
  function undo() { if (!undoStack.length) return; redoStack.push(snap()); items = undoStack.pop(); sel = null; ui(); render(); }
  function redo() { if (!redoStack.length) return; undoStack.push(snap()); items = redoStack.pop(); sel = null; ui(); render(); }

  // =====================================================================
  // Geometrie
  // =====================================================================
  // Text kann drei Zusätze tragen: head (Überschrift 1–3), u (unterstrichen), list (Checkliste: jede Zeile ein
  // Kästchen; done[i] sagt, ob Zeile i abgehakt ist).
  const H_SIZE = { 1: 32, 2: 24, 3: 19 }, TEXT_SIZE = 16, CHECK_GREEN = '#2e9e5b';
  const textFont = it => `${it.head ? 700 : 600} ${it.size}px "Segoe UI", system-ui, Arial, sans-serif`;
  const listIndent = it => it.list ? Math.round(it.size * 1.55) : 0;   // Platz für das Kästchen links vom Text
  // Ausrichtung: freier Text ist ohne Angabe linksbündig, Text in Formen zentriert. Gespeichert wird nur eine Abweichung.
  const alignOf = it => it.align || (it.type === 'shape' ? 'center' : 'left');
  const alignShift = (it, free) => alignOf(it) === 'center' ? free / 2 : alignOf(it) === 'right' ? free : 0;
  const shapeFont = it => `500 ${it.size}px "Segoe UI", system-ui, Arial, sans-serif`;
  const lh = it => it.snap ? Math.max(1, Math.ceil(it.size * 1.15 / GRID)) * GRID : it.size * 1.25;
  function snapText(it) { if (!it.snap) return; it.x = Math.round((it.x - TX) / GRID) * GRID + TX; it.y = Math.round(it.y / GRID) * GRID; }
  const connectable = it => it.type === 'shape' || it.type === 'image' || it.type === 'text';
  const center = b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

  function ptsBox(pts, pad) {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const p of pts) { x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y); x2 = Math.max(x2, p.x); y2 = Math.max(y2, p.y); }
    return { x: x1 - pad, y: y1 - pad, w: x2 - x1 + 2 * pad, h: y2 - y1 + 2 * pad };
  }
  function bbox(it) {
    if (it.type === 'image' || it.type === 'shape') return { x: it.x, y: it.y, w: it.w, h: it.h };
    if (it.type === 'text') {
      const rows = textRows(it), w = it.wrap || Math.max(10, ...rows.map(r => r.w));
      return { x: it.x, y: it.y, w: w + listIndent(it), h: rows.length * lh(it) };
    }
    if (it.type === 'link') { const p = linkPath(it); return p ? ptsBox(p, it.size / 2 + 6) : { x: 0, y: 0, w: 0, h: 0 }; }
    const b = ptsBox(it.points, it.size / 2); b.x += it.x; b.y += it.y; return b;
  }
  function edgePoint(it, toward) {
    const b = bbox(it), c = center(b), dx = toward.x - c.x, dy = toward.y - c.y;
    if (!dx && !dy) return c;
    const hw = b.w / 2 + 3, hh = b.h / 2 + 3;
    const t = (it.type === 'shape' && it.shape === 'ellipse')
      ? 1 / Math.sqrt((dx / hw) ** 2 + (dy / hh) ** 2)
      : Math.min(hw / Math.abs(dx || 1e-9), hh / Math.abs(dy || 1e-9));
    return { x: c.x + dx * t, y: c.y + dy * t };
  }
  function linkPath(l) {
    const a = byId(l.from), b = byId(l.to); if (!a || !b) return null;
    const ba = bbox(a), bb = bbox(b), ca = center(ba), cb = center(bb);
    if (l.style === 'elbow' && bb.y >= ba.y + ba.h + 4) {
      const y1 = ba.y + ba.h, y2 = bb.y, my = y1 + (y2 - y1) / 2;
      return [{ x: ca.x, y: y1 }, { x: ca.x, y: my }, { x: cb.x, y: my }, { x: cb.x, y: y2 }];
    }
    return [edgePoint(a, cb), edgePoint(b, ca)];
  }
  function segDist(px, py, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
    let t = l ? ((px - a.x) * dx + (py - a.y) * dy) / l : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
  }
  function polyDist(px, py, pts) {
    if (pts.length === 1) return Math.hypot(px - pts[0].x, py - pts[0].y);
    let m = Infinity; for (let i = 1; i < pts.length; i++) m = Math.min(m, segDist(px, py, pts[i - 1], pts[i])); return m;
  }
  function hit(it, x, y) {
    if (it.type === 'stroke') return polyDist(x - it.x, y - it.y, it.points) <= it.size / 2 + 5;
    if (it.type === 'link') { const p = linkPath(it); return p ? polyDist(x, y, p) <= it.size / 2 + 5 : false; }
    const b = bbox(it);
    return x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 4 && y <= b.y + b.h + 4;
  }
  function topHit(x, y, f) {
    for (let pass = 0; pass < 2; pass++)
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        if ((it.type === 'link') !== (pass === 1)) continue;
        if (f && !f(it)) continue;
        if (hit(it, x, y)) return it;
      }
    return null;
  }
  function wrapLines(text, maxW, it) {
    ctx.save(); ctx.font = shapeFont(it); const out = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const w of para.split(' ')) {
        const test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test;
      }
      out.push(line);
    }
    ctx.restore(); return out;
  }
  // Zeilen eines freien Textes. Ohne feste Breite ist jede Zeile ein Absatz (wie getippt). Hat der Text eine
  // Breite (it.wrap, gezogen am Anfasser rechts), werden lange Absätze an Wortgrenzen umbrochen – genauso wie
  // im Eingabefeld beim Tippen. Jede Zeile: { s: Text, w: Breite, para: Nummer des Absatzes, first: erste Zeile davon }
  const rowCache = new WeakMap();
  function textRows(it) {
    const key = it.text + '\u0000' + textFont(it) + '\u0000' + (it.wrap || 0);
    const c = rowCache.get(it); if (c && c.key === key) return c.rows;
    ctx.save(); ctx.font = textFont(it);
    const W = s => ctx.measureText(s).width, rows = [];
    it.text.split('\n').forEach((p, para) => {
      let first = true;
      const push = l => { const s = l.replace(/\s+$/, ''); rows.push({ s, w: W(s), para, first }); first = false; };
      if (!it.wrap) return rows.push({ s: p, w: W(p), para, first });
      let line = '';
      for (let part of p.match(/\S+\s*|\s+/g) || ['']) {
        if (W((line + part).replace(/\s+$/, '')) <= it.wrap) { line += part; continue; }
        if (line) { push(line); line = ''; }
        // Ein Wort, das allein schon zu lang ist, wird mitten im Wort getrennt
        while (part.trim().length > 1 && W(part.replace(/\s+$/, '')) > it.wrap) {
          let n = 1; while (n < part.length && W(part.slice(0, n + 1)) <= it.wrap) n++;
          push(part.slice(0, n)); part = part.slice(n);
        }
        line = part;
      }
      push(line);
    });
    ctx.restore();
    rowCache.set(it, { key, rows });
    return rows;
  }

  // =====================================================================
  // Zeichnen
  // =====================================================================
  // Auf dunklem Papier werden (fast) unbunte Farben in der Helligkeit umgekehrt: Schwarz erscheint weiß
  // und umgekehrt. So bleibt alles lesbar, und der Export auf weißem Papier sieht aus wie gewohnt.
  const inkCache = new Map();
  function ink(c) {
    if (!TH.dark || typeof c !== 'string') return c;
    let r = inkCache.get(c); if (r) return r;
    const m = /^#([0-9a-f]{6})$/i.exec(c);
    r = c;
    if (m) {
      const n = parseInt(m[1], 16), ch = [n >> 16 & 255, n >> 8 & 255, n & 255];
      const mx = Math.max(...ch), mn = Math.min(...ch);
      if (mx - mn <= 48) { const d = 255 - mx - mn; r = '#' + ch.map(v => Math.max(0, Math.min(255, v + d)).toString(16).padStart(2, '0')).join(''); }
    }
    inkCache.set(c, r); return r;
  }
  function mixRGB(hex, to, a) {
    const n = parseInt(hex.replace('#', ''), 16), t = to === 'w' ? TH.tint : TH.edge;
    return [n >> 16 & 255, n >> 8 & 255, n & 255].map((v, i) => Math.round(v + (t[i] - v) * a));
  }
  function mix(hex, to, a) { const c = mixRGB(hex, to, a); return `rgb(${c[0]},${c[1]},${c[2]})`; }
  const shapeFillAmount = it => it.shape === 'note' ? (TH.dark ? 0.2 : 0.35) : 0.72;
  // Schriftfarbe in Formen: dunkel auf hellen Flächen, hell auf dunklen
  function shapeInk(it) {
    const c = mixRGB(ink(it.color), 'w', shapeFillAmount(it));
    return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255 > 0.5 ? '#1d2733' : '#f1eeff';
  }
  function rr(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function drawShape(g, it) {
    const { x, y, w, h } = it, note = it.shape === 'note', col = ink(it.color);
    g.save();
    g.fillStyle = mix(col, 'w', shapeFillAmount(it)); g.strokeStyle = mix(col, 'k', 0.35); g.lineWidth = 1.5;
    if (note) { g.shadowColor = 'rgba(0,0,0,0.18)'; g.shadowBlur = 8; g.shadowOffsetY = 3; rr(g, x, y, w, h, 3); g.fill(); g.shadowColor = 'transparent'; }
    else if (it.shape === 'ellipse') { g.beginPath(); g.ellipse(x + w / 2, y + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
    else { rr(g, x, y, w, h, 8); g.fill(); g.stroke(); }
    if (it.text && !it.editing) {
      const lines = wrapLines(it.text, w - 16, it), L = it.size * 1.25;
      g.font = shapeFont(it); g.fillStyle = shapeInk(it); g.textAlign = 'left'; g.textBaseline = 'middle';
      rr(g, x, y, w, h, 8); g.clip();
      let ty = y + h / 2 - (lines.length * L) / 2 + L / 2;
      for (const l of lines) {
        const lw = g.measureText(l).width, lx = x + 8 + alignShift(it, w - 16 - lw);
        g.fillText(l, lx, ty);
        if (it.u && l) {
          const uy = Math.round(ty + it.size * 0.5) + 0.5;
          g.strokeStyle = g.fillStyle; g.lineWidth = Math.max(1, it.size / 14);
          g.beginPath(); g.moveTo(lx, uy); g.lineTo(lx + lw, uy); g.stroke();
        }
        ty += L;
      }
    }
    g.restore();
  }
  // Freier Text: Zeilen, bei Checklisten mit Kästchen davor. boxesOnly: nur die Kästchen (während des Tippens,
  // den Text zeigt dann das Eingabefeld).
  function drawText(g, it, boxesOnly) {
    const col = ink(it.color), L = lh(it), ind = listIndent(it);
    g.save(); g.font = textFont(it); g.textBaseline = 'middle';
    // Ausrichtung innerhalb des Textblocks; die Kästchen einer Checkliste bleiben links in einer Spalte
    // Bei fester Breite wird innerhalb dieser Breite ausgerichtet, sonst innerhalb der längsten Zeile.
    // Umbrochene Absätze einer Checkliste haben ihr Kästchen nur vor der ersten Zeile.
    const rows = textRows(it), paras = it.text.split('\n'), maxW = it.wrap || Math.max(0, ...rows.map(r => r.w));
    rows.forEach((row, i) => {
      const l = row.s, cy = it.y + (i + 0.5) * L, done = !!(it.list && it.done && it.done[row.para]);
      g.globalAlpha = 1;   // die Blässe einer abgehakten Zeile darf nicht auf die nächste abfärben
      if (it.list && row.first && paras[row.para].trim()) {
        const b = Math.round(it.size * 0.95), bx = it.x + 1, by = Math.round(cy - b / 2);
        g.save(); g.lineWidth = Math.max(1.5, it.size / 10); rr(g, bx, by, b, b, b * 0.22);
        if (done) {
          g.fillStyle = CHECK_GREEN; g.fill();
          g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
          g.beginPath(); g.moveTo(bx + b * 0.24, by + b * 0.53); g.lineTo(bx + b * 0.43, by + b * 0.72); g.lineTo(bx + b * 0.77, by + b * 0.3); g.stroke();
        } else { g.strokeStyle = col; g.stroke(); }
        g.restore();
      }
      if (boxesOnly || !l) return;
      const w = row.w, tx = it.x + ind + alignShift(it, maxW - w);
      g.globalAlpha = done ? 0.5 : 1; g.fillStyle = g.strokeStyle = col; g.lineWidth = Math.max(1, it.size / 14);
      g.fillText(l, tx, cy);
      if (it.u || done) {
        g.beginPath();
        if (it.u) { const uy = Math.round(cy + it.size * 0.5) + 0.5; g.moveTo(tx, uy); g.lineTo(tx + w, uy); }
        if (done) { const sy = Math.round(cy) + 0.5; g.moveTo(tx, sy); g.lineTo(tx + w, sy); }   // Erledigtes ist durchgestrichen
        g.stroke();
      }
    });
    g.restore();
  }
  // Auf welches Kästchen einer Checkliste zeigt p? Liefert die Zeilennummer oder -1.
  function checkLineAt(it, p) {
    if (!it || it.type !== 'text' || !it.list) return -1;
    if (p.x < it.x - 4 || p.x > it.x + listIndent(it)) return -1;
    const rows = textRows(it), lines = it.text.split('\n'), i = Math.floor((p.y - it.y) / lh(it));
    if (i < 0 || i >= rows.length || !rows[i].first) return -1;
    return lines[rows[i].para].trim() ? rows[i].para : -1;
  }
  function toggleCheck(it, i) {
    pushUndo();
    const d = (it.done || []).slice(); while (d.length <= i) d.push(false);
    d[i] = !d[i]; it.done = d;      // immer ein neues Feld: ältere Rückgängig-Stände teilen sich das alte
    sel = it; ui(); render();
  }
  // Beim Tippen in einer Checkliste die Haken bei ihren Zeilen halten, auch wenn Zeilen dazukommen oder wegfallen
  function remapDone(oldLines, newLines, oldDone) {
    const max = Math.min(oldLines.length, newLines.length);
    let p = 0; while (p < max && oldLines[p] === newLines[p]) p++;
    let s = 0; while (s < max - p && oldLines[oldLines.length - 1 - s] === newLines[newLines.length - 1 - s]) s++;
    const out = [];
    for (let i = 0; i < newLines.length; i++) {
      if (i < p) out.push(!!oldDone[i]);
      else if (i >= newLines.length - s) out.push(!!oldDone[oldLines.length - (newLines.length - i)]);
      else { const j = i; out.push(j < oldLines.length - s ? !!oldDone[j] : false); }
    }
    return out;
  }
  function drawLink(g, it) {
    const p = linkPath(it); if (!p) return;
    g.save(); g.strokeStyle = g.fillStyle = ink(it.color); g.lineWidth = it.size; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(p[0].x, p[0].y); for (let i = 1; i < p.length; i++) g.lineTo(p[i].x, p[i].y); g.stroke();
    if (it.arrow) {
      const a = p[p.length - 2], b = p[p.length - 1], ang = Math.atan2(b.y - a.y, b.x - a.x), L = 9 + it.size * 2.5;
      g.beginPath(); g.moveTo(b.x, b.y);
      g.lineTo(b.x - L * Math.cos(ang - 0.4), b.y - L * Math.sin(ang - 0.4));
      g.lineTo(b.x - L * Math.cos(ang + 0.4), b.y - L * Math.sin(ang + 0.4)); g.closePath(); g.fill();
    }
    g.restore();
  }
  function drawItem(g, it) {
    if (it.type === 'image') {
      const c = imgCache.get(it.ref);
      if (c && c.ok) g.drawImage(c.img, it.x, it.y, it.w, it.h);
      else { if (!c) loadImg(it.ref); g.save(); g.fillStyle = TH.ph; g.fillRect(it.x, it.y, it.w, it.h); g.fillStyle = TH.phText; g.font = '13px sans-serif'; g.fillText(T('Bild lädt…'), it.x + 8, it.y + 20); g.restore(); }
      return;
    }
    if (it.type === 'shape') return drawShape(g, it);
    if (it.type === 'link') return drawLink(g, it);
    if (it.type === 'text') return drawText(g, it);
    g.save(); g.translate(it.x, it.y);
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = ink(it.color); g.lineWidth = it.size;
    const p = it.points; g.beginPath(); g.moveTo(p[0].x, p[0].y);
    if (p.length === 1) g.lineTo(p[0].x + 0.01, p[0].y);
    for (let i = 1; i < p.length - 1; i++) { const mx = (p[i].x + p[i + 1].x) / 2, my = (p[i].y + p[i + 1].y) / 2; g.quadraticCurveTo(p[i].x, p[i].y, mx, my); }
    if (p.length > 1) g.lineTo(p[p.length - 1].x, p[p.length - 1].y);
    if (it.kind === 'marker') {
      // „Multiplizieren“ wirkt nur auf hellem Grund. Auf dunklem Papier kommt deshalb zuerst eine leuchtende
      // Schicht darunter – außer über Bildern, dort soll der Marker den Text genauso erhalten wie im Export.
      if (TH.dark) {
        g.save(); g.globalAlpha = 0.5;
        if (imgsBelow.length) {
          const path = new Path2D(); path.rect(-1e7 - it.x, -1e7 - it.y, 2e7, 2e7);
          for (const im of imgsBelow) path.rect(im.x - it.x, im.y - it.y, im.w, im.h);
          g.clip(path, 'evenodd');
        }
        g.stroke(); g.restore();
      }
      g.globalAlpha = 0.45; g.globalCompositeOperation = 'multiply';
    }
    g.stroke(); g.restore();
  }
  let imgsBelow = [];   // Bilder, die beim Zeichnen bereits unter dem aktuellen Element liegen
  function drawAll(g) {
    for (const it of items) if (it.type === 'link') drawItem(g, it);
    imgsBelow = [];
    for (const it of items) {
      if (it.type === 'link') continue;
      if (it.editing && it.type === 'text') { if (it.list) drawText(g, it, true); continue; }
      drawItem(g, it); if (it.type === 'image') imgsBelow.push(it);
    }
  }
  function drawGrid(g, x, y, w, h) {
    if (!showGrid) return;
    g.save(); g.strokeStyle = TH.grid; g.lineWidth = 1; g.beginPath();
    for (let gx = Math.floor(x / GRID) * GRID; gx <= x + w; gx += GRID) { g.moveTo(gx + 0.5, y); g.lineTo(gx + 0.5, y + h); }
    for (let gy = Math.floor(y / GRID) * GRID; gy <= y + h; gy += GRID) { g.moveTo(x, gy + 0.5); g.lineTo(x + w, gy + 0.5); }
    g.stroke(); g.restore();
  }
  // Anfasser: bei Bildern und Formen unten rechts (Größe), bei freiem Text rechts in der Mitte (Breite)
  const hasHandle = it => it && (it.type === 'image' || it.type === 'shape' || (it.type === 'text' && !it.editing));
  const handle = it => {
    if (it.type === 'text') { const b = bbox(it); return { x: b.x + b.w + 4 - 6, y: b.y + b.h / 2 - 6, s: 12 }; }
    return { x: it.x + it.w - 2, y: it.y + it.h - 2, s: 12 };
  };
  const handleCursor = it => it.type === 'text' ? 'ew-resize' : 'nwse-resize';
  const inHandle = (it, p) => { const h = handle(it); return p.x >= h.x - 4 && p.x <= h.x + h.s + 4 && p.y >= h.y - 4 && p.y <= h.y + h.s + 4; };

  function render() {
    const d = dpr();
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = TH.paper; ctx.fillRect(0, 0, cv.width / d, cv.height / d);
    ctx.translate(-view.x, -view.y);
    drawGrid(ctx, view.x, view.y, cv.width / d, cv.height / d);
    drawAll(ctx);
    if (action && action.type === 'connect') {
      const c = center(bbox(action.from));
      ctx.save(); ctx.strokeStyle = TH.accent; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(action.cx, action.cy); ctx.stroke(); ctx.restore();
    }
    if (sel && items.includes(sel) && !(sel.editing && sel.type === 'text')) {
      ctx.save();
      if (sel.type === 'link') {
        const p = linkPath(sel);
        if (p) { ctx.strokeStyle = TH.accentSoft; ctx.lineWidth = sel.size + 8; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y); for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y); ctx.stroke(); }
      } else {
        const b = bbox(sel);
        ctx.strokeStyle = TH.accent; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
        ctx.strokeRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8); ctx.setLineDash([]);
        if (hasHandle(sel)) { ctx.fillStyle = TH.accent; const h = handle(sel); ctx.fillRect(h.x, h.y, h.s, h.s); }
      }
      ctx.restore();
    }
    // Fundstelle der Notizsuche kurz golden einrahmen
    const fl = flashId && byId(flashId);
    if (fl) {
      const b = bbox(fl);
      ctx.save(); ctx.strokeStyle = '#ffc857'; ctx.lineWidth = 3;
      rr(ctx, b.x - 10, b.y - 10, b.w + 20, b.h + 20, 9); ctx.stroke(); ctx.restore();
    }
    hint.style.display = (items.length || !ready) ? 'none' : 'flex';
    scheduleMini();
    scheduleSave();
  }
  function fit() {
    const r = wrap.getBoundingClientRect(), d = dpr();
    cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
    cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
    render();
  }

  // =====================================================================
  // Bilder einfügen
  // =====================================================================
  async function addFile(f, at) {
    if (!f || !f.type || !f.type.startsWith('image/')) return;
    const url = URL.createObjectURL(f), img = new Image();
    await new Promise(r => { img.onload = r; img.onerror = r; img.src = url; });
    if (!img.naturalWidth) return toast(T('Bild konnte nicht gelesen werden.'));
    let ref;
    try { ref = await Store.putImage(f); } catch (e) { ref = url; }
    imgCache.set(ref, { img, ok: true, p: Promise.resolve(img) });
    const r = wrap.getBoundingClientRect();
    const sc = Math.min(1, (r.width * 0.8) / img.naturalWidth, (r.height * 0.8) / img.naturalHeight);
    const w = img.naturalWidth * sc, h = img.naturalHeight * sc;
    let x, y;
    if (at) { x = at.x - w / 2; y = at.y - h / 2; }
    else { const off = (pasteCount++ % 8) * 24; x = view.x + (r.width - w) / 2 + off; y = view.y + (r.height - h) / 2 + off; }
    pushUndo();
    const it = { id: uid(), type: 'image', ref, x, y, w, h };
    items.push(it); sel = it; setTool('select'); render();
  }

  // =====================================================================
  // Text bearbeiten (freier Text und Text in Formen)
  // =====================================================================
  function startEdit(it, isNew, atEnd, sync) {   // atEnd: Cursor ans Ende statt alles markieren (Diktieren); sync: siehe textAt
    if (editing) return;
    const before = snap(), orig = it.text, isShape = it.type === 'shape';
    if (isNew && !isShape) pushUndo(before);
    it.editing = true; sel = it;
    const ta = document.createElement('textarea');
    ta.className = 'edit' + (isShape ? ' shape' : ''); ta.value = it.text; ta.spellcheck = false;
    editing = { it, ta };
    const place = () => {
      if (isShape) {
        const L = it.size * 1.25, n = wrapLines(ta.value || ' ', it.w - 16, it).length;
        ta.style.left = (it.x - view.x) + 'px'; ta.style.top = (it.y - view.y) + 'px';
        ta.style.width = it.w + 'px'; ta.style.height = it.h + 'px';
        ta.style.font = shapeFont(it); ta.style.lineHeight = L + 'px'; ta.style.color = shapeInk(it);
        ta.style.padding = `${Math.max(2, (it.h - n * L) / 2 - 1)}px 8px 0`;
        ta.style.textDecoration = it.u ? 'underline' : 'none';
        ta.style.textAlign = alignOf(it);
      } else {
        ta.style.left = (it.x + listIndent(it) - view.x - 1) + 'px'; ta.style.top = (it.y - view.y - 1) + 'px';
        ta.style.textDecoration = it.u ? 'underline' : 'none';
        ta.style.font = textFont(it); ta.style.lineHeight = lh(it) + 'px'; ta.style.color = ink(it.color);
        ctx.save(); ctx.font = textFont(it);
        const w = Math.max(...ta.value.split('\n').map(l => ctx.measureText(l).width));
        ctx.restore();
        ta.style.textAlign = alignOf(it);
        ta.style.whiteSpace = it.wrap ? 'pre-wrap' : '';
        ta.style.overflowWrap = it.wrap ? 'anywhere' : '';
        if (it.wrap) {
          // Feste Breite: Der Inhaltsbereich ist genau so breit wie beim Zeichnen, also brechen die Zeilen gleich um
          const pad = 4;
          ta.style.left = (it.x + listIndent(it) - view.x - pad - 1) + 'px';
          ta.style.padding = `0 ${pad}px`; ta.style.width = (it.wrap + 2 * pad + 2) + 'px';
          ta.style.height = (textRows(it).length * lh(it) + 2) + 'px';
          return;
        }
        if (alignOf(it) === 'left') {
          ta.style.padding = '0'; ta.style.width = Math.max(60, w + it.size) + 'px';
        } else {
          // Mittig/rechts: der Inhaltsbereich des Eingabefelds ist genau so breit wie die längste Zeile,
          // damit die Zeilen beim Tippen dort stehen, wo sie danach gezeichnet werden
          const pad = 4;
          ta.style.left = (it.x + listIndent(it) - view.x - pad) + 'px';
          ta.style.padding = `0 ${pad}px`; ta.style.width = (Math.ceil(w) + 2 * pad + 2) + 'px';
        }
        ta.style.height = (ta.value.split('\n').length * lh(it) + 2) + 'px';
      }
    };
    editing.place = place;
    ta.addEventListener('input', () => {
      if (it.list) it.done = remapDone(it.text.split('\n'), ta.value.split('\n'), it.done || []);
      it.text = ta.value; place();
      if (it.list) render(); else scheduleSave();   // Checkliste: Kästchen der neuen Zeilen gleich mitzeichnen
    });
    ta.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); stopEdit(); return; }   // stopEdit statt blur: klappt auch, wenn das Fenster nicht vorn ist
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u') { e.preventDefault(); applyFmt('u'); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); toggleDictation(); return; }
      if (isShape) {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); stopEdit(); }
        else if (e.key === 'Tab') { e.preventDefault(); ta.dataset.next = 'child'; stopEdit(); }
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); stopEdit(); }
    });
    // Bearbeiten beenden. Läuft beim Verlassen des Eingabefelds – oder direkt aus stopEdit, denn ohne Fensterfokus
    // (z. B. beim Diktieren, während ein anderes Fenster vorn ist) meldet das Feld kein Verlassen.
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      const changed = !!(editing && editing.dirty);   // Format wurde während des Tippens geändert
      it.text = isShape ? ta.value.trim() : ta.value.replace(/\s+$/, '');
      if (it.done) it.done = it.done.slice(0, it.text.split('\n').length);
      it.editing = false; ta.remove(); editing = null;
      if (isShape) { if (!isNew && (it.text !== orig || changed)) pushUndo(before); }
      else if (!it.text) {
        items = items.filter(x => x !== it && !(x.type === 'link' && (x.from === it.id || x.to === it.id))); sel = null;
        if (isNew) undoStack.pop(); else pushUndo(before);
      } else if (!isNew && (it.text !== orig || changed)) pushUndo(before);
      render(); ui();
      if (ta.dataset.next === 'child' && items.includes(it)) addOrgChild(it);
    };
    editing.finish = finish;
    ta.addEventListener('blur', finish);
    wrap.appendChild(ta); place(); render(); ui();
    if (sync) ta.focus({ preventScroll: true });   // noch im Tippen des Fingers – sonst keine Tastatur auf dem iPhone
    setTimeout(() => {
      if (!ta.isConnected) return;
      ta.focus({ preventScroll: true });
      if (!isNew) { if (atEnd || sync) ta.setSelectionRange(ta.value.length, ta.value.length); else ta.select(); }
    }, 0);
  }
  const stopEdit = () => {
    if (!editing) return;
    const ed = editing;
    ed.ta.blur();
    if (editing === ed) ed.finish();   // kein Verlassen gemeldet (Fenster ohne Fokus) → selbst abschließen
  };

  // =====================================================================
  // Organigramm & Brainstorming
  // =====================================================================
  function newShape(shape, x, y, like) {
    const D = { rect: [160, 60], ellipse: [160, 80], note: [130, 130] }[shape];
    return {
      id: uid(), type: 'shape', shape, x, y,
      w: like ? like.w : D[0], h: like ? like.h : D[1],
      color: like ? like.color : S.colors[shape], text: '', size: like ? like.size : S.sizes[shape]
    };
  }
  const shapeLike = n => (n && n.type === 'shape') ? newShape(n.shape, 0, 0, n) : newShape('rect', 0, 0);
  const elbowLinks = () => items.filter(l => l.type === 'link' && l.style === 'elbow');
  function parentOf(n) { const l = elbowLinks().find(l => l.to === n.id); return l ? byId(l.from) : null; }
  function childrenOf(n) { return elbowLinks().filter(l => l.from === n.id).map(l => byId(l.to)).filter(Boolean).sort((a, b) => center(bbox(a)).x - center(bbox(b)).x); }
  function rootOf(n) { const seen = new Set([n.id]); let r = n; for (;;) { const p = parentOf(r); if (!p || seen.has(p.id)) return r; seen.add(p.id); r = p; } }
  function setPos(n, x, y) { const b = bbox(n); n.x += x - b.x; n.y += y - b.y; }
  function layoutTree(root) {
    const widths = new Map(), seen = new Set();
    const sw = n => {
      seen.add(n.id);
      const ch = childrenOf(n).filter(c => !seen.has(c.id));
      const cw = ch.map(sw);
      const w = Math.max(bbox(n).w, cw.length ? cw.reduce((a, b) => a + b, 0) + GAPX * (cw.length - 1) : 0);
      widths.set(n.id, { w, ch }); return w;
    };
    sw(root);
    const place = (n, cx, y) => {
      const b = bbox(n); setPos(n, cx - b.w / 2, y);
      const { ch } = widths.get(n.id); if (!ch.length) return;
      const total = ch.reduce((a, c) => a + widths.get(c.id).w, 0) + GAPX * (ch.length - 1);
      let left = cx - total / 2;
      for (const c of ch) { const w = widths.get(c.id).w; place(c, left + w / 2, y + b.h + GAPY); left += w + GAPX; }
    };
    const rb = bbox(root); place(root, rb.x + rb.w / 2, rb.y);
  }
  function viewCenter() { const r = wrap.getBoundingClientRect(); return { x: view.x + r.width / 2, y: view.y + r.height / 2 }; }
  function addRootBox(shape) {
    pushUndo(); const c = viewCenter(), n = newShape(shape, 0, 0);
    n.x = Math.round((c.x - n.w / 2) / GRID) * GRID; n.y = Math.round((c.y - n.h / 2 - 100) / GRID) * GRID;
    items.push(n); sel = n; setTool('select'); render(); startEdit(n, true); return n;
  }
  function addOrgChild(n, after) {
    if (!n) { addRootBox('rect'); toast(T('Erster Kasten – mit Tab legst du Untergeordnete an.')); return; }
    if (!connectable(n)) return toast(T('Bitte einen Kasten auswählen.'));
    stopEdit(); pushUndo();
    const c = shapeLike(n), b = bbox(n), kids = childrenOf(n);
    if (after) { const ab = bbox(after); c.x = ab.x + ab.w / 2 + 1 - c.w / 2; }
    else if (kids.length) { const lb = bbox(kids[kids.length - 1]); c.x = lb.x + lb.w + GAPX; }
    else c.x = b.x + b.w / 2 - c.w / 2;
    c.y = b.y + b.h + GAPY;
    items.push(c);
    items.push({ id: uid(), type: 'link', from: n.id, to: c.id, style: 'elbow', arrow: false, color: LINK_COLOR, size: 2 });
    layoutTree(rootOf(n));
    sel = c; setTool('select'); render(); startEdit(c, true);
  }
  function addOrgSibling(n) {
    if (!n) return addOrgChild(null);
    const p = parentOf(n);
    if (p) return addOrgChild(p, n);
    stopEdit(); pushUndo();
    const c = shapeLike(n), b = bbox(n); c.x = b.x + b.w + GAPX; c.y = b.y;
    items.push(c); sel = c; setTool('select'); render(); startEdit(c, true);
  }
  function addIdea(n) {
    if (!n) { addRootBox('ellipse'); toast(T('Hauptthema – mit „Neue Idee“ (I) kommen Ideen drumherum.')); return; }
    if (!connectable(n)) return toast(T('Bitte eine Form auswählen.'));
    stopEdit(); pushUndo();
    const count = items.filter(l => l.type === 'link' && l.style === 'mind' && l.from === n.id).length;
    const angles = [0, 180, 60, 240, 120, 300, 30, 210, 150, 330, 90, 270];
    const a = angles[count % 12] * Math.PI / 180, ring = Math.floor(count / 12);
    const b = bbox(n), c0 = center(b);
    const c = (n.type === 'shape') ? newShape(n.shape === 'ellipse' ? 'note' : n.shape, 0, 0) : newShape('note', 0, 0);
    if (c.shape === 'note') { c.w = 120; c.h = 90; }
    const R = Math.max(b.w, b.h) / 2 + 130 + ring * 110;
    c.x = c0.x + Math.cos(a) * R * 1.25 - c.w / 2; c.y = c0.y + Math.sin(a) * R * 0.8 - c.h / 2;
    items.push(c);
    items.push({ id: uid(), type: 'link', from: n.id, to: c.id, style: 'mind', arrow: false, color: LINK_COLOR, size: 2 });
    sel = c; setTool('select'); render(); startEdit(c, true);
  }
  $('orgChild').onclick = () => addOrgChild(sel && connectable(sel) ? sel : null);
  $('orgSib').onclick = () => addOrgSibling(sel && connectable(sel) ? sel : null);
  $('orgLayout').onclick = () => {
    if (!sel || !connectable(sel)) return toast(T('Erst einen Kasten des Organigramms auswählen.'));
    pushUndo(); layoutTree(rootOf(sel)); render();
  };
  $('idea').onclick = () => addIdea(sel && connectable(sel) ? sel : null);

  // =====================================================================
  // Maus / Stift
  // =====================================================================
  const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left + view.x, y: e.clientY - r.top + view.y, sx: e.clientX, sy: e.clientY }; };
  // ---------- Finger (Handy, Tablet) ----------
  // Ein Finger auf freier Fläche oder zwei Finger irgendwo verschieben die Ansicht. Doppeltippen = Doppelklick.
  // Texte werden erst beim Loslassen des Fingers geöffnet: nur dann zeigt das iPhone die Tastatur.
  const fingers = new Map();
  let lastTap = null;
  const fingerMid = () => { const f = [...fingers.values()]; return { x: (f[0].x + f[1].x) / 2, y: (f[0].y + f[1].y) / 2 }; };
  // Kommt ein zweiter Finger dazu, wird das Begonnene (Strich, neue Form, Verschieben) zurückgenommen
  function cancelForTwoFingers() {
    const a = action; action = null;
    if (!a) return;
    if ((a.type === 'draw' || a.type === 'newshape') && items.includes(a.it)) { items = items.filter(x => x !== a.it); undoStack.pop(); }
    else if (a.type === 'move') { a.it.x = a.ox; a.it.y = a.oy; }
  }
  function touchDown(e, p) {
    e.preventDefault();   // keine nachgeahmten Mausereignisse – die würden ein gerade geöffnetes Eingabefeld schließen
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size > 2) return true;
    if (fingers.size === 2) {
      cancelForTwoFingers();
      const m = fingerMid(); action = { type: 'pan2', mx: m.x, my: m.y, vx: view.x, vy: view.y }; render();
      return true;
    }
    const t = S.tool, now = Date.now(), hitIt = topHit(p.x, p.y);
    const dbl = !!lastTap && now - lastTap.t < 380 && Math.hypot(p.sx - lastTap.sx, p.sy - lastTap.sy) < 30;
    lastTap = dbl ? null : { t: now, sx: p.sx, sy: p.sy };
    const tap = { type: 'tap', p, sx: p.sx, sy: p.sy, vx: view.x, vy: view.y };
    if (dbl && (t === 'select' || t === 'text')) { action = { ...tap, dbl: true }; return true; }
    if (t === 'text' && checkLineAt(hitIt, p) < 0) { action = tap; return true; }
    if (t === 'select' && !hitIt && !(hasHandle(sel) && inHandle(sel, p))) {
      sel = null; ui(); render();
      action = { type: 'pan', sx: p.sx, sy: p.sy, vx: view.x, vy: view.y };
      return true;
    }
    return false;   // sonst wie mit der Maus (auswählen, verschieben, zeichnen …)
  }
  cv.addEventListener('pointerdown', e => {
    if (editing) { if (e.pointerType === 'touch') e.preventDefault(); stopEdit(); return; }
    const p = pos(e);
    cv.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch' && touchDown(e, p)) return;
    if (e.button === 1 || spaceDown) { action = { type: 'pan', sx: p.sx, sy: p.sy, vx: view.x, vy: view.y }; return; }
    if (e.button !== 0) return;
    const t = S.tool;
    if (t === 'select' || t === 'text') {
      // Klick auf ein Kästchen einer Checkliste: abhaken bzw. Haken entfernen
      const hitIt = topHit(p.x, p.y), line = checkLineAt(hitIt, p);
      if (line >= 0) { toggleCheck(hitIt, line); return; }
    }
    if (t === 'select') {
      if (hasHandle(sel) && inHandle(sel, p)) { action = { type: 'resize', it: sel, before: snap(), ratio: sel.h / sel.w, moved: false }; return; }
      const it = topHit(p.x, p.y);
      sel = it; ui();
      if (it && it.type !== 'link') action = { type: 'move', it, sx: p.x, sy: p.y, ox: it.x, oy: it.y, before: snap(), moved: false };
      render();
    } else if (t === 'marker' || t === 'pen') {
      pushUndo();
      const it = { id: uid(), type: 'stroke', kind: t, x: 0, y: 0, points: [{ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }], color: S.colors[t], size: S.sizes[t] };
      items.push(it); sel = null; action = { type: 'draw', it }; render();
    } else if (t === 'text') {
      if (textAt(p) === 'new') e.preventDefault();
    } else if (SHAPE_TOOLS.includes(t)) {
      pushUndo();
      const it = newShape(t, p.x, p.y); it.w = 0; it.h = 0;
      items.push(it); action = { type: 'newshape', it, sx: p.x, sy: p.y, dragged: false };
    } else if (t === 'connect') {
      const it = topHit(p.x, p.y, connectable);
      if (it) action = { type: 'connect', from: it, cx: p.x, cy: p.y };
      else toast(T('Auf eine Form klicken und zur nächsten ziehen.'));
    }
  });
  cv.addEventListener('pointermove', e => {
    const p = pos(e);
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!action) {
      if (S.tool === 'select' && !spaceDown) {
        let c = 'default';
        const over = topHit(p.x, p.y);
        if (hasHandle(sel) && inHandle(sel, p)) c = handleCursor(sel);
        else if (checkLineAt(over, p) >= 0) c = 'pointer';
        else if (over) c = 'move';
        cv.style.cursor = c;
      }
      return;
    }
    const a = action;
    if (a.type === 'tap' && fingers.size < 2 && Math.hypot(p.sx - a.sx, p.sy - a.sy) > 10) { a.type = 'pan'; lastTap = null; }   // doch kein Tippen: wischen
    if (a.type === 'pan') { view.x = a.vx - (p.sx - a.sx); view.y = a.vy - (p.sy - a.sy); render(); }
    else if (a.type === 'pan2') {
      if (fingers.size < 2) return;
      const m = fingerMid(); view.x = a.vx - (m.x - a.mx); view.y = a.vy - (m.y - a.my); render();
    }
    else if (a.type === 'move') {
      const it = a.it; it.x = a.ox + p.x - a.sx; it.y = a.oy + p.y - a.sy;
      if (it.type === 'text') snapText(it);
      else if (it.type === 'shape' && showGrid) { it.x = Math.round(it.x / (GRID / 2)) * (GRID / 2); it.y = Math.round(it.y / (GRID / 2)) * (GRID / 2); }
      a.moved = true; render();
    }
    else if (a.type === 'resize') {
      const it = a.it;
      if (it.type === 'text') {
        // Breite des Textes: die Zeilen brechen um, der Text wird dafür länger
        it.wrap = Math.round(Math.max(it.size * 2.5, p.x - it.x - listIndent(it)));
      }
      else if (it.type === 'image') { it.w = Math.max(20, p.x - it.x); it.h = it.w * a.ratio; }
      else { it.w = Math.max(40, p.x - it.x); it.h = Math.max(30, p.y - it.y); }
      a.moved = true; render();
    }
    else if (a.type === 'newshape') {
      if (Math.abs(p.x - a.sx) > 5 || Math.abs(p.y - a.sy) > 5) a.dragged = true;
      if (a.dragged) { a.it.x = Math.min(a.sx, p.x); a.it.y = Math.min(a.sy, p.y); a.it.w = Math.abs(p.x - a.sx); a.it.h = Math.abs(p.y - a.sy); render(); }
    }
    else if (a.type === 'connect') { a.cx = p.x; a.cy = p.y; render(); }
    else if (a.type === 'draw') {
      const pts = a.it.points, last = pts[pts.length - 1], q = { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };
      if (Math.hypot(q.x - last.x, q.y - last.y) > 1.5) {
        if (e.shiftKey && a.it.kind === 'marker') pts.splice(1, pts.length, { x: q.x, y: pts[0].y });
        else pts.push(q);
        render();
      }
    }
  });
  const endAction = e => {
    if (e) fingers.delete(e.pointerId);
    const a = action; action = null;
    if (!a) return;
    if (a.type === 'tap') { if (a.dbl) dblAt(a.p, true); else textAt(a.p, true); return; }
    if ((a.type === 'move' || a.type === 'resize') && a.moved) pushUndo(a.before);
    if (a.type === 'newshape') {
      const it = a.it;
      if (!a.dragged || it.w < 30 || it.h < 20) {
        const D = newShape(it.shape, 0, 0);
        it.w = D.w; it.h = D.h; it.x = a.sx - it.w / 2; it.y = a.sy - it.h / 2;
        if (showGrid) { it.x = Math.round(it.x / GRID) * GRID; it.y = Math.round(it.y / GRID) * GRID; }
      }
      sel = it; setTool('select'); render(); startEdit(it, true);
    }
    if (a.type === 'connect' && e) {
      const p = pos(e), to = topHit(p.x, p.y, connectable);
      if (to && to !== a.from) {
        pushUndo();
        items.push({ id: uid(), type: 'link', from: a.from.id, to: to.id, style: 'straight', arrow: true, color: S.colors.connect, size: S.sizes.connect });
      }
      render();
    }
    ui();
  };
  cv.addEventListener('pointerup', endAction);
  cv.addEventListener('pointercancel', e => { fingers.delete(e.pointerId); if (action && (action.type === 'draw' || action.type === 'newshape')) cancelForTwoFingers(); action = null; render(); });
  // Text-Werkzeug: in einen Text/eine Form klicken öffnet sie, sonst entsteht ein neuer Text.
  // sync: Eingabefeld sofort fokussieren (Finger: nur so erscheint die Tastatur). Liefert 'edit' oder 'new'.
  function textAt(p, sync) {
    const hitIt = topHit(p.x, p.y);
    if (hitIt && (hitIt.type === 'text' || hitIt.type === 'shape')) { startEdit(hitIt, false, false, sync); return 'edit'; }
    const it = { id: uid(), type: 'text', x: p.x, y: 0, text: '', color: S.colors.text, size: S.sizes.text, snap: showGrid };
    // Vorgewähltes Format (Überschrift, unterstrichen, Checkliste) gilt für genau diesen einen neuen Text
    if (S.fmt.head) { it.head = S.fmt.head; it.size = H_SIZE[it.head]; }
    if (S.fmt.u) it.u = true;
    if (S.fmt.list) it.list = true;
    if (S.fmt.align) it.align = S.fmt.align;
    S.fmt = {};
    it.y = p.y - it.size * 0.6;
    if (it.snap) { it.x = Math.floor(p.x / GRID) * GRID + TX; it.y = Math.floor(p.y / GRID) * GRID; }
    items.push(it); startEdit(it, true, false, sync);
    return 'new';
  }
  // Doppelklick / Doppeltippen
  function dblAt(p, sync) {
    // Doppelklick auf den Breiten-Anfasser eines Textes: wieder automatische Breite (keine Umbrüche)
    if (S.tool === 'select' && sel && sel.type === 'text' && sel.wrap && inHandle(sel, p)) {
      pushUndo(); delete sel.wrap; render(); return;
    }
    const it = topHit(p.x, p.y);
    if (checkLineAt(it, p) >= 0) return;   // Doppelklick aufs Kästchen hakt nur ab
    if (it && (it.type === 'text' || it.type === 'shape')) startEdit(it, false, false, sync);
  }
  cv.addEventListener('dblclick', e => { if (!editing) dblAt(pos(e)); });
  cv.addEventListener('wheel', e => {
    e.preventDefault();
    if (MAC && e.ctrlKey) return;   // Zoom-Geste auf dem Trackpad: soll das Blatt nicht verschieben
    stopEdit();
    view.x += e.deltaX; view.y += e.deltaY; render();
  }, { passive: false });

  // =====================================================================
  // Einfügen / Ziehen
  // =====================================================================
  document.addEventListener('paste', e => {
    if (editing || (e.target && e.target.tagName === 'INPUT')) return;
    const dt = e.clipboardData; if (!dt) return;
    for (const item of dt.items) if (item.type.startsWith('image/')) { e.preventDefault(); addFile(item.getAsFile()); return; }
    const txt = dt.getData('text/plain');
    if (txt) {
      e.preventDefault();
      const c = viewCenter();
      pushUndo();
      const it = { id: uid(), type: 'text', x: c.x - 100, y: c.y, text: txt.replace(/\r/g, ''), color: S.colors.text, size: S.sizes.text, snap: showGrid };
      snapText(it); items.push(it); sel = it; setTool('select'); render();
    }
  });
  wrap.addEventListener('dragover', e => e.preventDefault());
  wrap.addEventListener('drop', e => {
    e.preventDefault();
    const p = pos(e);
    [...e.dataTransfer.files].forEach((f, i) => addFile(f, { x: p.x + i * 24, y: p.y + i * 24 }));
  });
  const fileIn = $('file');
  $('open').onclick = () => fileIn.click();
  fileIn.onchange = () => { [...fileIn.files].forEach(f => addFile(f)); fileIn.value = ''; };

  // =====================================================================
  // Export
  // =====================================================================
  function exportCanvas() {
    // Export immer hell (weißes Papier), egal welcher Modus aktiv ist
    const prev = TH; TH = THEMES.light;
    try { return exportCanvasInner(); } finally { TH = prev; }
  }
  function exportCanvasInner() {
    if (!items.length) return null;
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const it of items) { const b = bbox(it); x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y); x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h); }
    const pad = 16; x1 -= pad; y1 -= pad; x2 += pad; y2 += pad;
    let scale = 2;
    for (const it of items) if (it.type === 'image') { const c = imgCache.get(it.ref); if (c && c.ok) scale = Math.max(scale, c.img.naturalWidth / it.w); }
    scale = Math.min(scale, 3);
    while ((x2 - x1) * scale * (y2 - y1) * scale > 40e6 && scale > 1) scale -= 0.25;
    const c = document.createElement('canvas');
    c.width = Math.ceil((x2 - x1) * scale); c.height = Math.ceil((y2 - y1) * scale);
    const g = c.getContext('2d');
    g.scale(scale, scale); g.translate(-x1, -y1);
    g.fillStyle = '#fff'; g.fillRect(x1, y1, x2 - x1, y2 - y1);
    drawGrid(g, x1, y1, x2 - x1, y2 - y1);
    drawAll(g);
    return c;
  }
  function stamp() { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}`; }
  const safeName = s => (s || 'zibloo').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'zibloo';
  async function offerDownload(name, blob) {
    if (DESKTOP) {
      // Desktop-App: PNG direkt nach „Downloads“, Sicherung über „Speichern unter“; false bei Abbruch
      try { return !!(await DESKTOP.saveFile(name, await blob.arrayBuffer())); }
      catch (err) { console.error(err); toast(T('Speichern fehlgeschlagen.')); return false; }
    }
    if (window.claude && typeof window.claude.use === 'function') {
      const dl = await withTimeout(window.claude.use('downloads'), 4000);
      if (dl) {
        try { await dl.save({ filename: name, data: blob }); return true; }
        catch (err) { if (!err || err.code !== 'declined') toast(T('Speichern hier nicht möglich.')); return false; }
      }
    }
    try {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove(); return true;
    } catch (err) { toast(T('Speichern hier nicht möglich.')); return false; }
  }
  async function savePng() {
    const c = exportCanvas(); if (!c) return toast(T('Noch nichts zum Speichern.'));
    let blob; try { blob = await new Promise(res => c.toBlob(res, 'image/png')); } catch (e) { blob = null; }
    if (!blob) return toast(T('Bild konnte nicht erzeugt werden.'));
    const n = tree && tree.nodes.find(x => x.id === currentId), name = `${safeName(n && n.name)}_${stamp()}.png`;
    // Handy: über „Teilen“ – dort lässt sich das Bild in Fotos sichern, per Nachricht schicken usw.
    if (!DESKTOP && TOUCH.matches && navigator.canShare) {
      const f = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare({ files: [f] })) {
        try { await navigator.share({ files: [f] }); return; }
        catch (e) { if (e && e.name === 'AbortError') return; }   // abgebrochen; andere Fehler: unten normal speichern
      }
    }
    if (await offerDownload(name, blob)) toast(DESKTOP ? 'PNG im Ordner „Downloads“ gespeichert.' : T('PNG gespeichert.'));
  }
  async function copyPng() {
    const c = exportCanvas(); if (!c) return toast(T('Noch nichts zum Kopieren.'));
    try {
      const blob = await new Promise(res => c.toBlob(res, 'image/png'));
      if (DESKTOP) await DESKTOP.copyPng(await blob.arrayBuffer());
      else await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast(T('Bild kopiert – jetzt z. B. in Outlook mit Strg+V einfügen.'));
    } catch (err) { console.error(err); toast(T('Kopieren hat nicht geklappt – bitte „Als PNG“ nutzen.')); }
  }
  $('save').onclick = savePng;
  $('copy').onclick = copyPng;

  // =====================================================================
  // Werkzeugleiste
  // =====================================================================
  const sw = $('swatches');
  const editTarget = () => (S.tool === 'select' && sel && sel.type !== 'image') ? sel : null;
  // Die Farbfelder zeigen die Farbe so, wie sie auf dem aktuellen Papier erscheint
  const COLOR_NAMES = ['Gelb', 'Grün', 'Pink', 'Hellblau', 'Rot', 'Blau', 'Schwarz', 'Weiß'];
  const paintSwatches = () => sw.querySelectorAll('.sw').forEach((b, i) => {
    const shown = ink(b.dataset.c);
    b.style.background = shown;
    b.title = shown !== b.dataset.c ? T('{0} – auf dunklem Papier umgekehrt dargestellt, im Export wie gewohnt', T(COLOR_NAMES[i])) : T(COLOR_NAMES[i]);
  });
  COLORS.forEach(c => {
    const b = document.createElement('button'); b.className = 'sw'; b.dataset.c = c;
    b.onclick = () => {
      const t = editTarget();
      if (t) { pushUndo(); t.color = c; }
      else if (S.colors[S.tool] !== undefined) S.colors[S.tool] = c;
      ui(); render();
    };
    sw.appendChild(b);
  });
  paintSwatches();
  document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setTool(b.dataset.tool));
  let sliderSnap = null;
  sizeIn.addEventListener('pointerdown', () => { sliderSnap = snap(); });
  sizeIn.addEventListener('input', () => {
    const v = +sizeIn.value; sizeVal.textContent = v;
    const t = editTarget();
    if (t) { t.size = v; render(); }
    else if (S.sizes[S.tool] !== undefined) S.sizes[S.tool] = v;
  });
  sizeIn.addEventListener('change', () => { if (sliderSnap && editTarget()) pushUndo(sliderSnap); sliderSnap = null; });
  $('undo').onclick = undo;
  $('redo').onclick = redo;
  $('del').onclick = delSel;
  $('clear').onclick = () => { if (!items.length) return; pushUndo(); items = []; sel = null; render(); toast(T('Datei geleert – Rückgängig mit Strg+Z.')); };
  const gridBtn = $('grid');
  function toggleGrid() { showGrid = !showGrid; gridBtn.classList.toggle('on', showGrid); render(); }
  gridBtn.onclick = toggleGrid;
  const themeBtn = $('themeBtn');
  function applyTheme() {
    TH = THEMES[themeName]; document.body.dataset.paper = themeName;
    themeBtn.textContent = T('◐ Papier: {0}', T(TH.label));
    placeAsk();   // der Knopf ist je nach Papier unterschiedlich breit
    paintSwatches(); render(); drawMini();
  }
  themeBtn.onclick = () => {
    stopEdit();
    themeName = THEME_ORDER[(THEME_ORDER.indexOf(themeName) + 1) % THEME_ORDER.length];
    ls.set('zb-paper', themeName); applyTheme();
  };
  themeBtn.textContent = T('◐ Papier: {0}', T(TH.label));

  function delSel() {
    if (!sel) return; pushUndo();
    const id = sel.id;
    items = items.filter(x => x !== sel && !(x.type === 'link' && (x.from === id || x.to === id)));
    sel = null; ui(); render();
  }
  function setTool(t) { stopEdit(); S.tool = t; if (t !== 'select') sel = null; if (t !== 'text') S.fmt = {}; ui(); render(); }

  // ---------- Textformat: Überschrift 1–3, unterstrichen, Checkliste ----------
  // Ziel ist der Text, der gerade getippt wird oder ausgewählt ist. Ist keiner da, wird das Format für den
  // nächsten neuen Text vorgemerkt und das Textwerkzeug gewählt.
  const fmtTarget = () => editing ? editing.it : (sel && (sel.type === 'text' || sel.type === 'shape') ? sel : null);
  function applyFmt(kind, val) {
    const t = fmtTarget(), usable = t && (t.type === 'text' || kind === 'u' || kind === 'align');   // in Formen: unterstrichen und Ausrichtung
    if (!usable) {
      if (kind === 'h') S.fmt.head = S.fmt.head === val ? 0 : val;
      else if (kind === 'align') { if (val === 'left') delete S.fmt.align; else S.fmt.align = val; }
      else S.fmt[kind] = !S.fmt[kind];
      if (S.tool !== 'text') { const keep = S.fmt; setTool('text'); S.fmt = keep; }
      ui(); return;
    }
    const live = !!(editing && editing.it === t);
    if (!live) pushUndo();
    if (kind === 'h') { if (t.head === val) { delete t.head; t.size = TEXT_SIZE; } else { t.head = val; t.size = H_SIZE[val]; } }
    else if (kind === 'u') { if (t.u) delete t.u; else t.u = true; }
    else if (kind === 'align') { if (val === (t.type === 'shape' ? 'center' : 'left')) delete t.align; else t.align = val; }
    else if (t.list) { delete t.list; delete t.done; }
    else t.list = true;
    if (live) { editing.dirty = true; editing.place(); }
    ui(); render();
  }
  [['fH1', 'h', 1], ['fH2', 'h', 2], ['fH3', 'h', 3], ['fU', 'u'], ['fList', 'list'], ['fAL', 'align', 'left'], ['fAC', 'align', 'center'], ['fAR', 'align', 'right']].forEach(([id, kind, val]) => {
    const b = $(id);
    b.addEventListener('mousedown', e => e.preventDefault());   // das Eingabefeld behält den Cursor – Format wirkt beim Tippen sofort
    b.onclick = () => applyFmt(kind, val);
  });

  function ui() {
    document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === S.tool));
    const ft = fmtTarget(), f = ft && ft.type === 'text' ? ft : S.fmt;
    [1, 2, 3].forEach(n => $('fH' + n).classList.toggle('on', (f.head || 0) === n));
    $('fU').classList.toggle('on', !!(ft ? ft.u : S.fmt.u));
    $('fList').classList.toggle('on', !!f.list);
    const al = ft ? alignOf(ft) : (S.fmt.align || 'left');
    [['fAL', 'left'], ['fAC', 'center'], ['fAR', 'right']].forEach(([id, a]) => $(id).classList.toggle('on', al === a));
    const t = editTarget();
    const col = t ? t.color : S.colors[S.tool];
    sw.querySelectorAll('.sw').forEach(b => b.classList.toggle('on', b.dataset.c === col));
    const size = t ? t.size : S.sizes[S.tool];
    sizeIn.disabled = size === undefined;
    if (size !== undefined) { sizeIn.value = size; sizeVal.textContent = Math.round(size); } else sizeVal.textContent = '';
    cv.style.cursor = S.tool === 'text' ? 'text' : S.tool === 'select' ? 'default' : 'crosshair';
  }

  // =====================================================================
  // Tastatur
  // =====================================================================
  document.addEventListener('keydown', e => {
    if (editing) return;
    if (e.target && e.target.tagName === 'INPUT' && e.target.type !== 'range') return;   // Suchfeld, Umbenennen, Schlüssel
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (e.key === 'Escape' && !askPanel.classList.contains('hidden')) { e.preventDefault(); closeAsk(); return; }
    if (mod && k === 'f') { e.preventDefault(); askIn.focus(); askIn.select(); }
    else if (mod && k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
    else if (mod && k === 's') { e.preventDefault(); savePng(); }
    else if (mod && k === 'u') { e.preventDefault(); applyFmt('u'); }
    else if (mod && k === 'd') { e.preventDefault(); toggleDictation(); }
    else if (mod && k === 'c' && !window.getSelection().toString()) { e.preventDefault(); copyPng(); }
    else if (!mod && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); delSel(); }
    else if (!mod && e.key === 'Tab' && sel && connectable(sel)) { e.preventDefault(); addOrgChild(sel); }
    else if (!mod && e.key === 'Enter' && sel && sel.type === 'shape') { e.preventDefault(); addOrgSibling(sel); }
    else if (!mod && e.key === 'F2' && sel && (sel.type === 'shape' || sel.type === 'text')) { e.preventDefault(); startEdit(sel, false); }
    else if (!mod && e.key === ' ') { e.preventDefault(); if (!spaceDown) { spaceDown = true; cv.style.cursor = 'grab'; } }
    else if (!mod && !e.altKey) {
      const map = { v: 'select', m: 'marker', s: 'pen', t: 'text', k: 'rect', e: 'ellipse', n: 'note', l: 'connect' };
      if (map[k]) setTool(map[k]);
      else if (k === 'g') toggleGrid();
      else if (k === 'i') addIdea(sel && connectable(sel) ? sel : null);
      else if (e.key === 'Escape') { sel = null; render(); ui(); }
    }
  });
  // Menüleiste auf dem Mac. In Textfeldern gilt Rückgängig/Wiederholen für das Getippte, sonst für das Blatt.
  if (DESKTOP && DESKTOP.onMenu) DESKTOP.onMenu(cmd => {
    const a = document.activeElement, typing = editing || (a && a.tagName === 'INPUT' && a.type !== 'range');
    if (cmd === 'undo' || cmd === 'redo') { if (typing) document.execCommand(cmd); else if (cmd === 'undo') undo(); else redo(); }
    else if (cmd === 'save') { stopEdit(); savePng(); }
    else if (cmd === 'copy') { stopEdit(); copyPng(); }
    else if (cmd === 'find') { stopEdit(); askIn.focus(); askIn.select(); }
  });
  document.addEventListener('keyup', e => { if (e.key === ' ') { spaceDown = false; ui(); } });

  let tt; function toast(m) { const t = $('toast'); t.textContent = os(m); t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2800); }

  // =====================================================================
  // Seitenleiste: Tabs + Mini-Übersicht
  // =====================================================================
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => {
    document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b));
    document.querySelectorAll('.pan').forEach(p => p.classList.toggle('on', p.id === b.dataset.pan));
    ls.set('bn-tab', b.dataset.pan);
    drawMini();
  });

  const mini = $('mini'), mctx = mini.getContext('2d');
  let miniMap = null, miniQueued = false, miniDrag = false;
  function scheduleMini() { if (miniQueued) return; miniQueued = true; requestAnimationFrame(() => { miniQueued = false; drawMini(); }); }
  function drawMini() {
    const d = dpr(), r = mini.parentElement.getBoundingClientRect(), W = r.width, H = r.height;
    if (W < 10 || H < 10) return;
    if (mini.width !== Math.round(W * d) || mini.height !== Math.round(H * d)) {
      mini.width = Math.round(W * d); mini.height = Math.round(H * d); mini.style.width = W + 'px'; mini.style.height = H + 'px';
    }
    const g = mctx; g.setTransform(d, 0, 0, d, 0, 0);
    g.fillStyle = TH.miniBg; g.fillRect(0, 0, W, H);
    const wr = wrap.getBoundingClientRect();
    let x1 = view.x, y1 = view.y, x2 = view.x + wr.width, y2 = view.y + wr.height;
    for (const it of items) { const b = bbox(it); x1 = Math.min(x1, b.x - 40); y1 = Math.min(y1, b.y - 40); x2 = Math.max(x2, b.x + b.w + 40); y2 = Math.max(y2, b.y + b.h + 40); }
    const pad = 10, s = Math.min((W - 2 * pad) / (x2 - x1), (H - 2 * pad) / (y2 - y1));
    const ox = (W - (x2 - x1) * s) / 2, oy = pad;
    miniMap = { s, ox, oy, x1, y1 };
    g.save(); g.translate(ox, oy); g.scale(s, s); g.translate(-x1, -y1);
    g.fillStyle = TH.paper; g.fillRect(x1, y1, x2 - x1, y2 - y1);
    drawAll(g);
    g.fillStyle = TH.accentFaint; g.fillRect(view.x, view.y, wr.width, wr.height);
    g.strokeStyle = TH.accent; g.lineWidth = 2 / s; g.strokeRect(view.x, view.y, wr.width, wr.height);
    g.restore();
  }
  function miniJump(e) {
    if (!miniMap) return; stopEdit();
    const r = mini.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
    view.x = (e.clientX - r.left - miniMap.ox) / miniMap.s + miniMap.x1 - wr.width / 2;
    view.y = (e.clientY - r.top - miniMap.oy) / miniMap.s + miniMap.y1 - wr.height / 2;
    render();
  }
  mini.addEventListener('pointerdown', e => { miniDrag = true; mini.setPointerCapture(e.pointerId); miniJump(e); });
  mini.addEventListener('pointermove', e => { if (miniDrag) miniJump(e); });
  mini.addEventListener('pointerup', () => { miniDrag = false; drawMini(); });
  mini.addEventListener('wheel', e => { e.preventDefault(); view.x += e.deltaX; view.y += e.deltaY; render(); }, { passive: false });

  // =====================================================================
  // Speichern der aktuellen Datei
  // =====================================================================
  let saveTimer = null, treeTimer = null, lastSaved = '', chain = Promise.resolve(), lastSaveTime = null;
  function enqueue(fn) {
    chain = chain.then(fn).catch(err => {
      console.error(err);
      const code = err && err.code;
      toast(code === 'quota_exceeded' ? T('Speicher voll – bitte alte Dateien löschen.') : T('Speichern fehlgeschlagen{0}.', code ? ' (' + code + ')' : ''));
    });
    return chain;
  }
  const serialize = () => ({ items: items.map(it => { const o = { ...it }; delete o.editing; if (!o.points) delete o.points; return o; }), view: { x: Math.round(view.x), y: Math.round(view.y) } });
  function scheduleSave() { if (!ready) return; clearTimeout(saveTimer); saveTimer = setTimeout(doSave, 400); }
  function doSave() {
    if (!ready || !currentId) return;
    if (action) return scheduleSave();
    const s = JSON.stringify(serialize()); if (s === lastSaved) return;
    lastSaved = s; const id = currentId;
    enqueue(async () => { await Store.saveFile(id, s); lastSaveTime = new Date(); setStatus(); });
  }
  function flushSave() { clearTimeout(saveTimer); doSave(); return chain; }
  function pushTree() { clearTimeout(treeTimer); treeTimer = null; if (!tree) return; const t = JSON.parse(JSON.stringify(tree)); enqueue(() => Store.saveTree(t)); }
  let treeRev = 0;   // zählt jede Änderung am Baum
  function saveTreeSoon() { treeRev++; clearTimeout(treeTimer); treeTimer = setTimeout(pushTree, 200); }
  // Der Baum wurde durch den Stand der Festplatte ersetzt: Anzeige erneuern; gibt es die offene Datei
  // nicht mehr, eine andere öffnen.
  function treeReloaded() {
    exSel = exSel && nodeById(exSel) ? exSel : null;
    if (currentId && !nodeById(currentId)) {
      clearTimeout(saveTimer); stopEdit(); currentId = null; ready = false;
      ensureDefault();
      setTimeout(() => openFile(tree.current, true), 0);
    }
    renderExplorer(); updateCrumb();
  }
  // Desktop-App: Wenn das Fenster wieder nach vorn kommt, nachsehen, ob in Dokumente\Zibloo von außen
  // etwas hinzugekommen, umbenannt oder gelöscht wurde.
  window.addEventListener('focus', () => {
    if (Store.mode !== 'disk' || !ready || renaming || treeTimer) return;
    const rev = treeRev;
    enqueue(async () => { if (await Disk.rescan(() => rev === treeRev && !renaming && !treeTimer)) treeReloaded(); });
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSave(); });
  window.addEventListener('beforeunload', () => flushSave());
  // Desktop-App: Beim Schließen des Fensters wartet das Programm, bis wirklich alles gespeichert ist
  if (DESKTOP) DESKTOP.onFlush(async () => { stopDictation(true); stopEdit(); if (treeTimer) pushTree(); await flushSave(); });
  function setStatus() {
    $('status').title = Store.mode === 'disk' ? Disk.root : '';
    const m = { disk: '💾 Gespeichert in Dokumente\\Zibloo', cloud: T('☁ Gespeichert in deinem Claude-Konto'), local: DESKTOP ? '💾 Auf diesem PC gespeichert' : T(TOUCH.matches ? '💾 Gespeichert auf diesem Gerät' : '💾 Gespeichert in diesem Browser'), memory: T('⚠ Wird nicht dauerhaft gespeichert – bitte „Sichern“ nutzen') }[Store.mode];
    const t = lastSaveTime ? T(' · zuletzt {0}', `${String(lastSaveTime.getHours()).padStart(2, '0')}:${String(lastSaveTime.getMinutes()).padStart(2, '0')}`) : '';
    $('status').textContent = os(m) + t;
  }

  // =====================================================================
  // Explorer
  // =====================================================================
  const nodeById = id => tree.nodes.find(n => n.id === id);
  function pathOf(id) { const out = []; let n = nodeById(id), guard = 0; while (n && guard++ < 50) { out.unshift(n.name); n = nodeById(n.parent); } return out; }
  function updateCrumb() {
    const p = currentId ? pathOf(currentId) : [], el = $('crumb');
    el.textContent = p.length > 1 ? p.slice(0, -1).join(' › ') + ' › ' : '';
    if (p.length) { const b = document.createElement('b'); b.textContent = p[p.length - 1]; el.appendChild(b); }
    document.title = p.length ? p[p.length - 1] + ' – Zibloo' : 'Zibloo';
  }
  // Symbole im Explorer, farblich passend zum Logo
  const ICONS = {
    folder: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="#f0a35e" d="M1.5 3.6c0-.6.5-1.1 1.1-1.1h3.2c.3 0 .6.1.8.4l.9 1.1h5.9c.6 0 1.1.5 1.1 1.1v7.3c0 .6-.5 1.1-1.1 1.1H2.6c-.6 0-1.1-.5-1.1-1.1z"/><path fill="#ffc96b" d="M1.5 6.1c0-.6.5-1.1 1.1-1.1h10.8c.6 0 1.1.5 1.1 1.1v6.3c0 .6-.5 1.1-1.1 1.1H2.6c-.6 0-1.1-.5-1.1-1.1z"/></svg>',
    open: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="#f0a35e" d="M1.5 3.6c0-.6.5-1.1 1.1-1.1h3.2c.3 0 .6.1.8.4l.9 1.1h5.9c.6 0 1.1.5 1.1 1.1v7.3c0 .6-.5 1.1-1.1 1.1H2.6c-.6 0-1.1-.5-1.1-1.1z"/><path fill="#ffd98a" d="M3.3 7.3c.1-.5.6-.8 1.1-.8h10c.7 0 1.2.7 1 1.4l-1.2 4.8c-.1.5-.6.8-1.1.8H2.6c-.6 0-1-.5-.9-1.1z"/></svg>',
    file: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="#d9d0ff" d="M3.5 2.6c0-.6.5-1.1 1.1-1.1h4.6l3.3 3.3v8.6c0 .6-.5 1.1-1.1 1.1H4.6c-.6 0-1.1-.5-1.1-1.1z"/><path fill="#a48bff" d="M9.2 1.5l3.3 3.3h-2.2c-.6 0-1.1-.5-1.1-1.1z"/><path fill="#7c5cff" d="M5.4 7.2h5.2v1H5.4zm0 2.2h5.2v1H5.4zm0 2.2h3.4v1H5.4z"/></svg>'
  };
  function kids(p) {
    return tree.nodes.filter(n => (n.parent || null) === p)
      .sort((a, b) => (a.type === b.type ? 0 : a.type === 'folder' ? -1 : 1) || a.name.localeCompare(b.name, LANG, { numeric: true }));
  }
  function isInside(id, maybeParent) { let n = nodeById(id), g = 0; while (n && g++ < 50) { if (n.id === maybeParent) return true; n = nodeById(n.parent); } return false; }
  function moveNode(id, target) {
    const n = nodeById(id); if (!n || id === target) return;
    if (target && isInside(target, id)) return toast(T('Ein Ordner kann nicht in sich selbst verschoben werden.'));
    n.parent = target || null; if (target) tree.open[target] = true;
    saveTreeSoon(); renderExplorer(); updateCrumb();
  }
  let renaming = false;
  function renderExplorer() {
    if (renaming) return;
    const box = $('tree'); box.innerHTML = '';
    if (!tree) return;
    const add = (p, depth) => {
      for (const n of kids(p)) {
        const isF = n.type === 'folder', open = !!tree.open[n.id];
        const row = document.createElement('div');
        row.className = 'node' + (n.id === currentId ? ' cur' : '') + (n.id === exSel && n.id !== currentId ? ' sel' : '');
        row.dataset.id = n.id; row.style.paddingLeft = (6 + depth * 14) + 'px';
        row.innerHTML = `<span class="tw">${isF ? (open ? '▾' : '▸') : ''}</span><span class="ic">${isF ? (open ? ICONS.open : ICONS.folder) : ICONS.file}</span><span class="nm"></span><span class="act"><button class="rn" title="${T('Umbenennen (Doppelklick)')}">✎</button><button class="dl" title="${T('Löschen')}">✕</button></span>`;
        row.querySelector('.nm').textContent = n.name;
        row.onclick = () => {
          exSel = n.id;
          if (isF) { tree.open[n.id] = !open; saveTreeSoon(); renderExplorer(); }
          else openFile(n.id);
        };
        row.ondblclick = e => { e.stopPropagation(); if (isF) { tree.open[n.id] = open; renderExplorer(); } const r2 = document.querySelector(`.node[data-id="${n.id}"]`); if (r2) startRename(n, r2); };
        row.querySelector('.rn').onclick = e => { e.stopPropagation(); startRename(n, row); };
        const dl = row.querySelector('.dl');
        dl.onclick = e => { e.stopPropagation(); askDelete(n, dl); };
        row.draggable = true;
        row.ondragstart = e => { e.dataTransfer.setData('text/x-bn-node', n.id); e.dataTransfer.effectAllowed = 'move'; };
        if (isF) {
          row.ondragover = e => { if (e.dataTransfer.types.includes('text/x-bn-node')) { e.preventDefault(); e.stopPropagation(); row.classList.add('drop'); } };
          row.ondragleave = () => row.classList.remove('drop');
          row.ondrop = e => { e.preventDefault(); e.stopPropagation(); row.classList.remove('drop'); moveNode(e.dataTransfer.getData('text/x-bn-node'), n.id); };
        }
        box.appendChild(row);
        if (isF && open) add(n.id, depth + 1);
      }
    };
    add(null, 0);
    if (!tree.nodes.length) box.innerHTML = '<div id="treeEmpty">' + T('Noch keine Ordner.') + '</div>';
  }
  $('tree').ondragover = e => { if (e.dataTransfer.types.includes('text/x-bn-node')) e.preventDefault(); };
  $('tree').ondrop = e => { const id = e.dataTransfer.getData('text/x-bn-node'); if (id) { e.preventDefault(); moveNode(id, null); } };
  $('tree').onclick = e => { if (e.target.id === 'tree') { exSel = null; renderExplorer(); } };

  function startRename(n, row) {
    const nm = row.querySelector('.nm'), inp = document.createElement('input');
    inp.type = 'text'; inp.value = n.name; nm.textContent = ''; nm.appendChild(inp); row.draggable = false; renaming = true;
    inp.focus(); inp.select();
    let done = false;
    const fin = ok => {
      if (done) return; done = true; renaming = false;
      let v = inp.value.trim();
      if (v && Store.mode === 'disk') v = cleanName(v, n.name);   // Namen müssen als Windows-Dateinamen taugen
      if (ok && v && v !== n.name) { n.name = v; saveTreeSoon(); }
      renderExplorer(); updateCrumb();
    };
    inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') fin(true); if (e.key === 'Escape') fin(false); };
    inp.onblur = () => fin(true);
    inp.onclick = e => e.stopPropagation(); inp.ondblclick = e => e.stopPropagation();
  }
  function askDelete(n, btn) {
    if (btn.classList.contains('armed')) { deleteNode(n); return; }
    btn.classList.add('armed'); btn.textContent = T(n.type === 'folder' ? 'Ordner löschen?' : 'Löschen?');
    setTimeout(() => { if (btn.isConnected) { btn.classList.remove('armed'); btn.textContent = '✕'; } }, 3000);
  }
  async function deleteNode(n) {
    const ids = new Set([n.id]); let grew = true;
    while (grew) { grew = false; for (const x of tree.nodes) if (!ids.has(x.id) && ids.has(x.parent)) { ids.add(x.id); grew = true; } }
    const files = tree.nodes.filter(x => ids.has(x.id) && x.type === 'file').map(x => x.id);
    tree.nodes = tree.nodes.filter(x => !ids.has(x.id));
    for (const id of ids) delete tree.open[id];
    if (ids.has(currentId)) { clearTimeout(saveTimer); stopEdit(); currentId = null; ready = false; }
    for (const f of files) enqueue(() => Store.deleteFile(f));
    if (exSel && ids.has(exSel)) exSel = null;
    saveTreeSoon();
    if (!currentId) { ensureDefault(); const next = tree.current && nodeById(tree.current) ? tree.current : tree.nodes.find(x => x.type === 'file').id; await openFile(next); }
    renderExplorer();
    toast(Store.mode === 'disk' ? (n.type === 'folder' ? 'Ordner' : 'Datei') + ' in den Papierkorb verschoben.' : T(n.type === 'folder' ? 'Ordner gelöscht.' : 'Datei gelöscht.'));
  }
  function ensureDefault() {
    if (tree.nodes.some(x => x.type === 'file')) { if (!nodeById(tree.current)) tree.current = tree.nodes.find(x => x.type === 'file').id; return; }
    let f = tree.nodes.find(x => x.type === 'folder');
    if (!f) { f = { id: uid(), type: 'folder', name: T('Meine Notizen'), parent: null }; tree.nodes.push(f); }
    const d = { id: uid(), type: 'file', name: T('Neue Notiz'), parent: f.id };
    tree.nodes.push(d); tree.open[f.id] = true; tree.current = d.id; saveTreeSoon();
  }
  function targetFolder() { const n = exSel && nodeById(exSel); if (!n) { const c = nodeById(currentId); return c ? c.parent || null : null; } return n.type === 'folder' ? n.id : (n.parent || null); }
  async function newNode(type) {
    const parent = targetFolder();
    const n = { id: uid(), type, name: T(type === 'folder' ? 'Neuer Ordner' : 'Neue Datei'), parent };
    tree.nodes.push(n);
    if (parent) tree.open[parent] = true;
    if (type === 'folder') tree.open[n.id] = true;
    exSel = n.id; saveTreeSoon(); renderExplorer();
    const row = document.querySelector(`.node[data-id="${n.id}"]`);
    if (row) { row.scrollIntoView({ block: 'nearest' }); startRename(n, row); }
    if (type === 'file') await openFile(n.id, false, true);   // Schublade bleibt offen: dort wird gerade umbenannt
  }
  $('newFolder').onclick = () => newNode('folder');
  $('newFile').onclick = () => newNode('file');
  $('menuBtn').onclick = () => setDrawer(!document.body.classList.contains('drawer'));
  $('backdrop').onclick = () => setDrawer(false);

  async function openFile(id, force, keepDrawer) {
    if (!force && id === currentId) { if (!keepDrawer) setDrawer(false); return; }
    if (D.on || D.pending) stopDictation(true);   // Diktat gehört zur bisherigen Datei
    stopEdit();
    await flushSave();
    ready = false; currentId = id; tree.current = id; saveTreeSoon();
    let d = null;
    try { d = await Store.loadFile(id); } catch (e) { console.error(e); toast(T('Datei konnte nicht geladen werden.')); }
    items = (d && d.items) || []; view = (d && d.view) || { x: 0, y: 0 };
    undoStack = []; redoStack = []; sel = null; action = null; if (!keepDrawer) setDrawer(false);
    lastSaved = Store.needsPush[id] ? '' : JSON.stringify(serialize());
    delete Store.needsPush[id];
    ready = true;
    if (!lastSaved) { scheduleSave(); toast(T('Ungespeicherte Änderungen wiederhergestellt.')); }
    for (const it of items) if (it.type === 'image') loadImg(it.ref);
    renderExplorer(); updateCrumb(); ui(); render();
  }

  // =====================================================================
  // Sicherung (alle Ordner & Dateien als eine Datei)
  // =====================================================================
  async function refToDataURL(ref) {
    if (ref.startsWith('data:')) return ref;
    const b = await Store.imageBlob(ref); if (b) return blobToDataURL(b);
    const img = await loadImg(ref); if (!img) return null;
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    try { return c.toDataURL('image/png'); } catch (e) { return null; }
  }
  $('bkSave').onclick = async () => {
    toast(T('Sicherung wird erstellt…'));
    await flushSave();
    const out = { app: 'bildnotiz', version: 1, date: new Date().toISOString(), tree, files: {}, images: {} };
    for (const n of tree.nodes) if (n.type === 'file') {
      const d = n.id === currentId ? serialize() : await Store.loadFile(n.id).catch(() => null);
      if (!d) continue;
      out.files[n.id] = d;
      for (const it of d.items || []) if (it.type === 'image' && !(it.ref in out.images)) out.images[it.ref] = await refToDataURL(it.ref).catch(() => null);
    }
    const blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
    if (await offerDownload(`${T('zibloo-sicherung')}_${stamp()}.json`, blob)) toast(T('Sicherung gespeichert.'));
  };
  const bkFile = $('bkFile');
  $('bkLoad').onclick = () => bkFile.click();
  bkFile.onchange = async () => {
    const f = bkFile.files[0]; bkFile.value = ''; if (!f) return;
    try {
      const o = JSON.parse(await f.text());
      // 'bildnotiz' ist die Kennung des Sicherungsformats (so hieß das Programm früher) – bleibt für alte Sicherungen gültig
      if ((o.app !== 'bildnotiz' && o.app !== 'zibloo') || !o.tree) throw new Error(T('keine Zibloo-Sicherung'));
      toast(T('Sicherung wird geladen…'));
      stopEdit(); await flushSave();
      const map = {};
      for (const [ref, url] of Object.entries(o.images || {})) {
        if (!url) continue;
        try { const nr = await Store.putImage(dataURLtoBlob(url)); map[ref] = nr; imgCache.delete(nr); } catch (e) { console.warn(e); }
      }
      // Ordner und Dateien der Sicherung in den Baum einfügen (Ordner zuerst). Ein Ordner, den es an
      // derselben Stelle schon gibt, wird weiterverwendet statt doppelt angelegt.
      const src = (o.tree.nodes || []).filter(n => n && n.id && (n.type === 'folder' || n.type === 'file'));
      const srcById = new Map(src.map(n => [n.id, n]));
      const depthOf = n => { let d = 0; for (let x = n, g = 0; x && x.parent && g < 60; x = srcById.get(x.parent), g++) d++; return d; };
      const idMap = {};
      for (const n of [...src].sort((a, b) => depthOf(a) - depthOf(b))) {
        const parent = n.parent ? (idMap[n.parent] || null) : null;
        let ex = tree.nodes.find(x => x.id === n.id);
        if (ex) { ex.name = String(n.name); ex.parent = parent; }
        else if (n.type === 'folder') ex = tree.nodes.find(x => x.type === 'folder' && (x.parent || null) === parent && x.name.toLowerCase() === String(n.name).toLowerCase());
        if (!ex) { ex = { id: n.id, type: n.type, name: String(n.name), parent }; tree.nodes.push(ex); }
        idMap[n.id] = ex.id;
      }
      for (const [id, isOpen] of Object.entries(o.tree.open || {})) if (isOpen && idMap[id]) tree.open[idMap[id]] = true;
      await Store.saveTree(tree);   // in der Desktop-App entstehen hier die Ordner und Dateien auf der Festplatte
      for (const [id, d] of Object.entries(o.files || {})) {
        if (!idMap[id]) continue;
        for (const it of d.items || []) if (it.type === 'image' && map[it.ref]) it.ref = map[it.ref];
        await Store.saveFile(idMap[id], JSON.stringify(d));
      }
      renderExplorer();
      if (currentId) await openFile(currentId, true);
      toast(T('Sicherung geladen.'));
    } catch (e) { toast(T('Laden fehlgeschlagen: {0}', e.message)); }
  };

  // =====================================================================
  // Suchfeld: „Ask Zibloo“ (Antwort aus dem Netz) und „Search in Zibloo“ (eigene Notizen)
  // =====================================================================
  const askWrap = $('ask'), askIn = $('askIn'), askPanel = $('askPanel'), askBody = $('askBody'), askFoot = $('askFoot');
  const AI = DESKTOP && DESKTOP.ai ? DESKTOP.ai : null;
  const KEY_URL = 'https://platform.claude.com/settings/keys', MAX_HITS = 200;
  let askMode = ls.get('zb-ask-mode') === 'search' ? 'search' : 'ask';
  let askSeq = 0;        // zählt die Anfragen: eine überholte Antwort zeigt nichts mehr an
  let askLive = null;    // die Frage, auf deren Antwort gerade gewartet wird
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const mkBtn = (cls, text, fn) => { const b = mk('button', cls, text); b.onclick = fn; return b; };
  const openUrl = url => { if (DESKTOP && DESKTOP.openUrl) DESKTOP.openUrl(url).catch(() => {}); else window.open(url, '_blank', 'noopener'); };
  const googleUrl = q => 'https://www.google.com/search?q=' + encodeURIComponent(q);
  const ipcText = e => String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

  function setAskMode(m) {
    askMode = m; ls.set('zb-ask-mode', m); askWrap.dataset.mode = m;
    askIn.placeholder = m === 'ask' ? 'Ask Zibloo' : 'Search in Zibloo';
    askIn.title = T(m === 'ask' ? 'Zibloo etwas fragen – die Antwort holt er aus dem Netz (Enter)' : 'In deinen eigenen Notizen suchen (Enter)');
    $('askSwap').title = T(m === 'ask' ? 'Umschalten auf „Search in Zibloo“: in deinen Notizen suchen' : 'Umschalten auf „Ask Zibloo“: Antwort aus dem Netz');
  }
  setAskMode(askMode);
  $('askSwap').onclick = () => { setAskMode(askMode === 'ask' ? 'search' : 'ask'); askIn.focus(); };
  $('askGo').title = os(T('Los (Enter) · Suchfeld mit Strg+F'));
  $('askGo').onclick = askGo;
  askIn.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); askGo(); }
    else if (e.key === 'Escape') { e.preventDefault(); if (askPanel.classList.contains('hidden')) askIn.blur(); else closeAsk(); }
  });
  function askGo() {
    const q = askIn.value.trim();
    if (!q) { askIn.focus(); return; }
    if (askMode === 'search') runSearch(q); else runAsk(q);
  }
  function stopAsk() { if (askLive) { AI.cancel(askLive.id); askLive = null; } }
  function openAsk(title) {
    stopAsk();
    $('askTitle').textContent = title; askBody.textContent = ''; askFoot.textContent = '';
    askPanel.classList.remove('hidden'); askBody.scrollTop = 0;
    return ++askSeq;
  }
  function closeAsk() { stopAsk(); askSeq++; askPanel.classList.add('hidden'); }
  $('askClose').onclick = closeAsk;
  // Das Suchfeld steht in der Werkzeugleiste rechts neben „Papier“. Reicht dort der Platz nicht (schmales
  // Fenster), zieht es in die Titelleiste direkt darüber, statt eine eigene Zeile zu belegen.
  function placeAsk() {
    const bar = $('bar'), hadFocus = document.activeElement === askIn;
    let row = $('askRow');
    if (PHONE.matches) {
      // Handy: das Suchfeld bekommt eine eigene Zeile über den Werkzeugen
      if (!row) { row = document.createElement('div'); row.id = 'askRow'; row.className = 'bar'; $('work').insertBefore(row, bar); }
      if (askWrap.parentNode !== row) row.appendChild(askWrap);
    } else {
      if (askWrap.parentNode !== bar) bar.appendChild(askWrap);
      if (row) row.remove();
      if (askWrap.offsetTop > themeBtn.parentNode.offsetTop + 6) $('titlebar').insertBefore(askWrap, $('tbActions'));
    }
    if (hadFocus) askIn.focus();
  }
  placeAsk();
  window.addEventListener('resize', placeAsk);

  // ---------- Search in Zibloo ----------
  // Vergleichsform: Groß/klein, Akzente und Umlautpunkte spielen keine Rolle, ß = ss („giessen“ findet „gießen“)
  const fold = s => String(s).normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/ß/g, 'ss').replace(/ς/g, 'σ').replace(/ı/g, 'i');
  // Dasselbe Zeichen für Zeichen, mit der Stelle im Original zu jedem Zeichen der Vergleichsform
  function foldMap(s) {
    let out = ''; const map = [];
    for (let i = 0; i < s.length; i++) { const f = fold(s[i]); for (let k = 0; k < f.length; k++) map.push(i); out += f; }
    map.push(s.length);
    return { out, map };
  }
  const textsIn = list => (list || []).filter(i => i && typeof i.text === 'string' && i.text.trim()).map(i => ({ id: i.id, text: i.text }));
  // Alle Texte aller Dateien: [{ id: Datei, texts: [{ id: Element, text }] }]. Die offene Datei kommt aus dem
  // Arbeitsstand (auch noch nicht Gespeichertes wird gefunden), die übrigen von der Festplatte.
  async function allTexts() {
    const out = [];
    if (Store.mode === 'disk') {
      if (treeTimer) pushTree();
      await chain;
      const idAt = new Map([...Disk.synced].filter(([, s]) => s.type === 'file').map(([id, s]) => [s.path, id]));
      for (const f of await DESKTOP.fs.texts()) { const id = idAt.get(f.path); if (id && id !== currentId) out.push({ id, texts: f.texts }); }
    } else {
      for (const n of tree.nodes) if (n.type === 'file' && n.id !== currentId) out.push({ id: n.id, texts: textsIn(((await Store.loadFile(n.id).catch(() => null)) || {}).items) });
    }
    if (currentId) out.push({ id: currentId, texts: textsIn(items) });
    return out;
  }
  // Ausschnitt rund um die erste Fundstelle, Suchwörter hervorgehoben
  function snippet(text, words) {
    const flat = text.trim().replace(/\s*\n\s*/g, ' · '), { out: low, map } = foldMap(flat), frag = document.createDocumentFragment();
    const found = [];   // Fundstellen als [Anfang, Ende] im Original
    for (const w of words) for (let i = low.indexOf(w); i >= 0; i = low.indexOf(w, i + w.length)) found.push([map[i], map[i + w.length - 1] + 1]);
    found.sort((a, b) => a[0] - b[0]);
    const first = found.length ? found[0][0] : 0;
    const start = first > 36 ? first - 28 : 0, end = Math.min(flat.length, start + 150);
    const marks = found.filter(m => m[0] >= start && m[0] < end).map(m => [m[0], Math.min(end, m[1])]);
    let pos = start;
    if (start > 0) frag.append('…');
    for (const [a, b] of marks) { if (a < pos) continue; frag.append(flat.slice(pos, a), mk('mark', '', flat.slice(a, b))); pos = b; }
    frag.append(flat.slice(pos, end) + (end < flat.length ? '…' : ''));
    return frag;
  }
  async function runSearch(q) {
    const seq = openAsk('Search in Zibloo');
    const words = [...new Set(fold(q).split(/\s+/).filter(Boolean))];
    const has = s => { const l = fold(s); return words.every(w => l.includes(w)); };
    askBody.append(mk('div', 'askWait', T('Zibloo durchsucht deine Notizen')));
    let files;
    try { files = await allTexts(); }
    catch (e) {
      console.error(e);
      if (seq === askSeq) { askBody.textContent = ''; askBody.append(mk('p', 'askErr', T('Die Notizen konnten nicht durchsucht werden.'))); }
      return;
    }
    if (seq !== askSeq) return;
    askBody.textContent = '';
    const label = id => pathOf(id).join(' › '), byLabel = (a, b) => label(a.id).localeCompare(label(b.id), LANG, { numeric: true });
    const where = id => { const p = pathOf(id).slice(0, -1); return p.length ? T('  in {0}', p.join(' › ')) : ''; };
    const named = tree.nodes.filter(n => has(n.name)).sort(byLabel);
    const groups = files.map(f => ({ id: f.id, hits: f.texts.filter(t => has(t.text)) })).filter(g => g.hits.length && nodeById(g.id))
      .sort((a, b) => (b.id === currentId) - (a.id === currentId) || byLabel(a, b));
    const total = groups.reduce((n, g) => n + g.hits.length, 0);
    if (!named.length && !total) {
      askBody.append(mk('p', '', T('Nichts gefunden für „{0}“.', q)),
        mk('p', 'askNote', T('Gesucht wird in den Namen deiner Ordner und Dateien und in allem Text deiner Notizen: freier Text, Kästen, Haftnotizen. Text in eingefügten Bildern findet die Suche nicht.')));
      const acts = mk('div', 'askActs');
      acts.append(mkBtn('', T('Stattdessen Zibloo fragen'), () => { setAskMode('ask'); runAsk(q); }));
      askBody.append(acts);
      return;
    }
    if (named.length) {
      askBody.append(mk('div', 'hitFile', T('Ordner und Dateien')));
      for (const n of named.slice(0, 40)) {
        const b = mkBtn('hit', null, () => n.type === 'folder' ? showInExplorer(n.id) : jumpTo(n.id));
        b.innerHTML = n.type === 'folder' ? ICONS.folder : ICONS.file;
        const s = mk('span'); s.append(snippet(n.name, words), mk('small', '', where(n.id)));
        b.append(s); askBody.append(b);
      }
    }
    let shown = 0;
    for (const g of groups) {
      if (shown >= MAX_HITS) break;
      const p = pathOf(g.id), h = mk('div', 'hitFile');
      h.innerHTML = ICONS.file;
      const s = mk('span', '', p[p.length - 1]); s.append(mk('small', '', where(g.id)));
      h.append(s); askBody.append(h);
      for (const t of g.hits) {
        if (shown >= MAX_HITS) break;
        shown++;
        const b = mkBtn('hit', null, () => jumpTo(g.id, t.id)), sp = mk('span');
        sp.append(snippet(t.text, words)); b.append(sp); askBody.append(b);
      }
    }
    const parts = [];
    if (total) parts.push(T(total === 1 ? '{0} Textstelle in {1} Datei' : groups.length === 1 ? '{0} Textstellen in {1} Datei' : '{0} Textstellen in {1} Dateien', total, groups.length));
    if (named.length) parts.push(T(named.length === 1 ? '{0} Name' : '{0} Namen', named.length));
    askFoot.append(mk('span', 'grow', parts.join(' · ') + (total > MAX_HITS ? T(' · angezeigt: die ersten {0}', MAX_HITS) : '')));
  }
  // Datei öffnen und die Fundstelle in die Mitte des freien Teils der Zeichenfläche holen
  async function jumpTo(fileId, itemId) {
    if (!nodeById(fileId)) return toast(T('Diese Datei gibt es nicht mehr.'));
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    stopEdit();
    for (let n = nodeById(nodeById(fileId).parent), g = 0; n && g < 50; n = nodeById(n.parent), g++) tree.open[n.id] = true;
    exSel = fileId; saveTreeSoon();
    await openFile(fileId);
    renderExplorer();
    if (!itemId) return;
    const it = byId(itemId);
    if (!it) return toast(T('Diese Stelle gibt es nicht mehr.'));
    const b = bbox(it), r = wrap.getBoundingClientRect();
    const free = Math.max(240, r.width - (askPanel.classList.contains('hidden') ? 0 : askPanel.offsetWidth + 16));
    view.x = Math.round(b.w > free - 80 ? b.x - 40 : b.x + b.w / 2 - free / 2);
    view.y = Math.round(b.h > r.height - 80 ? b.y - 40 : b.y + b.h / 2 - r.height / 2);
    setTool('select'); sel = it;
    flashId = it.id; clearTimeout(flashTimer); flashTimer = setTimeout(() => { flashId = null; render(); }, 1800);
    ui(); render();
  }
  function showInExplorer(id) {
    const n = nodeById(id); if (!n) return toast(T('Diesen Ordner gibt es nicht mehr.'));
    for (let p = n, g = 0; p && g < 50; p = nodeById(p.parent), g++) if (p.type === 'folder') tree.open[p.id] = true;
    exSel = id; saveTreeSoon();
    const tab = document.querySelector('#tabs button[data-pan="panEx"]');
    if (!tab.classList.contains('on')) tab.click();
    renderExplorer();
    const row = document.querySelector(`.node[data-id="${id}"]`);
    if (row) row.scrollIntoView({ block: 'nearest' });
  }

  // ---------- Ask Zibloo ----------
  // Die Antwort soll reiner Text sein. Kommen doch einmal Markdown-Zeichen, werden sie hier entfernt.
  const plainAnswer = s => String(s || '').replace(/\r/g, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#{1,6}[ \t]+/gm, '').replace(/^([ \t]*)[*-][ \t]+/gm, '$1– ').replace(/\n{3,}/g, '\n\n').trim();
  const hostOf = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  if (AI) AI.onEvent(m => {
    const l = askLive; if (!l || !m || m.id !== l.id) return;
    const stick = askBody.scrollHeight - askBody.scrollTop - askBody.clientHeight < 40;
    if (m.type === 'status') l.wait.textContent = 'Zibloo sucht im Netz';
    else if (m.type === 'text') { l.text += m.text; l.ans.textContent = plainAnswer(l.text); l.wait.textContent = 'Zibloo schreibt'; }
    if (stick) askBody.scrollTop = askBody.scrollHeight;
  });
  async function runAsk(q) {
    const seq = openAsk('Ask Zibloo');
    askBody.append(mk('div', 'askQ', q));
    if (!AI) {
      // Im Browser (ohne Desktop-App) gibt es keine eingebaute Antwort – dann eben die normale Websuche
      askBody.append(mk('p', '', T('Antworten aus dem Netz gibt es in der Zibloo-App für Windows und Mac. Hier kannst du die Frage an die Websuche weitergeben.')));
      const acts = mk('div', 'askActs'); acts.append(mkBtn('primary', T('Bei Google suchen ↗'), () => openUrl(googleUrl(q)))); askBody.append(acts);
      return;
    }
    const ans = mk('div', 'askA'), wait = mk('div', 'askWait', 'Zibloo denkt nach');
    askBody.append(ans, wait);
    askFoot.append(mk('span', 'grow', 'Die Frage geht an Claude von Anthropic.'), mkBtn('link', 'Abbrechen', closeAsk));
    const live = askLive = { id: uid(), text: '', ans, wait };
    let res;
    try { res = await AI.ask(live.id, q); }
    catch (e) { console.error(e); res = { ok: false, kind: 'error', detail: ipcText(e) }; }
    if (askLive === live) askLive = null;
    if (seq !== askSeq) return;
    wait.remove(); askFoot.textContent = '';
    if (!res || !res.ok) return askFailed(q, res || { kind: 'error' });
    const text = plainAnswer(res.text);
    ans.textContent = text;
    const note = t => askBody.append(mk('p', 'askNote', t));
    if (res.stop === 'refusal') note(text ? 'Zibloo hat die Antwort an dieser Stelle abgebrochen, weil die Frage ein Thema berührt, zu dem er nichts sagen darf.' : 'Zu dieser Frage darf Zibloo nichts sagen.');
    else if (!text) note('Zibloo hat keine Antwort geliefert. Versuch es bitte noch einmal.');
    if (res.stop === 'max_tokens') note('Die Antwort war zu lang und wurde gekürzt.');
    if (res.stop === 'pause_turn') note('Die Suche hat sehr lange gedauert; die Antwort ist womöglich unvollständig.');
    if (res.searchError && !res.sources.length) note(`Die Websuche hat nicht geklappt (${res.searchError}). Die Antwort stammt deshalb nicht aus dem Netz.`);
    const acts = mk('div', 'askActs');
    if (text) acts.append(mkBtn('', 'Als Notiz einfügen', () => insertNote(text)), mkBtn('', 'Kopieren', () => copyText(text)));
    else acts.append(mkBtn('', 'Noch einmal versuchen', () => runAsk(q)));
    askBody.append(acts);
    if (res.sources.length) {
      askBody.append(mk('div', 'askSrcHead', res.cited ? 'Quellen' : 'Gefundene Seiten'));
      for (const s of res.sources) {
        const b = mkBtn('askSrc', null, () => openUrl(s.url)), host = hostOf(s.url);
        b.title = s.url; b.append(mk('b', '', s.title || host || s.url), mk('span', '', host + ' ↗'));
        askBody.append(b);
      }
    }
    askFoot.append(mk('span', 'grow', 'Antwort von Claude mit Websuche'), mkBtn('link', 'Bei Google suchen ↗', () => openUrl(googleUrl(q))), mkBtn('link', 'API-Schlüssel', () => keyForm(q, '')));
  }
  function askFailed(q, res) {
    if (res.kind === 'nokey') return keyForm(q, '');
    if (res.kind === 'badkey') return keyForm(q, 'Anthropic hat den gespeicherten Schlüssel nicht angenommen. Bitte prüfe ihn oder trage einen neuen ein.');
    const msg = {
      toolong: `Die Frage ist zu lang (höchstens ${res.max} Zeichen).`,
      rate: 'Im Moment kommen zu viele Anfragen an, oder dein Kontingent bei Anthropic ist aufgebraucht. Versuch es gleich noch einmal.',
      offline: 'Keine Verbindung zu Anthropic. Bist du mit dem Internet verbunden?',
      server: 'Der Dienst von Anthropic ist gerade überlastet. Versuch es gleich noch einmal.',
      denied: 'Mit diesem Schlüssel darf die Funktion nicht genutzt werden.'
    }[res.kind] || 'Die Frage konnte nicht beantwortet werden.';
    askBody.append(mk('p', 'askErr', msg));
    if (res.detail) askBody.append(mk('p', 'askNote', 'Meldung von Anthropic: ' + res.detail));
    const acts = mk('div', 'askActs');
    acts.append(mkBtn('', 'Noch einmal versuchen', () => runAsk(q)), mkBtn('', 'Bei Google suchen ↗', () => openUrl(googleUrl(q))));
    askBody.append(acts);
    askFoot.append(mk('span', 'grow', ''), mkBtn('link', 'API-Schlüssel', () => keyForm(q, '')));
  }
  // Einrichtung: API-Schlüssel eintragen, ändern oder entfernen. q ist die Frage, die danach gestellt wird.
  function keyForm(q, problem) {
    const seq = openAsk('Ask Zibloo einrichten');
    if (q) askBody.append(mk('div', 'askQ', q));
    if (problem) askBody.append(mk('p', 'askErr', problem));
    askBody.append(mk('p', '', 'Für Antworten aus dem Netz fragt Zibloo Claude, die KI von Anthropic. Claude sucht dafür selbst im Web. Dazu brauchst du einen eigenen API-Schlüssel von Anthropic; abgerechnet wird dort nach Verbrauch.'));
    const form = mk('div', 'askForm'), inp = mk('input'), err = mk('p', 'askErr');
    inp.type = 'password'; inp.placeholder = 'API-Schlüssel (sk-ant-…)'; inp.autocomplete = 'off'; inp.spellcheck = false;
    const save = async () => {
      const v = inp.value.trim();
      if (!v) { inp.focus(); return; }
      let r;
      try { r = await AI.setKey(v); }
      catch (e) { console.error(e); r = { problem: 'Der Schlüssel konnte nicht gespeichert werden.' }; }
      if (seq !== askSeq) return;
      if (!r || !r.hasKey) { err.textContent = (r && r.problem) || 'Der Schlüssel konnte nicht gespeichert werden.'; inp.focus(); return; }
      toast('Schlüssel gespeichert.');
      if (q) runAsk(q); else closeAsk();
    };
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); save(); } else if (e.key === 'Escape') { e.preventDefault(); closeAsk(); } });
    form.append(inp, mkBtn('primary', 'Speichern', save));
    const acts = mk('div', 'askActs');
    acts.append(mkBtn('', 'Schlüssel erstellen ↗', () => openUrl(KEY_URL)));
    if (q) acts.append(mkBtn('', 'Stattdessen bei Google suchen ↗', () => openUrl(googleUrl(q))));
    askBody.append(form, err, mk('p', 'askNote', os('Der Schlüssel wird verschlüsselt auf diesem PC gespeichert. An Anthropic geht nur deine Frage, nie deine Notizen.')), acts);
    AI.status().then(s => {
      if (seq !== askSeq || !s || !s.hasKey) return;
      inp.placeholder = 'Neuer API-Schlüssel (einer ist schon gespeichert)';
      askFoot.append(mk('span', 'grow', 'Ein Schlüssel ist gespeichert.'), mkBtn('link', 'Schlüssel entfernen', async () => {
        try { await AI.setKey(''); } catch (e) { return toast('Entfernen fehlgeschlagen.'); }
        toast('Schlüssel entfernt.'); if (seq === askSeq) keyForm(q, '');
      }));
    }).catch(() => {});
    setTimeout(() => inp.focus(), 0);
  }
  function insertNote(text) {
    if (!ready) return;
    stopEdit(); pushUndo();
    const it = { id: uid(), type: 'text', x: view.x + 40, y: view.y + 40, text, wrap: 480, color: '#111111', size: TEXT_SIZE, snap: showGrid };   // feste Breite: die Antwort bricht um, die Breite lässt sich am Anfasser ändern
    snapText(it); items.push(it); setTool('select'); sel = it; ui(); render();
    toast('Antwort als Notiz eingefügt – du kannst sie jetzt verschieben.');
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); }
    catch (e) {
      const ta = mk('textarea', 'offscreen'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } finally { ta.remove(); }
    }
    toast('Antwort kopiert.');
  }

  // =====================================================================
  // Diktieren (Spracherkennung auf diesem PC)
  // =====================================================================
  // Das Mikrofon wird in Stücken von 20 ms abgehört. Beginnt jemand zu sprechen, wird gesammelt; nach einer
  // Sprechpause von 0,8 s geht die Äußerung an die Erkennung (Hauptprozess → speech.js). Erkannter Text
  // landet dort, wo gerade getippt wird; sonst im zuletzt diktierten oder einem neuen Textblock.
  // Sprachbefehle: „Zibloo Checkliste“, „Zibloo Idee“, „Zibloo Text“, „Zibloo Stopp“, „neue Zeile“.
  const SPEECH = DESKTOP && DESKTOP.speech ? DESKTOP.speech : null;
  const dictBtn = $('dictate');
  const FRAME = 320, PRE_FRAMES = 15, END_FRAMES = 40, MAX_FRAMES = 25 * 50, MIN_VOICED = 12;
  const D = {
    on: false, gen: 0, stream: null, ac: null, node: null,
    floor: 0.004, speaking: false, run: 0, frames: [], pre: [], voiced: 0, quiet: 0, lvlTick: 0,
    queue: Promise.resolve(), pending: 0,
    target: null,   // ID des Elements, in das zuletzt diktiert wurde
    hub: null       // ID des Hauptthemas für „Zibloo Idee“
  };
  dictBtn.addEventListener('mousedown', e => e.preventDefault());   // der Text, in dem getippt wird, bleibt offen
  dictBtn.onclick = () => toggleDictation();
  function dictUi() {
    dictBtn.classList.toggle('rec', D.on);
    dictBtn.classList.toggle('busy', D.pending > 0);
    dictBtn.querySelector('span').textContent = T(D.on ? 'Stopp' : 'Diktieren');
    if (!D.on) dictBtn.style.removeProperty('--lvl');
  }
  function toggleDictation() { if (D.on || dictBtn.classList.contains('wait')) stopDictation(); else startDictation(); }

  // Öffnet das Mikrofon. Klappt es nicht auf Anhieb (Gerät kurz belegt, Windows fragt noch nach), wird es
  // noch zweimal versucht – zuletzt mit Chromes Standardeinstellungen. Jeder Fehler landet im Protokoll.
  async function openMic() {
    // Ohne Chromes Aufbereitung: deren Rauschunterdrückung schneidet Wortanfänge ab (Whisper kommt mit Rauschen zurecht)
    const raw = { audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } };
    const tries = [raw, raw, { audio: true }];
    let last;
    for (let i = 0; i < tries.length; i++) {
      try {
        const s = await navigator.mediaDevices.getUserMedia(tries[i]);
        if (i) SPEECH.log(`Mikrofon klappte beim ${i + 1}. Versuch`).catch(() => {});
        return s;
      } catch (e) {
        last = e;
        let devs = '';
        try { devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput').map(d => d.label || '?').join(', '); } catch (err) {}
        SPEECH.log(`Mikrofon, Versuch ${i + 1}: ${e && e.name}: ${e && e.message}${e && e.constraint ? ' [' + e.constraint + ']' : ''} | Geräte: ${devs || 'keine'}`).catch(() => {});
        if (e && (e.name === 'NotFoundError' || e.name === 'NotAllowedError' || e.name === 'SecurityError')) break;
        await new Promise(r => setTimeout(r, 700));
      }
    }
    throw last;
  }

  // Im Browser (Handy) gibt es kein eigenes Sprachmodell: dort hört die Spracherkennung des Browsers zu
  // (Android/Chrome: Google, iPhone/Safari: Apple – beide brauchen Internet). Jede erkannte Äußerung
  // geht durch dieselbe Verarbeitung wie am PC, also gelten auch die Befehle und gesprochenen Satzzeichen.
  const WebRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  function startWebDictation() {
    if (!WebRec) return toast(T('Dieser Browser kann nicht diktieren. Tipp: Die Handy-Tastatur hat ein Mikrofon zum Diktieren.'));
    const gen = ++D.gen;
    const listen = () => {
      // Einzelne Äußerungen statt Dauerbetrieb: Handy-Browser hören nach einer Pause ohnehin auf
      // (und liefern im Dauerbetrieb teils doppelten Text); danach wird gleich wieder zugehört
      const rec = new WebRec();
      rec.lang = LANG_TAG; rec.continuous = false; rec.interimResults = false; rec.maxAlternatives = 1;
      rec.onresult = e => {
        for (let i = e.resultIndex; i < e.results.length; i++)
          if (e.results[i].isFinal && gen === D.gen) handleSpeech(e.results[i][0].transcript);
      };
      rec.onerror = e => {
        if (gen !== D.gen) return;
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { stopDictation(true); toast(T('Das Mikrofon ist nicht freigegeben – bitte in den Einstellungen des Browsers für diese Seite erlauben.')); }
        else if (e.error === 'network') { stopDictation(true); toast(T('Diktieren braucht auf dem Handy eine Internetverbindung.')); }
        else if (e.error === 'audio-capture') { stopDictation(true); toast(T('Kein Mikrofon gefunden.')); }
      };
      rec.onend = () => { if (D.on && gen === D.gen && D.rec === rec) { try { D.rec = listen(); } catch (err) { stopDictation(true); } } };
      rec.start();
      return rec;
    };
    try { D.rec = listen(); }
    catch (e) { console.error(e); return toast(T('Diktieren konnte nicht starten.')); }
    const cur = editing ? editing.it : sel;
    D.target = cur && (cur.type === 'text' || cur.type === 'shape') ? cur.id : null;
    D.on = true; dictUi();
    toast(T('Diktieren läuft – sprich einfach los. „Zibloo Stopp“ oder der Knopf beendet es.'));
  }

  async function startDictation() {
    if (!SPEECH) return startWebDictation();
    dictBtn.classList.add('wait');
    const gen = ++D.gen;
    let stream;
    try {
      stream = await openMic();
    } catch (e) {
      dictBtn.classList.remove('wait');
      console.error(e);
      if (gen !== D.gen) return;
      const name = (e && e.name) || 'Fehler';
      if (name === 'NotFoundError') return toast('Kein Mikrofon gefunden. Ist es angeschlossen?');
      const st = await SPEECH.micStatus().catch(() => 'unknown');
      if (st === 'denied' || name === 'NotAllowedError' || name === 'SecurityError') {
        toast(MAC ? 'macOS lässt Zibloo nicht ans Mikrofon. Bitte in den Systemeinstellungen unter „Datenschutz & Sicherheit → Mikrofon“ einschalten.'
          : 'Windows lässt Zibloo nicht ans Mikrofon. Bitte in den Einstellungen „Desktop-Apps Zugriff auf das Mikrofon erlauben“ einschalten.');
        SPEECH.openMicSettings().catch(() => {});
        return;
      }
      if (name === 'NotReadableError' || name === 'AbortError')
        return toast('Das Mikrofon ist gerade blockiert – vielleicht benutzt es eine andere App, oder ' + (MAC ? 'macOS' : 'Windows') + ' fragt noch nach der Erlaubnis. Bitte gleich noch einmal versuchen.');
      return toast(`Das Mikrofon konnte nicht geöffnet werden (${name}).`);
    }
    if (gen !== D.gen) { stream.getTracks().forEach(t => t.stop()); return; }   // inzwischen abgebrochen
    try {
      const ac = new AudioContext({ sampleRate: 16000 });
      await ac.audioWorklet.addModule('dictate-worklet.js');
      const node = new AudioWorkletNode(ac, 'dictate-tap');
      ac.createMediaStreamSource(stream).connect(node);
      node.connect(ac.destination);   // gibt nur Stille aus; ohne Verbindung würde nichts verarbeitet
      node.port.onmessage = e => onFrame(e.data, gen);
      Object.assign(D, { on: true, stream, ac, node, speaking: false, run: 0, frames: [], pre: [], voiced: 0, quiet: 0, floor: 0.004 });
    } catch (e) {
      console.error(e); stream.getTracks().forEach(t => t.stop()); dictBtn.classList.remove('wait');
      SPEECH.log(`Aufnahme: ${e && e.name}: ${e && e.message}`).catch(() => {});
      return toast(`Die Aufnahme konnte nicht gestartet werden (${(e && e.name) || 'Fehler'}).`);
    }
    stream.getAudioTracks().forEach(t => t.addEventListener('ended', () => { if (gen === D.gen) { stopDictation(); toast('Das Mikrofon wurde getrennt.'); } }));
    // Woran diktiert wird: am Text, der gerade bearbeitet wird oder ausgewählt ist; sonst entsteht ein neuer
    const cur = editing ? editing.it : sel;
    D.target = cur && (cur.type === 'text' || cur.type === 'shape') ? cur.id : null;
    dictBtn.classList.remove('wait'); dictUi();
    toast('Diktieren läuft – sprich einfach los. „Zibloo Stopp“ oder Strg+D beendet es.');
    // Die Erkennung schon jetzt laden, damit die erste Äußerung nicht warten muss
    D.queue = D.queue.then(async () => {
      const r = await SPEECH.prepare();
      if (r && r.ok) return;
      if (gen === D.gen) stopDictation(true);
      SPEECH.log(`Spracherkennung: ${r && r.kind}: ${r && r.detail}`).catch(() => {});
      toast(r && r.kind === 'nomodel' ? 'Das Sprachmodell fehlt in dieser Zibloo-Installation.' : 'Die Spracherkennung konnte nicht starten.');
      throw new Error('Spracherkennung nicht bereit');
    });
    D.queue.catch(() => {});
  }
  // discard: auch noch nicht erkannte Äußerungen verwerfen (Dateiwechsel, Schließen)
  function stopDictation(discard) {
    if (discard) D.gen++;
    if (D.rec) { const r = D.rec; D.rec = null; try { discard ? r.abort() : r.stop(); } catch (e) {} }   // Browser-Erkennung (Handy)
    if (D.on && !discard && D.speaking) flushSegment(D.gen);   // angefangenen Satz noch erkennen lassen
    if (D.node) D.node.port.onmessage = null;
    if (D.stream) D.stream.getTracks().forEach(t => t.stop());
    if (D.ac) D.ac.close().catch(() => {});
    Object.assign(D, { on: false, stream: null, ac: null, node: null, speaking: false, frames: [], pre: [] });
    if (discard) { D.queue = Promise.resolve(); D.pending = 0; }
    dictBtn.classList.remove('wait'); dictUi();
  }

  // Pausenerkennung: ein Stück zählt als Sprache, wenn es deutlich lauter ist als das Grundrauschen
  function onFrame(f, gen) {
    if (!D.on || gen !== D.gen) return;
    let sum = 0; for (let i = 0; i < f.length; i++) sum += f[i] * f[i];
    const rms = Math.sqrt(sum / f.length);
    if (++D.lvlTick % 3 === 0) dictBtn.style.setProperty('--lvl', Math.min(1, rms * 14).toFixed(2));
    if (!D.speaking) {
      // Grundrauschen nachführen: nach unten schnell, nach oben langsam
      D.floor = Math.min(0.05, Math.max(0.0005, rms < D.floor ? D.floor * 0.9 + rms * 0.1 : D.floor * 0.995 + rms * 0.005));
      D.pre.push(f); if (D.pre.length > PRE_FRAMES) D.pre.shift();
      D.run = rms > Math.max(0.008, D.floor * 3.5) ? D.run + 1 : 0;
      if (D.run >= 3) { D.speaking = true; D.frames = D.pre.slice(); D.pre = []; D.voiced = D.run; D.quiet = 0; }
      return;
    }
    D.frames.push(f);
    if (rms > Math.max(0.006, D.floor * 2.5)) { D.voiced++; D.quiet = 0; } else D.quiet++;
    if (D.quiet >= END_FRAMES || D.frames.length >= MAX_FRAMES) flushSegment(gen);
  }
  function flushSegment(gen) {
    const frames = D.quiet >= END_FRAMES ? D.frames.slice(0, D.frames.length - END_FRAMES + 10) : D.frames, voiced = D.voiced;
    D.speaking = false; D.frames = []; D.pre = []; D.run = 0; D.voiced = 0; D.quiet = 0;
    if (voiced < MIN_VOICED) return;   // nur ein Knacken oder Räuspern
    const audio = new Float32Array(frames.length * FRAME);
    frames.forEach((f, i) => audio.set(f, i * FRAME));
    D.pending++; dictUi();
    D.queue = D.queue.then(() => SPEECH.run(audio)).then(text => { if (gen === D.gen) handleSpeech(text); }, e => console.error(e))
      .finally(() => { if (gen === D.gen) { D.pending = Math.max(0, D.pending - 1); dictUi(); } });
  }

  // ---------- Erkannten Text auswerten ----------
  // Whisper erfindet bei Geräuschen gern Abspann-Sätze aus Fernsehuntertiteln – die werden verworfen
  const isHallucination = t => /untertitel|amara\.org|copyright|\b(zdf|wdr|swr|ard)\b|^[[(*].*[\])*]$/i.test(t) || !/[\p{L}\p{N}]/u.test(t);
  // „Zibloo“ ist kein Wort, die Erkennung schreibt es mal „Zibluo“, „Zipluo“, „Siblu“, „Sie blue“ …
  // Deshalb wird nach Klang verglichen: ähnlich genug wie „ziblu“?
  const GREEK = [['ου', 'u'], ['μπ', 'b'], ['ντ', 'd'], ['γκ', 'g'], ['γγ', 'g'], ['αι', 'e'], ['ει', 'i'], ['οι', 'i'], ['α', 'a'], ['β', 'v'], ['γ', 'g'], ['δ', 'd'],
    ['ε', 'e'], ['ζ', 'z'], ['η', 'i'], ['θ', 'th'], ['ι', 'i'], ['κ', 'k'], ['λ', 'l'], ['μ', 'm'], ['ν', 'n'], ['ξ', 'x'], ['ο', 'o'], ['π', 'p'], ['ρ', 'r'],
    ['σ', 's'], ['τ', 't'], ['υ', 'i'], ['φ', 'f'], ['χ', 'h'], ['ψ', 'ps'], ['ω', 'o']];
  const latin = s => /[\u0370-\u03ff]/.test(s) ? GREEK.reduce((t, [a, b]) => t.split(a).join(b), s) : s;
  function phon(s) {
    return latin(fold(s)).replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1').replace(/ie|y/g, 'i').replace(/tz|ts|c|s|x/g, 'z').replace(/p/g, 'b').replace(/[ouw]+e?/g, 'u');
  }
  function lev(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  const isWake = s => { const p = phon(s); return p.length >= 4 && p.length <= 7 && p[0] === 'z' && lev(p, 'ziblu') <= 1; };
  const COMMANDS = { checkliste: 'list', checklist: 'list', checklisten: 'list', idee: 'idea', idea: 'idea', ideen: 'idea', text: 'text', textblock: 'text', stopp: 'stop', stop: 'stop', ende: 'stop', aus: 'stop' };
  const word = t => fold(t).replace(/[^\p{L}\p{N}]/gu, '');
  // Zerlegt eine Äußerung in Text und Befehle: [{ text }, { cmd }, { text } …]
  function parseSpeech(text) {
    // Bindestriche nur hinter „Zibloo“ trennen („Zibloo-Checkliste“); „E-Mail“ bleibt ganz
    const toks = text.replace(/(\p{L}+)[\u2010-\u2014-](?=\p{L})/gu, (m, a) => isWake(a) ? a + ' ' : m).split(/\s+/).filter(Boolean), out = [];
    let buf = [];
    for (let i = 0; i < toks.length;) {
      let hit = null;
      for (const n of [1, 2]) {   // „Zibloo“ kann als ein oder zwei Wörter ankommen („Zip Lu“)
        if (i + n >= toks.length || !isWake(toks.slice(i, i + n).join(''))) continue;
        const w = word(toks[i + n]);
        if (SPK) {
          const two = i + n + 1 < toks.length ? w + ' ' + word(toks[i + n + 1]) : '';
          if (two && SPK.commands[two]) { hit = { cmd: SPK.commands[two], len: n + 2 }; break; }
          if (SPK.commands[w]) { hit = { cmd: SPK.commands[w], len: n + 1 }; break; }
        }
        if (COMMANDS[w]) { hit = { cmd: COMMANDS[w], len: n + 1 }; break; }
        if (w === 'check' && i + n + 1 < toks.length && word(toks[i + n + 1]) === 'liste') { hit = { cmd: 'list', len: n + 2 }; break; }
      }
      if (hit) { if (buf.length) out.push({ text: buf.join(' ') }); buf = []; out.push({ cmd: hit.cmd }); i += hit.len; }
      else { buf.push(toks[i]); i++; }
    }
    if (buf.length) out.push({ text: buf.join(' ') });
    return out;
  }
  // ---------- Gesprochene Satzzeichen ----------
  // „Komma“, „Punkt“, „Fragezeichen“ … werden zu Zeichen, „neue Zeile“/„Enter“ zum Zeilenumbruch, „Absatz“ zur
  // Leerzeile. Die Erkennung setzt manche davon schon selbst („morgen.Bring“), andere schreibt sie als Wort hin.
  // „Punkt“, „Absatz“, „Komma“ und „Enter“ sind auch normale Wörter: nach einem Artikel („ein wichtiger Punkt“,
  // „im ersten Absatz“) und „Punkt“ vor einer Zahl („Punkt acht Uhr“) bleiben sie stehen.
  const SPOKEN_MARK = { komma: ',', punkt: '.', fragezeichen: '?', ausrufezeichen: '!', doppelpunkt: ':', semikolon: ';', strichpunkt: ';', gedankenstrich: ' –' };
  const DET = new Set(('der die das den dem des ein eine einen einem einer eines kein keine keinen keinem keiner dies diese dieser diesen diesem dieses ' +
    'jeder jede jeden jedem jedes mein meine meinen meinem meiner dein deine deinen deinem deiner seine seinen seinem seiner ' +
    'ihr ihre ihren ihrem ihrer unser unsere unseren unserem unserer euer eure euren eurem eurer welcher welche welchen welchem ' +
    'im am vom zum beim ins ans aufs durchs furs').split(' '));
  const NUMBER = /^(\d|null|eins?$|zwei|drei|vier|funf|sechs|sieben|acht|neun|zehn|elf|zwolf|halb|viertel)/;
  function spokenOps(text) {
    const toks = text
      .replace(/([.!?;:,])(?=[A-ZÄÖÜ])/g, '$1 ')            // „morgen.Bring“ → „morgen. Bring“
      .replace(/doppelpunkt(?=\p{L})/giu, '$& ')            // „doppelpunktmilch“
      .replace(/(\p{L}{3,})(komma\b|koma(?=,))/giu, '$1 Komma') // „Milchkoma,“ → „Milch Komma“ („Wachkoma“ bleibt)
      .split(/\s+/).filter(Boolean);
    const c = toks.map(t => fold(t).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''));
    // Steht das Wort an Stelle i als normales Wort im Satz?
    const asWord = i => {
      const p1 = c[i - 1] || '', p2 = c[i - 2] || '', n1 = c[i + 1] || '';
      if (DET.has(p1)) return true;
      if (DET.has(p2) && /^\p{Ll}/u.test(toks[i - 1])) return true;          // Artikel + Eigenschaftswort
      if (c[i] === 'punkt' && (NUMBER.test(n1) || (n1 === 'fur' && c[i + 2] === 'punkt') || (p1 === 'fur' && p2 === 'punkt'))) return true;
      return false;
    };
    const ops = []; let buf = [];
    const emit = op => { if (buf.length) ops.push({ text: buf.join(' ') }); buf = []; ops.push(op); };
    for (let i = 0; i < toks.length;) {
      const w = c[i], n1 = c[i + 1];
      if (w === 'punktchen') { let j = i; while (c[j] === 'punktchen') j++; emit({ mark: '…' }); i = j; continue; }
      if (w === 'punkt' && n1 === 'punkt' && c[i + 2] === 'punkt') { emit({ mark: '…' }); i += 3; continue; }
      if (w === 'drei' && n1 === 'punkte') { emit({ mark: '…' }); i += 2; continue; }
      if ((w === 'neue' || w === 'nachste') && n1 === 'zeile' && !DET.has(c[i - 1] || '')) { emit({ nl: 1 }); i += 2; continue; }
      if (/^neue[rn]?$/.test(w) && /^absatz/.test(n1 || '')) { emit({ nl: 2 }); i += 2; continue; }
      if (w === 'zeilenumbruch' || (w === 'enter' && !asWord(i))) { emit({ nl: 1 }); i++; continue; }
      if (w === 'absatz' && !asWord(i)) { emit({ nl: 2 }); i++; continue; }
      if (SPOKEN_MARK[w] && !((w === 'punkt' || w === 'komma') && asWord(i))) { emit({ mark: SPOKEN_MARK[w] }); i++; continue; }
      buf.push(toks[i]); i++;
    }
    if (buf.length) ops.push({ text: buf.join(' ') });
    return ops;
  }
  // Andere Sprachen als Deutsch: Satzzeichen und Zeilenumbrüche aus der Tabelle (ZIBLOO_SPEECH in i18n.js)
  const SPK = LANG !== 'de' && SPEECH_LANGS ? (() => {
    const L = SPEECH_LANGS[LANG];
    const key = LANG === 'el' ? (t => t.toLocaleLowerCase('el').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')) : (t => fold(t).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''));
    const phrases = Object.entries(L.marks).map(([p, m]) => [p.split(' '), m]).sort((a, b) => b[0].length - a[0].length);
    return { key, phrases, commands: L.commands, wordy: new Set(L.wordy), det: new Set(L.det.split(' ')), lower: new Set(L.lower.split(' ')) };
  })() : null;
  function spokenOpsOther(text) {
    const toks = text.replace(/([.!?;:,])(?=\p{Lu})/gu, '$1 ').split(/\s+/).filter(Boolean), c = toks.map(SPK.key);
    const ops = []; let buf = [];
    const emit = op => { if (buf.length) ops.push({ text: buf.join(' ') }); buf = []; ops.push(op); };
    for (let i = 0; i < toks.length;) {
      const hit = SPK.phrases.find(([p]) => p.every((w, k) => c[i + k] === w) && !(p.length === 1 && SPK.wordy.has(p[0]) && SPK.det.has(c[i - 1] || '')));
      if (!hit) { buf.push(toks[i]); i++; continue; }
      const m = hit[1];
      emit(m === '\n' ? { nl: 1 } : m === '\n\n' ? { nl: 2 } : { mark: m });
      i += hit[0].length;
      if (m === '…') while (c[i] === hit[0][0] && hit[0].length === 1) i++;   // „ellipsis ellipsis“ nur einmal
    }
    if (buf.length) ops.push({ text: buf.join(' ') });
    return ops;
  }
  function handleSpeech(raw) {
    const text = String(raw || '').trim();
    if (!text || isHallucination(text)) return;
    if (isWake(text) || !/[\p{L}\p{N}]/u.test(text)) return;
    for (const part of parseSpeech(text)) {
      if (part.cmd === 'stop') { stopDictation(true); toast(T('Diktieren beendet.')); return; }
      if (part.cmd === 'list') dictNewText({ list: true });
      else if (part.cmd === 'text') dictNewText({});
      else if (part.cmd === 'idea') dictIdea();
      else if (part.text) {
        let cont = false;   // Fortsetzung derselben Äußerung (in Checklisten kein neuer Punkt)
        for (const op of (SPK ? spokenOpsOther(part.text) : spokenOps(part.text))) {
          if (op.mark) { dictMark(op.mark); cont = true; }
          else if (op.nl) { dictNewline(op.nl); cont = false; }
          else { dictInsert(op.text.replace(/^[\s,.;:!?–-]+/, ''), cont); cont = true; }
        }
      }
    }
  }

  // ---------- Einfügen ----------
  // Sorgt dafür, dass ein Text zum Hineinschreiben offen ist, und liefert dessen Eingabefeld
  function dictTarget() {
    if (editing) return editing;
    const t = D.target && byId(D.target);
    if (t && (t.type === 'text' || t.type === 'shape')) { sel = t; startEdit(t, false, true); }
    else dictNewText({});
    return editing;
  }
  function dictInsert(text, cont) {
    if (!text || !ready) return;
    const ed = dictTarget(); if (!ed) return;
    const { ta, it } = ed, start = ta.selectionStart, end = ta.selectionEnd, before = ta.value.slice(0, start);
    let ins = text;
    if (it.type === 'shape' && !before.trim()) ins = ins.replace(/\.$/, '');   // Stichwort in Kasten/Idee: ohne Schlusspunkt
    if (it.type === 'text' && it.list) {
      // Checkliste: jede Äußerung wird ein eigener Punkt, ohne Schlusspunkt
      ins = ins.replace(/\.$/, '');
      const lineSoFar = before.slice(before.lastIndexOf('\n') + 1);
      if (lineSoFar.trim()) ins = (cont ? ' ' : '\n') + ins;
    } else if (before && !/\s$/.test(before)) ins = ' ' + ins;
    // Groß/klein am Anfang: Die Erkennung schreibt jede Äußerung groß, als finge ein Satz an. Nach Komma,
    // Doppelpunkt oder Semikolon geht der Satz aber weiter („Hallo, wie geht's“). Nur kleine Wörter wie
    // „wie“, „und“, „ich“ werden dann kleingeschrieben – Hauptwörter bleiben groß.
    const prev = before.replace(/\s+$/, '');
    // Griechisch: „;“ ist das Fragezeichen und beendet den Satz, „·“ ist das Semikolon
    const goesOn = LANG === 'el' ? /[,:·]$/ : /[,;:]$/, ends = LANG === 'el' ? /[.!;…]$/ : LANG === 'de' ? /[.!?]$/ : /[.!?…]$/;
    const small = w => SPK ? SPK.lower.has(SPK.key(w)) : LOWER.has(w.toLowerCase());
    if (!ins.startsWith('\n') && goesOn.test(prev)) ins = ins.replace(/^(\s*)(\p{Lu}\p{Ll}*)/u, (m, s, w) => small(w) ? s + w.toLocaleLowerCase(LANG_TAG) : m);
    else if (!prev || ends.test(prev) || /\n\s*$/.test(before) || ins.startsWith('\n')) ins = ins.replace(/^(\s*)(\p{Ll})/u, (m, s, ch) => s + ch.toLocaleUpperCase(LANG_TAG));
    ta.setRangeText(ins, start, end, 'end');
    ta.dispatchEvent(new Event('input'));
    D.target = it.id;
    keepVisible(it);
  }
  const LOWER = new Set(('und oder aber denn sondern doch wie was wer wo wann warum weil dass ob wenn als ich du er es wir man ' +
    'der die das den dem des ein eine einen einem einer eines mit von zu zum zur in im an am auf aus bei beim nach vor für über unter um ' +
    'bis seit ohne gegen durch dann also noch schon auch nicht nur sehr so da hier dort jetzt heute bitte ja nein mal gerade immer ' +
    'vielleicht eigentlich trotzdem deshalb danach dabei damit dazu zuerst zum zwar sowie bzw').split(' '));
  // Satzzeichen anhängen: ersetzt ein Zeichen, das die Erkennung selbst gesetzt hat („Hallo.“ + „Komma“ → „Hallo,“)
  function dictMark(mark) {
    if (!ready) return;
    const ed = dictTarget(); if (!ed) return;
    const { ta, it } = ed, before = ta.value.slice(0, ta.selectionStart);
    if (!before.trim() || /\n[ \t]*$/.test(before)) return;            // nichts davor, woran es hängen könnte
    const keep = before.replace(/[ \t]*[,.;:!?·]*[ \t]*$/, '');
    ta.setRangeText(mark, keep.length, ta.selectionEnd, 'end');
    ta.dispatchEvent(new Event('input'));
    D.target = it.id;
  }
  // Zeilenumbruch (n = 1) oder Absatz mit Leerzeile (n = 2); in Checklisten immer nur ein neuer Punkt
  function dictNewline(n = 1) {
    if (!ready) return;
    const ed = dictTarget(); if (!ed) return;
    const { ta, it } = ed, before = ta.value.slice(0, ta.selectionStart);
    const keep = before.replace(LANG === 'el' ? /[ \t]*[,·]?[ \t]*$/ : /[ \t]*[,;]?[ \t]*$/, '');   // ein Komma vor dem Umbruch fällt weg (Griechisch: „;“ ist das Fragezeichen und bleibt)
    if (!keep.trim()) return;                                           // am Anfang: nichts zu tun
    if (it.type === 'text' && it.list) n = 1;
    const add = Math.max(0, n - keep.match(/\n*$/)[0].length);
    ta.setRangeText('\n'.repeat(add), keep.length, ta.selectionEnd, 'end');
    ta.dispatchEvent(new Event('input'));
    D.target = it.id;
  }
  // Neuer Textblock unter dem zuletzt diktierten Element (oder oben links im sichtbaren Bereich)
  function dictNewText(extra) {
    if (!ready) return;
    const last = (editing && editing.it) || (D.target && byId(D.target));
    stopEdit();
    const prev = last && items.includes(last) ? last : null;
    let x, y;
    if (prev) { const b = bbox(prev); x = prev.type === 'text' ? prev.x : b.x; y = b.y + b.h + GRID; }
    else { x = view.x + 60; y = view.y + 60; }
    const it = { id: uid(), type: 'text', x, y, text: '', color: S.colors.text, size: S.sizes.text, snap: showGrid, ...extra };
    if (it.snap) { it.x = Math.round((it.x - TX) / GRID) * GRID + TX; it.y = Math.ceil(it.y / GRID) * GRID; }
    items.push(it); sel = it;
    startEdit(it, true);
    D.target = it.id;
    keepVisible(it);
  }
  // „Zibloo Idee“: neue Idee rund um das Hauptthema. Ohne Hauptthema entsteht zuerst eines.
  function dictIdea() {
    if (!ready) return;
    const cur = (editing && editing.it) || sel;
    let hub = null;
    if (cur && cur.type === 'shape') {
      const up = items.find(l => l.type === 'link' && l.style === 'mind' && l.to === cur.id);
      hub = up ? byId(up.from) : cur;
    }
    stopEdit();
    if (!hub || !items.includes(hub)) hub = D.hub && byId(D.hub);
    addIdea(hub || null);
    if (!editing) return;
    D.hub = hub ? hub.id : editing.it.id;
    D.target = editing.it.id;
    keepVisible(editing.it);
  }
  // Ein neu diktiertes Element soll nicht außerhalb des sichtbaren Bereichs landen
  function keepVisible(it) {
    const b = bbox(it), r = wrap.getBoundingClientRect();
    let moved = false;
    if (b.y + b.h > view.y + r.height - 30) { view.y = Math.round(b.y + b.h - r.height + 120); moved = true; }
    if (b.y < view.y + 10) { view.y = Math.round(b.y - 60); moved = true; }
    if (b.x < view.x + 10 || b.x > view.x + r.width - 80) { view.x = Math.round(b.x - 60); moved = true; }
    if (moved) { if (editing && editing.place) editing.place(); render(); }
  }

  // =====================================================================
  // Start
  // =====================================================================
  async function init() {
    { const t = ls.get('bn-tab'); const b = t && document.querySelector(`#tabs button[data-pan="${t}"]`); if (b) b.click(); }
    ui(); fit(); renderExplorer();
    await Store.init();
    setStatus();
    if (Store.mode === 'disk') {
      $('folderRow').classList.remove('hidden');
      $('showFolder').onclick = () => DESKTOP.fs.show().catch(() => toast('Ordner konnte nicht geöffnet werden.'));
    }
    let t = null;
    try { t = await Store.loadTree(); } catch (e) { console.error(e); }
    tree = (t && Array.isArray(t.nodes)) ? t : { nodes: [], open: {}, current: null };
    tree.open = tree.open || {};
    ensureDefault();
    if (Store.needsPush.tree) { delete Store.needsPush.tree; saveTreeSoon(); }
    await openFile(tree.current, true);
    if (Store.mode === 'memory') toast(T('Achtung: Es wird nicht dauerhaft gespeichert – „Sichern“ nutzen.'));
  }
  // Dateien, die neben die Zeichenfläche fallen, sollen das Programm nicht durch die Datei ersetzen
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => e.preventDefault());
  window.addEventListener('resize', fit);
  new ResizeObserver(() => fit()).observe(wrap);
  // Im Browser (Handy): Programmdateien für den Start ohne Netz vorhalten und den Speicher als dauerhaft
  // markieren, damit der Browser die Notizen nicht bei Platzmangel aufräumt
  if (!DESKTOP && /^https?:$/.test(location.protocol)) {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('Offline-Speicher nicht verfügbar', e));
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }
  init();
})();
