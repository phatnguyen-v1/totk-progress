'use strict';

// ---------- the app's own words ----------
// In the same language as the game text (Settings -> Language; follows TotK Recomp by default). The server
// merges web/i18n/<code>.json over English (USen.json), the source and the fallback for anything missing.
const I18N = (() => {
  try {
    const x = new XMLHttpRequest();
    x.open('GET', '/api/i18n', false);
    x.send();
    if (x.status === 200) return JSON.parse(x.responseText);
  } catch {}
  return { lang: 'USen', locale: 'en-US', strings: {} };
})();
const LOCALE = I18N.locale || 'en-US';
const STR = I18N.strings || {};
const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)) : s);
// t('key', {n: 3}): the text for `key` with {n} filled in. Values may hold markup (only from our own files);
// callers escape what they fill in when the result goes into innerHTML.
const t = (key, vars) => fill(typeof STR[key] === 'string' ? STR[key] : key, vars);
// tn('badge.slots', 2): the plural form for that number (`key.one`, `key.few`, ... `key.other`)
const plural = new Intl.PluralRules(LOCALE);
const tn = (key, n, vars) => {
  const k = `${key}.${plural.select(n)}`;
  return t(k in STR ? k : `${key}.other`, { n, ...vars });
};
// Messages the server sends in English (setup notes, progress, errors): looked up by their English text.
const SERVER_PATTERNS = [
  [/^Drawing the (\w+) map… (\d+)\/(\d+)$/, m => t('msg.drawing', { layer: t('layer.' + m[1]), i: m[2], n: m[3] })],
  [/^Quest list not built: (.*)$/s, m => t('msg.noQuests', { error: m[1] })],
  [/^Could not open port (\d+) on ([^:]+): (.*)$/s, m => t('msg.port', { port: m[1], ip: m[2], error: m[3] })],
  [/^RuntimeError: (.*)$/s, m => tMsg(m[1])],
  [/^map data: /, () => tMsg('Finding shrines, Koroks and everything else in your game files…')],
  [/^outfits: /, () => tMsg('Finding every outfit and where to get it…')],
  [/^could not read slot (\d+): (.*)$/s, m => t('msg.slot', { n: m[1], error: m[2] })],
];
function tMsg(s) {
  if (!s) return s;
  const table = STR.server || {};
  if (typeof table[s] === 'string') return table[s];
  for (const [rx, f] of SERVER_PATTERNS) { const m = rx.exec(s); if (m) return f(m); }
  return s;
}
// Labels the map data has in English (Korok puzzles, fallback names): see build_mapdata.py.
function tData(s) {
  if (!s) return s;
  const table = STR.data || {};
  if (typeof table[s] === 'string') return table[s];
  let m = /^Old map \((\d+)\)$/.exec(s);
  if (m) return t('data.oldMap', { n: m[1] });
  m = /^Dragon's Tear (\d+)$/.exec(s);
  if (m) return t('data.dragonTear', { n: m[1] });
  return s;
}
function applyI18n() {
  document.documentElement.lang = LOCALE;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  for (const a of ['title', 'placeholder', 'aria-label']) {
    document.querySelectorAll(`[data-i18n-${a}]`).forEach(el => el.setAttribute(a, t(el.getAttribute(`data-i18n-${a}`))));
  }
}
applyI18n();
const layerName = l => t('layer.' + l);

// key must match savefile.CATEGORIES; data = map_data.json key. `on`: shown the first time (showing all
// ~2,000 markers at once is slow); the rest is a click away in the legend, or "Show all". `phone`: the
// even smaller first set on phones and tablets opening the map over the network.
const CATS = [
  { key: 'hidden_korok', data: 'hidden_koroks', label: t('cat.hidden_korok'), icon: 'korok_hidden', group: t('group.koroks'), size: 20 },
  { key: 'carry_korok', data: 'carry_koroks', label: t('cat.carry_korok'), icon: 'korok_carry', group: t('group.koroks'), size: 22 },
  { key: 'shrine', data: 'shrines', label: t('cat.shrine'), icon: 'shrine', group: t('group.koroks'), on: true, phone: true },
  { key: 'lightroot', data: 'lightroots', label: t('cat.lightroot'), icon: 'lightroot', group: t('group.koroks'), on: true, phone: true },
  { key: 'cave', data: 'caves', label: t('cat.cave'), icon: 'cave', group: t('group.places'), on: true, phone: true },
  { key: 'bubbul', data: 'bubbuls', label: t('cat.bubbul'), icon: 'bubbul', group: t('group.places'), on: true, phone: true },
  { key: 'well', data: 'wells', label: t('cat.well'), icon: 'well', group: t('group.places') },
  { key: 'chasm', data: 'chasms', label: t('cat.chasm'), icon: 'chasm', group: t('group.places') },
  { key: 'location', data: 'locations', label: t('cat.location'), icon: 'location', group: t('group.places') },
  { key: 'skyview_tower', data: 'skyview_towers', label: t('cat.skyview_tower'), icon: 'skyview_tower', group: t('group.places'), on: true, phone: true, added: 1 },
  { key: 'great_fairy', data: 'great_fairies', label: t('cat.great_fairy'), icon: 'great_fairy', group: t('group.places'), on: true, added: 1 },
  { key: 'hinox', data: 'hinoxes', label: t('cat.hinox'), icon: 'hinox', group: t('group.bosses') },
  { key: 'talus', data: 'taluses', label: t('cat.talus'), icon: 'talus', group: t('group.bosses') },
  { key: 'molduga', data: 'moldugas', label: t('cat.molduga'), icon: 'molduga', group: t('group.bosses') },
  { key: 'flux_construct', data: 'flux_constructs', label: t('cat.flux_construct'), icon: 'flux_construct', group: t('group.bosses') },
  { key: 'frox', data: 'froxes', label: t('cat.frox'), icon: 'frox', group: t('group.bosses') },
  { key: 'gleeok', data: 'gleeoks', label: t('cat.gleeok'), icon: 'gleeok', group: t('group.bosses') },
  // Lynels come back after every Blood Moon, so the game keeps no lasting record: where they are, not tracked
  { key: 'lynel', data: 'lynels', label: t('cat.lynel'), icon: 'lynel', group: t('group.bosses'), track: false, added: 1 },
  { key: 'sages_will', data: 'sages_wills', label: t('cat.sages_will'), icon: 'sages_will', group: t('group.collectibles'), on: true },
  { key: 'old_map', data: 'old_maps', label: t('cat.old_map'), icon: 'old_map', group: t('group.collectibles'), on: true },
  { key: 'addison_sign', data: 'addison_signposts', label: t('cat.addison_sign'), icon: 'addison_sign', group: t('group.collectibles') },
  { key: 'schema_stone', data: 'schema_stones', label: t('cat.schema_stone'), icon: 'schema_stone', group: t('group.collectibles'), on: true },
  { key: 'yiga_schematic', data: 'yiga_schematics', label: t('cat.yiga_schematic'), icon: 'yiga_schematic', group: t('group.collectibles'), on: true },
  { key: 'dragon_tear', data: 'dragon_tears', label: t('cat.dragon_tear'), icon: 'dragon_tear', group: t('group.collectibles'), on: true, added: 1 },
  { key: 'armor_chest', data: 'armor_chests', label: t('cat.armor_chest'), icon: 'armor_chest', group: t('group.chests'), on: true, added: 1 },
  // ~1,200 chests: off unless asked for
  { key: 'treasure_chest', data: 'treasure_chests', label: t('cat.treasure_chest'), icon: 'treasure_chest', group: t('group.chests'), size: 20, added: 1 },
];
// Not a marker layer, but switched on and off in the legend the same way (its key in state.off): place names
const NAMES = 'names';
const LEGEND = [...CATS, { key: NAMES, on: true, phone: true }];
const SKY_Y = 750, DEPTHS_Y = -50, SIZE = 1500;
const POLL_MS = 4000;

// View settings (legend, filters, layer, tab, ...) are kept by the app in config.json (/api/prefs), so they
// survive restarts and a port change, and are the same in the app window and the browser. Read once,
// synchronously, before the page sets itself up; localStorage is only a fallback.
// Opened from another device on the network (Settings -> Open on your phone): a read-only view.
const REMOTE = !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const PREFS = REMOTE ? {} : (() => {
  try {
    const x = new XMLHttpRequest();
    x.open('GET', '/api/prefs', false);
    x.send();
    return x.status === 200 ? JSON.parse(x.responseText) || {} : {};
  } catch { return {}; }
})();
let prefsTimer = null, prefsPending = {};
// A phone keeps its own settings in its browser, under their own names (never mixed with the PC's).
const LS = REMOTE ? 'totkp.phone.' : 'totkp.';
const store = {
  get(k, d) {
    if (k in PREFS) return PREFS[k];
    try { const v = localStorage.getItem(LS + k); return v == null ? d : JSON.parse(v); } catch { return d; }
  },
  set(k, v) {
    PREFS[k] = v;
    try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch {}
    if (REMOTE) return;   // a phone keeps its own view settings
    prefsPending[k] = v;
    clearTimeout(prefsTimer);
    prefsTimer = setTimeout(() => {
      const body = JSON.stringify(prefsPending);
      prefsPending = {};
      fetch('/api/prefs', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-TotK-Progress': '1' }, body, keepalive: true })
        .catch(() => {});
    }, 300);
  },
  flush() {   // closing the window right after a click: send what's still waiting
    if (!Object.keys(prefsPending).length) return;
    clearTimeout(prefsTimer);
    const body = JSON.stringify(prefsPending);
    prefsPending = {};
    fetch('/api/prefs', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-TotK-Progress': '1' }, body, keepalive: true })
      .catch(() => {});
  },
};
addEventListener('pagehide', () => store.flush());

const state = {
  data: null,
  progress: null,
  slot: store.get('slot', 'latest'),
  layer: store.get('layer', 'surface'),
  mode: store.get('mode', 'missing'),
  off: new Set(store.get('off', LEGEND.filter(c => !(REMOTE ? c.phone : c.on)).map(c => c.key))),
  known: new Set(store.get('known', LEGEND.filter(c => !c.added).map(c => c.key))),
  search: '',
  lastMtime: null,
  tab: store.get('tab', 'map'),
  qmode: store.get('qmode', 'active'),
  qtargets: store.get('qtargets', true),
  qstarts: store.get('qstarts', false),
  // Spoiler-free: everything not found yet is a plain "?" (no type, name or Korok route), see render()
  mystery: store.get('mystery', false),
  // Regions without their Skyview Tower as the game's blueprint, see syncReveal()
  reveal: store.get('reveal', false),
  // Player-placed map stamps and beacons/pins from progress.sav, see renderUserMarkers()
  userMarkers: store.get('userMarkers', true),
  covered: {},       // map tile 'col-row' not uncovered whole: the bits of its towers that are on (/api/reveal)
  revealSet: '',     // the folder those tiles are in
  quests: null,      // definitions from /data/quests.json
  openQuest: null,
  omode: store.get('omode', 'missing'),
  outfits: null,     // definitions from /data/outfits.json
  openOutfit: null,
};
// Layers added after the legend was saved start the way a new user would see them (most are on, the
// ~1,200 treasure chests are off), instead of all showing because they aren't in the saved "off" list.
if (LEGEND.some(c => !state.known.has(c.key))) {
  for (const c of LEGEND) if (!state.known.has(c.key) && !(REMOTE ? c.phone : c.on)) state.off.add(c.key);
  store.set('off', [...state.off]);
  store.set('known', LEGEND.map(c => c.key));
}
const QCATS = ['main', 'side_adventure', 'side_quest', 'shrine'].map(k => [k, t('qcat.' + k)]);
const QSTATUS = Object.fromEntries(['active', 'available', 'queued', 'locked', 'done'].map(k => [k, t('qs.' + k)]));

const $ = s => document.querySelector(s);
const layerOf = y => (y >= SKY_Y ? 'sky' : y < DEPTHS_Y ? 'depths' : 'surface');
const toLatLng = p => [-(SIZE / 2 + p.z / 8), SIZE / 2 + p.x / 8];
const fmtTime = s => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? t('time.hm', { h, m }) : t('time.m', { m }); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- map ----------
const map = L.map('map', { crs: L.CRS.Simple, minZoom: -1.5, maxZoom: 3, zoomSnap: 0.25, attributionControl: false, zoomControl: true });
const bounds = [[-SIZE, 0], [0, SIZE]];
const overlays = {};
// Map built from the game's own map tiles: 12 x 10 tiles of 1000 world units = 125 units in this 1500 px space,
// rows start 125 px down (z -5000). Three detail levels: 300 px tiles zoomed out, 840 px tiles zoomed in, and
// the game's 3000 px tiles for the closest zoom (as close as the game's own map), each cut into split x split pieces.
const GameTiles = L.TileLayer.extend({
  // ?v=: a new URL after the tiles are redrawn, so the browser doesn't keep showing cached old tiles
  getTileUrl(c) { return `${this.folder(c.x, c.y - 1)}/${c.x}-${c.y - 1}.webp?v=${state.tileStamp}`; },
  // (the Depths have one version of each tile: depthsTiles)
  folder(col, row) {
    const { layerName, lod } = this.options, bits = layerName === 'depths' ? undefined : state.covered[`${col}-${row}`];
    return `/assets/tiles/${bits === undefined ? `${layerName}/${lod}` : `reveal/${state.revealSet}/${layerName}/${lod}/${bits}`}`;
  },
  // Tiles whose picture changed get it in place: the old one stays until the new one is there, no flicker
  refresh() {
    for (const { el, coords } of Object.values(this._tiles || {})) {
      const url = this.getTileUrl(coords);
      if (el.getAttribute('src') !== url) el.src = url;
    }
  },
  // (Leaflet would take the new picture for a new tile and fade it in from nothing)
  _tileReady(coords, err, el) {
    const tile = this._tiles && this._tiles[this._tileCoordsToKey(coords)];
    if (err && el.src.includes('/tiles/reveal/')) revealLost();
    if (err || !tile || !tile.loaded) L.TileLayer.prototype._tileReady.call(this, coords, err, el);
  },
});
// A split level is a tile layer at native zoom log2(split): its pieces are 125 px there too, and the first row of
// pieces starts `split` pieces down. Piece (x, y) is tile (x / split, (y - split) / split), piece (x % split, ...).
const SplitTiles = GameTiles.extend({
  getTileUrl(c) {
    const n = this.options.split, y = c.y - n, col = Math.floor(c.x / n), row = Math.floor(y / n);
    return `${this.folder(col, row)}/${col}-${row}-${c.x % n}-${y % n}.webp?v=${state.tileStamp}`;
  },
});
// The Depths with unexplored regions on: what the save's Lightroots haven't lit is covered here in the page, as the game
// does it (depths.js). A tile is a box with its picture in it: the map's own, the dark grid, or both mixed.
const depths = { mask: null, on: false, grids: {} };   // grids: 'lod/x-y': its pixels and the dark picture
function loadPicture(src) {
  return new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => fail(new Error('no ' + src));
    img.src = src;
  });
}
function pixelsOf(img) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
}
function painted(px, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext('2d'), image = ctx.createImageData(px, px);
  paint(image.data);
  ctx.putImageData(image, 0, 0);
  return canvas;
}
function depthsGrid(lod, piece) {
  const key = `${state.revealSet}/grid/${lod}/${piece}`;
  return depths.grids[key] = depths.grids[key] || loadPicture(`/assets/tiles/reveal/${key}.webp?v=${state.tileStamp}`).then(async img => {
    const px = img.naturalWidth, pixels = pixelsOf(img);
    const canvas = painted(px, out => DepthsMask.paint(out, null, pixels, px));
    return { px, pixels, dark: URL.createObjectURL(await new Promise(done => canvas.toBlob(done))) };
  }).catch(e => { delete depths.grids[key]; throw e; });
}
const depthsTiles = Base => Base.extend({
  createTile(coords, done) {
    const el = L.DomUtil.create('div', 'depths-tile');
    el.done = err => { el.done = null; done(err, el); };
    this.fill(el, coords);
    return el;
  },
  refresh() { for (const { el, coords } of Object.values(this._tiles || {})) this.fill(el, coords); },
  // Puts the picture for the current save into the box; the old one stays until the new one is there
  async fill(el, coords) {
    if (revealWait) return;   // showReveal calls again
    const n = this.options.split || 1, size = 1000 / n, y = coords.y - n;
    const x = -6000 + coords.x * size, z = -5000 + y * size, url = this.getTileUrl(coords);
    const look = depths.on ? DepthsMask.look(depths.mask, x, z, size) : 'open';
    const shows = look === 'open' ? url : `${look} ${state.revealSet} ${url}`;
    if (el.shows === shows) return;
    el.shows = shows;
    try {
      const grid = look === 'open' ? null : await depthsGrid(this.options.lod, `${coords.x % n}-${y % n}`);
      let picture = await loadPicture(look === 'dark' ? grid.dark : url);
      if (el.shows !== shows) return;
      if (grid && look !== 'dark') {
        const pixels = pixelsOf(picture);
        picture = painted(grid.px, out => DepthsMask.paint(out, pixels, grid.pixels, grid.px, depths.mask, x, z, size));
      }
      el.replaceChildren(picture);
      if (el.done) el.done();
    } catch (e) {
      if (el.shows !== shows) return;
      el.shows = null;
      if (look !== 'open') revealLost();
      if (el.done) el.done(e);
    }
  },
  _tileReady(coords, err, el) { L.GridLayer.prototype._tileReady.call(this, coords, err, el); },
});
const DepthsTiles = depthsTiles(GameTiles), DepthsSplitTiles = depthsTiles(SplitTiles);
function showDepths(spots) {
  depths.on = !!spots;
  if (!spots) return;
  depths.mask = depths.mask || DepthsMask.create();
  depths.mask.set(spots);
}
// The 840 px tiles are added on top from this zoom on. Switched here, not with the layers' minZoom/maxZoom:
// Leaflet rounds the zoom before checking those, so with quarter-step zooms both layers could be off at
// once (e.g. 1.25 rounds to 1) and the map went black in places. The 300 px layer always stays underneath,
// so there's no gap while detailed tiles load.
const DETAIL_ZOOM = 1.25;
// The 3000 px pieces from where the 840 px tiles would start to be stretched (840 = 125 * 2^2.75), up to MAX_ZOOM.
const FINE_ZOOM = 2.75, MAX_ZOOM = 4;
function gameTileLayer(name) {
  const common = { layerName: name, tileSize: 125, minNativeZoom: 0, maxNativeZoom: 0, minZoom: -10, maxZoom: 10,
    noWrap: true, bounds: L.latLngBounds([[-1375, 0], [-125, 1500]]), keepBuffer: 4 };
  const [Whole, Split] = name === 'depths' ? [DepthsTiles, DepthsSplitTiles] : [GameTiles, SplitTiles];
  const far = new Whole('', { ...common, lod: '02', zIndex: 1 });
  const near = new Whole('', { ...common, lod: '01', zIndex: 2 });
  const split = state.tileSplit && state.tileSplit['00'];
  const z = split && Math.log2(split);
  const fine = split ? new Split('', { ...common, lod: '00', split, minNativeZoom: z, maxNativeZoom: z, zIndex: 3, keepBuffer: 2 }) : null;
  const group = L.layerGroup([far]);
  const toggle = (layer, want) => {
    if (want && !group.hasLayer(layer)) group.addLayer(layer);
    else if (!want && group.hasLayer(layer)) group.removeLayer(layer);
  };
  group.syncDetail = () => {
    toggle(near, map.getZoom() >= DETAIL_ZOOM);
    if (fine) toggle(fine, map.getZoom() >= FINE_ZOOM);
  };
  group.refresh = () => { for (const layer of [far, near, fine]) if (layer) layer.refresh(); };
  return group;
}
map.on('zoomend', () => { const o = overlays[state.layer]; if (o && o.syncDetail) o.syncDetail(); });
// ---------- unexplored regions as the game shows them (off by default) ----------
// The game has each tile ready for every set of towers; the app draws the ones this save needs (towerreveal.py) and
// says which tiles to show instead of the whole ones, and which spots of the Depths are lit (depthsTiles). Nothing is
// asked for or drawn while the setting is off.
const REVEAL_POLL_MS = 500;
let revealTimer = null, revealRun = 0, revealNote = '';
// the page just opened with it on: no map yet rather than a glimpse of all of it
let revealWait = state.reveal;
function showRevealWait() {
  map.getContainer().classList.toggle('reveal-wait', revealWait);
  renderRevealNote();
}
function showReveal(covered, set, lit, note = '') {
  state.covered = covered;
  if (set !== state.revealSet) depths.grids = {};
  state.revealSet = set;
  if (lit !== undefined) showDepths(lit);
  revealWait = false;
  setRevealNote(note);
  showRevealWait();
  for (const o of Object.values(overlays)) o.refresh();
}
function setRevealNote(note) {
  revealNote = note;
  renderRevealNote();
}
// The line under the switch
const revealText = () => revealNote || t('reveal.what');
function renderRevealNote() {
  const el = $('#reveal-note');
  if (!el) return;
  if (el.textContent !== revealText()) el.textContent = revealText();
}
async function syncReveal() {
  clearTimeout(revealTimer);
  const run = ++revealRun;   // a newer call (another save, the switch) makes this one's answer worthless
  if (!state.reveal) { showReveal({}, '', null); return; }
  try {
    const r = await getJSON('/api/reveal?slot=' + encodeURIComponent(state.slot));
    if (run !== revealRun) return;
    if (r.ready) { showReveal(r.tiles, r.set, r.depths); return; }
    setRevealNote(r.progress == null ? tMsg('Updating the map from your game files…')   // drawn once that's done
      : t('reveal.drawing', { pct: Math.round(r.progress * 100) }));
    showRevealWait();
    revealTimer = setTimeout(syncReveal, REVEAL_POLL_MS);
  } catch (e) {
    if (run !== revealRun) return;
    if (e instanceof TypeError) revealTimer = setTimeout(syncReveal, POLL_MS);   // the app isn't running: keep the map as it is
    else showReveal(state.covered, state.revealSet, undefined, t('reveal.error', { error: tMsg(e.message) }));
  }
}
// A tile isn't there: the map was rebuilt while this page slept (a locked phone), and the app has dropped the old ones
let revealLostTimer = null;
function revealLost() {
  clearTimeout(revealLostTimer);
  revealLostTimer = setTimeout(syncReveal, REVEAL_POLL_MS);
}
async function setupBaseMaps() {
  let meta = null;
  try { meta = await getJSON('/assets/tiles/meta.json'); } catch {}
  state.tileStamp = meta ? (meta.built || meta.version || 1) : 1;
  // the closest zoom once the 3000 px level is drawn (older installs draw it in the background update)
  state.tileSplit = meta && (meta.lods || []).includes('00') ? meta.split || null : null;
  if (state.tileSplit) map.setMaxZoom(MAX_ZOOM);
  // tiles drawn from the player's game files at setup; without them the map stays blank but markers still work
  for (const l of ['surface', 'sky', 'depths']) overlays[l] = gameTileLayer(l);
  state.mapSource = meta ? 'game' : 'none';
  // Icons taken from the player's own game files (build_icons.py); the app's own SVGs otherwise.
  try {
    const m = await getJSON('/assets/gameicons/meta.json');
    state.gameIcons = new Set(m.icons);
    state.iconStamp = m.built || 0;   // new URL after a rebuild, so the browser doesn't keep old cached icons
  } catch {}
  document.querySelectorAll('#layers img[data-icon]').forEach(img => { img.src = iconSrc(img.dataset.icon); });
}
const iconSrc = name => (state.gameIcons && state.gameIcons.has(name)
  ? `/assets/gameicons/${name}.png?v=${state.iconStamp}` : `/icons/${name}.svg`);
map.fitBounds(bounds);
map.setMaxBounds(L.latLngBounds(bounds).pad(0.2));
const markerLayer = L.layerGroup().addTo(map);
const questLayer = L.layerGroup().addTo(map);
const scaleIcons = () => {
  const z = map.getZoom(); // -1.5 (whole map) .. 3
  const s = z <= -1 ? 0.5 : z <= 0 ? 0.65 : z <= 1 ? 0.85 : z <= 2 ? 1 : 1.15;
  map.getContainer().style.setProperty('--s', s);
  // which place names show (style.css: #map.lt<n> shows .place.t<n>)
  LABEL_ZOOM.forEach((from, i) => map.getContainer().classList.toggle('lt' + (i + 1), z >= from));
  declutterLabels();
};
// ---------- place names ----------
// Text on the map, like the game's own map: the big places from mid zoom, the rest as you zoom in (tier n shows from
// LABEL_ZOOM[n - 1] on; the whole-map view has none). Locations by their kind (build_mapdata: the LocationArea
// category): towns, temples and sky archipelagos first; stables, the big spots (Great Plateau, the Depths' mines and
// groves) and Skyview Towers next; then shrines, lightroots and the middle spots; Bargainer Statues and Forge
// Constructs last. Device Dispensers all have the same name, so none.
const LABEL_ZOOM = [-0.75, 0.5, 1.5, 2.5];
const placeTier = k => (/^(City|Dungeon|SkyArchipelago)$/.test(k) ? 1 : /^(Stable|SpotBig)/.test(k) ? 2
  : /^SpotMiddle/.test(k) ? 3 : k === 'Marker' ? 4 : 0);
const LABEL_CATS = { skyview_tower: 2, shrine: 3, lightroot: 3, location: o => placeTier(o.kind) };
// The game map's other names (build_mapdata.area_names): the regions on the zoomed-out map, lakes, mountains, woods and
// ruins only close in. Regions give way to towns, the small ones to every place name. A label the game keeps for
// particular zoom levels shows from closer in: the game's Near is our z 2, its Nearest our z 3.
const REGION_ZOOM = [-Infinity, 0.5], AREA_ZOOM = [2, Infinity], AREA_NEAREST = 3;
function areaZoom(kind, zoom) {
  if (kind === 'district') return REGION_ZOOM;
  if (!zoom) return AREA_ZOOM;
  const near = /Near\b/.test(zoom), nearest = zoom.includes('Nearest');
  return near || nearest ? [near ? AREA_ZOOM[0] : AREA_NEAREST, nearest ? Infinity : AREA_NEAREST] : null;   // Far(thest): none
}
const labelShown = (m, z) => (m._zoom ? z >= m._zoom[0] && z < m._zoom[1] : z >= LABEL_ZOOM[m._tier - 1]);
// Under the markers and never clickable: a click goes through to the marker (and the stacked-marker list) below.
map.createPane('labels').style.zIndex = 550;
const labelLayer = L.layerGroup().addTo(map);
let labelKey = null, areaLabels = [];
function renderLabels() {
  const on = !!state.data && !state.off.has(NAMES);
  const key = on ? `${state.layer}|${state.mystery}|${state.progress ? `${state.progress.slot}:${state.progress.mtime}` : ''}` : 'off';
  if (key === labelKey) return;
  labelKey = key;
  labelLayer.clearLayers();
  areaLabels = [];
  if (!on) return;
  const done = state.progress ? state.progress.done : {};
  const found = (state.progress && state.progress.found) || {};
  for (const cat of CATS) {
    const tier = LABEL_CATS[cat.key];
    if (!tier) continue;
    const d = done[cat.key] || [], f = found[cat.key] || [];
    (state.data[cat.data] || []).forEach((o, i) => {
      const n = typeof tier === 'function' ? tier(o) : tier;
      // only on its own layer (sky / surface / depths), like the markers; spoiler-free: a place not visited or
      // found yet keeps its name to itself, like its ? marker
      if (!n || !o.display_name || layerOf(o.position.y) !== state.layer || (state.mystery && !d[i] && !f[i])) return;
      const m = L.marker(toLatLng(o.position), { pane: 'labels', interactive: false, keyboard: false,
        icon: L.divIcon({ className: `place t${n}`, html: `<span>${esc(tData(o.display_name))}</span>`, iconSize: [0, 0] }) });
      m._tier = n;
      labelLayer.addLayer(m);
    });
  }
  for (const a of state.data.area_names || []) {   // also in spoiler-free mode: they name the land, not something to find
    if (a.layer !== state.layer) continue;
    for (const l of a.labels) {
      const zoom = areaZoom(a.kind, l.zoom);
      if (!zoom) continue;
      const m = L.marker(toLatLng(l), { pane: 'labels', interactive: false, keyboard: false,
        icon: L.divIcon({ className: `area k-${a.kind}`, html: `<span>${esc(a.name)}</span>`, iconSize: [0, 0] }) });
      m._zoom = zoom;
      m._tier = a.kind === 'district' ? 1.5 : 5;   // after the towns' names or after all of them
      areaLabels.push(m);
    }
  }
  declutterLabels();
}
// Places that share a spot (Lookout Landing, its Skyview Tower and the Emergency Shelter) would print their names on
// top of each other: at each zoom, a name that overlaps one of a bigger tier (or an earlier one of its own) is left out.
function declutterLabels() {
  const z = map.getZoom(), shown = [];
  // the area names are only on the map at their own zooms: there are ~500, and Leaflet moves each one on every zoom
  for (const m of areaLabels) {
    const on = labelShown(m, z);
    if (on !== labelLayer.hasLayer(m)) on ? labelLayer.addLayer(m) : labelLayer.removeLayer(m);
  }
  labelLayer.eachLayer(m => {
    if (!m._icon) return;
    m._icon.classList.remove('hid');
    if (labelShown(m, z)) shown.push(m);
  });
  if (!shown.length) return;
  shown.sort((a, b) => a._tier - b._tier);
  const top = 11 * (parseFloat(map.getContainer().style.getPropertyValue('--s')) || 1) + 1;
  const boxes = shown.map(m => {   // all reads first, then all writes: one layout
    const sp = m._icon.firstChild, p = map.latLngToLayerPoint(m.getLatLng()), w = sp.offsetWidth / 2, h = sp.offsetHeight;
    if (m._zoom) return [p.x - w, p.y - h / 2, p.x + w, p.y + h / 2];   // area names: centred on their spot
    return [p.x - w, p.y + top, p.x + w, p.y + top + h];
  });
  const kept = [];
  shown.forEach((m, i) => {
    const b = boxes[i];
    if (kept.some(k => b[0] < k[2] && b[2] > k[0] && b[1] < k[3] && b[3] > k[1])) m._icon.classList.add('hid');
    else kept.push(b);
  });
}
map.on('zoomend', scaleIcons);
scaleIcons();
const pathLayer = L.layerGroup().addTo(map);
// In spoiler-free mode all ? markers are shown or hidden together, under this key in state.off: one filter per
// category would tell which ? is a Korok and which a chest. The category filters then only apply to what's found.
const UNK = 'undiscovered';
// All map markers (icons and ? alike) are drawn on one canvas, not as HTML elements: with every category on, the
// ~2,700 surface markers as HTML made the map lag on every pan and zoom. Above the place names, under the quest,
// outfit and Link markers (still HTML, and few).
map.createPane('icons').style.zIndex = 560;
const markerRenderer = L.canvas({ padding: 0.3, pane: 'icons' });
const iconScale = () => parseFloat(map.getContainer().style.getPropertyValue('--s')) || 1;
const unkRadius = () => 10 * iconScale();
// the size markers grow to under the mouse or when lit up from a stacked-marker list
const HOVER = 1.35;
// icon pictures, loaded once; the canvas is redrawn when one arrives
const iconImgs = {};
let imgRedraw = 0;
function iconImg(name) {
  const src = iconSrc(name);
  let im = iconImgs[src];
  if (!im) {
    im = iconImgs[src] = new Image();
    im.onload = () => {
      if (!imgRedraw) imgRedraw = requestAnimationFrame(() => { imgRedraw = 0; if (markerRenderer._map) markerRenderer._redraw(); });
    };
    im.src = src;
  }
  return im;
}
// One marker on the canvas: the category's icon at its size times the zoom's scale, faded with a ✓ when done, a …
// when found; clicks and hovers within the icon (Leaflet's canvas hit test uses the radius, half the icon).
const IconMarker = L.CircleMarker.extend({
  options: { stroke: false, fill: false },
  initialize(latlng, options) {
    L.CircleMarker.prototype.initialize.call(this, latlng, { ...options, radius: options.size / 2 * iconScale() });
    this.on('mouseover', () => { this._hover = true; this.bringToFront(); this.redraw(); });
    this.on('mouseout', () => { this._hover = false; this.redraw(); });
  },
  // room for the hover size and the badge, so the canvas clears and redraws all of it
  _updateBounds() {
    const r = this._radius * HOVER + 8;
    this._pxBounds = new L.Bounds(this._point.subtract([r, r]), this._point.add([r, r]));
  },
  _updatePath() {
    const rd = this._renderer;
    if (!rd._drawing || this._empty()) return;
    const ctx = rd._ctx, p = this._point, o = this.options;
    const big = this._hover || this._lit;
    const s = this._radius * 2 * (big ? HOVER : 1);
    const im = iconImg(o.icon);
    if (this._lit) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, s / 2 + 3, 0, 2 * Math.PI);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (im.complete && im.naturalWidth) {
      ctx.globalAlpha = o.done ? 0.5 : 1;
      ctx.drawImage(im, p.x - s / 2, p.y - s / 2, s, s);
      ctx.globalAlpha = 1;
    }
    if (o.done || o.found) {
      const br = 6, c = p.add([s / 2 - 2, s / 2 - 2]);
      ctx.beginPath();
      ctx.arc(c.x, c.y, br, 0, 2 * Math.PI);
      ctx.fillStyle = o.done ? DONE_COLOR : '#6fd3c2';
      ctx.fill();
      ctx.fillStyle = '#0b1a0b';
      ctx.font = `700 ${o.done ? 9 : 10}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(o.done ? '✓' : '…', c.x, o.done ? c.y + 0.5 : c.y - 2);
    }
  },
});
const DONE_COLOR = getComputedStyle(document.documentElement).getPropertyValue('--done').trim() || '#7ccf7a';
const iconMarker = (cat, latlng, done, found) => new IconMarker(latlng, { renderer: markerRenderer, icon: cat.icon,
  size: cat.size || 24, done, found });
// icons and ? markers follow the zoom's scale (scaleIcons sets --s on zoomend, before this): set the sizes, then one redraw
map.on('zoomend', () => {
  const s = iconScale(), r = unkRadius();
  markerLayer.eachLayer(m => {
    m._radius = m.options.radius = m instanceof IconMarker ? m.options.size / 2 * s : r;
    if (m._map) m._project();
  });
  if (markerRenderer._map) markerRenderer._redraw();
});
const UnkMarker = L.CircleMarker.extend({
  _updatePath() {
    const r = this._renderer;
    r._updateCircle(this);
    if (!r._drawing || this._empty()) return;
    const ctx = r._ctx, p = this._point;
    ctx.fillStyle = '#f1ead6';
    ctx.font = `800 ${Math.round(this._radius * 1.25)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', p.x, p.y + 1);
  },
});
const unkMarker = latlng => new UnkMarker(latlng, { renderer: markerRenderer, radius: unkRadius(), color: '#c9c2ae', weight: 1.5,
  fillColor: '#3a3f46', fillOpacity: 1 });
const unkRows = o => `<div class="row">${esc(t('mystery.pop'))} · ${esc(layerName(layerOf(o.position.y)))}</div>
  <div class="row">x ${Math.round(o.position.x)} · y ${Math.round(o.position.y)} · z ${Math.round(o.position.z)}</div>`;

// one of a kind, for names of markers without one of their own (Korok seed: Lift the rock, ...)
const SINGULAR = Object.fromEntries(['hidden_korok', 'carry_korok', 'hinox', 'talus', 'molduga', 'flux_construct', 'frox',
  'gleeok', 'sages_will', 'old_map', 'addison_sign', 'lynel', 'armor_chest', 'treasure_chest'].map(k => [k, t('one.' + k)]));
// what "done" means, per layer (default: Done / Not yet)
const DONE_WORDS = Object.fromEntries(['skyview_tower', 'great_fairy', 'armor_chest', 'treasure_chest', 'dragon_tear']
  .map(k => [k, [t(`done.${k}.yes`), t(`done.${k}.no`)]]));
function objName(cat, o) {
  if (o.display_name) return tData(o.display_name);
  const one = SINGULAR[cat.key] || cat.label;
  return o.type ? t('name.typed', { name: one, type: tData(o.type) }) : one;
}

// what tells a marker apart from another of its kind in the same spot: a chest's contents, else its height
const stackNote = o => o.drop ? o.display_name || o.drop : t('stack.height', { h: Math.round(o.position.y) });

function popupRows(cat, o, done, found) {
  const p = o.position;
  const [yes, no] = DONE_WORDS[cat.key] || [t('done.yes'), t('done.no')];
  const status = cat.track === false
    ? `<div class="row">${esc(t('pop.lynel'))}</div>`
    : `<div class="row">${esc(t('pop.status'))} <span class="st ${done ? 'yes' : found ? 'found' : 'no'}">${esc(done ? yes : found ? t('pop.found') : no)}</span></div>`;
  return `<div class="row">${esc(cat.label)} · ${esc(layerName(layerOf(p.y)))}</div>
    ${status}
    <div class="row">x ${Math.round(p.x)} · y ${Math.round(p.y)} · z ${Math.round(p.z)}</div>${done ? '' : hintRows(o, found)}`;
}
// What helps to get it: how a chest is hidden, the cave it's in, the quest that opens a shrine, a Hinox's weapons
function hintRows(o, found) {
  const rows = [];
  if (o.hint) rows.push(t(`hint.${o.hint}`));
  if (o.quest && !found) rows.push(t('hint.quest', { quest: o.quest }));   // a found shrine is already open
  if (o.cave != null) rows.push(o.cave ? t('hint.caveName', { name: o.cave }) : t('hint.cave'));
  if (o.carries) rows.push(t('hint.carries', { items: o.carries.join(' · ') }));
  return rows.map(r => `<div class="row hint">${esc(r)}</div>`).join('');
}

// ---------- stacked markers ----------
// Markers that sit on top of each other (a chest on a Korok's rock, a side quest next to a shrine, Link standing on
// something) can't all be clicked. So a click looks for every marker drawn near the clicked one: one alone opens its
// own popup, several open one list, a row per marker that expands to that marker's details. Each marker carries what
// the list needs in _st: { icon: html, name, st: 'yes' | 'found' | 'no' | '' (status dot), body: () => html, pop?: () => html,
// kind?: what it is (Caves, Bubbul frogs), note?: what sets it apart from others of its kind (Royal Guard Boots, at 120 m) }.
// A ? (spoiler-free) marker has neither: its row may only ever say "#1", "#2".
// Only the current layer (sky / surface / depths) is ever drawn, so a stack never mixes layers.
const stackLayers = () => [markerLayer, questLayer, outfitLayer, userMarkerLayer, playerLayer];
function stackable(m, st) {
  m._st = st;
  return m.on('click', stackClick);
}
function popAnchor(m) {
  if (m instanceof L.CircleMarker) return L.point(0, -m.getRadius());
  const o = m.options.icon.options;
  return L.point(o.popupAnchor && (o.popupAnchor[0] || o.popupAnchor[1]) ? o.popupAnchor : [0, -(o.iconSize ? o.iconSize[1] / 2 : 11)]);
}
// The popup isn't bound to the marker, so close it ourselves when the marker goes (a layer switch, a filter, the
// save updating), as a bound popup would.
function openAt(m, content, opts) {
  const p = L.popup({ offset: L.point(0, 7).add(popAnchor(m)), ...opts }).setLatLng(m.getLatLng()).setContent(content).openOn(map);
  m.once('remove', () => map.closePopup(p));
  m._pop = p;
  return p;
}
// A marker that moved (Link, live) takes its own popup along, with new content. A stack's list stays where it is:
// it's about that spot. No autopan, or the popup would drag the map along with it.
function movePopup(m, content) {
  const p = m._pop;
  if (!p || !map.hasLayer(p) || p.getContent() instanceof Element) return;
  p.options.autoPan = false;
  p.setLatLng(m.getLatLng());
  if (p.getContent() !== content) p.setContent(content);
}
function stackClick(e) {
  const m = e.target;
  const c = map.latLngToContainerPoint(m.getLatLng());
  const r = 16 * (parseFloat(map.getContainer().style.getPropertyValue('--s')) || 1);
  const hits = [];
  for (const g of stackLayers()) g.eachLayer(o => {
    if (!o._st) return;
    const d = map.latLngToContainerPoint(o.getLatLng()).distanceTo(c);
    if (d <= r) hits.push([o === m ? -1 : d, o]);
  });
  if (hits.length < 2) return openAt(m, m._st.pop ? m._st.pop() : `<div class="pop"><h3>${esc(m._st.name)}</h3>${m._st.body()}</div>`);
  hits.sort((a, b) => a[0] - b[0]);
  openAt(m, stackList(hits.map(h => h[1])), { maxHeight: 360, minWidth: 220, className: 'stack-popup' });
}
// Hover a row (or open it) and its marker lights up on the map, so it's clear which icon the row is.
let stackLit = null;
function lightMarker(m) {
  if (stackLit === m) return;
  if (stackLit) {
    if (stackLit instanceof IconMarker) { stackLit._lit = false; stackLit.redraw(); }
    else if (stackLit instanceof L.CircleMarker) stackLit.setStyle({ color: '#c9c2ae', weight: 1.5 });
    else { stackLit.setZIndexOffset(stackLit._stZ || 0); stackLit._icon && stackLit._icon.classList.remove('stack-hl'); }
  }
  stackLit = m;
  if (!m) return;
  if (m instanceof IconMarker) { m._lit = true; m.bringToFront(); m.redraw(); }
  else if (m instanceof L.CircleMarker) { m.setStyle({ color: '#fff', weight: 3 }); m.bringToFront(); }
  else { m._stZ = m.options.zIndexOffset; m.setZIndexOffset(20000); m._icon && m._icon.classList.add('stack-hl'); }
}
map.on('popupclose', () => lightMarker(null));
// Rows that would read the same (a cave and its Bubbul frog, two chests) get a word after the name: the kind when
// the look-alikes are different kinds of thing, else the note (a chest's contents, a height), else a number. Rows
// with a name of their own get nothing.
function stackQualifiers(ms) {
  const out = ms.map(() => '');
  const groups = {};
  ms.forEach((m, i) => (groups[m._st.name] = groups[m._st.name] || []).push(i));
  for (const g of Object.values(groups)) {
    if (g.length < 2) continue;
    const kinds = new Set(g.map(i => ms[i]._st.kind || ''));
    for (const i of g) out[i] = (kinds.size > 1 ? ms[i]._st.kind : ms[i]._st.note) || '';
    const seen = {};
    for (const i of g) seen[out[i]] = (seen[out[i]] || 0) + 1;
    const n = {};
    for (const i of g) if (seen[out[i]] > 1) { n[out[i]] = (n[out[i]] || 0) + 1; out[i] = `${out[i]} #${n[out[i]]}`.trim(); }
  }
  return out;
}
function stackList(ms) {
  const el = document.createElement('div');
  const qual = stackQualifiers(ms);
  el.className = 'pop stack';
  el.innerHTML = `<h3>${esc(t('stack.title', { n: ms.length }))}</h3>` + ms.map((m, i) => `<details data-i="${i}">
    <summary><span class="si">${m._st.icon}</span><span class="nm">${esc(m._st.name)}${qual[i] ? ` <span class="nq">· ${esc(qual[i])}</span>` : ''}</span>${m._st.st ? `<i class="sd ${m._st.st}"></i>` : ''}</summary>
    <div class="sb"></div></details>`).join('');
  const rows = [...el.querySelectorAll('details')];
  const openRow = () => rows.find(d => d.open);
  rows.forEach(d => {
    const m = ms[d.dataset.i];
    d.addEventListener('toggle', () => {
      if (!d.open) { if (!openRow()) lightMarker(null); return; }
      d.querySelector('.sb').innerHTML = m._st.body();
      rows.forEach(o => o !== d && (o.open = false));   // one open at a time
      lightMarker(m);
    });
    d.querySelector('summary').addEventListener('mouseenter', () => lightMarker(m));
  });
  el.addEventListener('mouseleave', () => { const o = openRow(); lightMarker(o ? ms[o.dataset.i] : null); });
  return el;
}

// ---------- render ----------
function render() {
  markerLayer.clearLayers();
  pathLayer.clearLayers();
  if (!state.data) return;
  const q = state.tab === 'map' ? state.search.trim().toLowerCase() : '';
  const done = state.progress ? state.progress.done : {};
  const foundAll = (state.progress && state.progress.found) || {};
  const unkOff = state.off.has(UNK);
  const ms = [];
  for (const cat of CATS) {
    const catOff = state.off.has(cat.key);
    if (catOff && (!state.mystery || unkOff)) continue;
    const list = state.data[cat.data] || [];
    const flags = done[cat.key] || [];
    const found = foundAll[cat.key] || [];
    list.forEach((o, i) => {
      const isDone = !!flags[i];
      const isFound = !isDone && !!found[i];
      const hidden = state.mystery && !isDone && !isFound;
      if (hidden ? unkOff : catOff) return;
      if (state.mode === 'missing' && isDone) return;
      if (state.mode === 'done' && !isDone) return;
      if (layerOf(o.position.y) !== state.layer) return;
      // a ? never matches a search: typing "Korok" would show which ones are Koroks
      if (q && (hidden || !objName(cat, o).toLowerCase().includes(q))) return;
      const m = hidden ? unkMarker(toLatLng(o.position)) : iconMarker(cat, toLatLng(o.position), isDone, isFound);
      stackable(m, hidden
        ? { icon: '<b class="unk">?</b>', name: t('mystery.label'), st: '', body: () => unkRows(o) }
        : { icon: `<img src="${iconSrc(cat.icon)}" alt="">`, name: objName(cat, o), st: cat.track === false ? '' : isDone ? 'yes' : isFound ? 'found' : 'no',
            body: () => popupRows(cat, o, isDone, isFound), kind: SINGULAR[cat.key] || cat.label, note: stackNote(o) });
      ms.push(m);
      const path = o.path && (o.path.flowers ? o.path.flowers.map(f => f.position) : o.path.start && [o.path.start, o.path.end]);
      if (path && !isDone && !hidden) {
        pathLayer.addLayer(L.polyline(path.map(toLatLng), { color: cat.key === 'carry_korok' ? '#e3c27a' : '#6fd3c2', weight: 2, opacity: 0.8, dashArray: '4 4', interactive: false }));
        if (o.path.flowers) for (const f of path) pathLayer.addLayer(L.circleMarker(toLatLng(f), { radius: 2.5, color: '#f5a3d0', weight: 1, fillOpacity: 1, interactive: false }));
      }
    });
  }
  // drawn north to south, so a marker further down the map is on top, as HTML markers were
  ms.sort((a, b) => b.getLatLng().lat - a.getLatLng().lat).forEach(m => markerLayer.addLayer(m));
  renderLabels();
  renderUserMarkers();
  renderPlayer();
}

// Player-placed map stamps and beacons/pins from progress.sav. Shown on the layer they belong to.
const userMarkerLayer = L.layerGroup().addTo(map);
const PIN_HEX = { red: '#eb4b41', blue: '#4691ff', yellow: '#fad23c', green: '#5ad773', purple: '#b96efa', light_blue: '#69e6ff' };
const stampName = k => t('stamp.' + k);
const pinName = k => t('pin.' + k);
function userMarkerIcon(name, fallbackHtml, size, cls) {
  const has = state.gameIcons && state.gameIcons.has(name);
  const html = has ? `<img src="${iconSrc(name)}" alt="">` : fallbackHtml;
  return L.divIcon({ className: cls + (has ? '' : ' fb'), html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
}
function userMarkerRows(label, pos, layerKey) {
  const layerLabel = t('layer.' + layerKey);
  const coords = 'y' in pos ? `${pos.x}, ${pos.y}, ${pos.z}` : `${pos.x}, ${pos.z}`;
  return `<tr><th>${esc(t('userMarkers.type'))}</th><td>${esc(label)}</td></tr>
    <tr><th>${esc(t('userMarkers.layer'))}</th><td>${esc(layerLabel)}</td></tr>
    <tr><th>${esc(t('userMarkers.coords'))}</th><td>${esc(coords)}</td></tr>`;
}
function renderUserMarkers() {
  userMarkerLayer.clearLayers();
  if (!state.userMarkers || !state.progress || !state.progress.user_markers) return;
  const { stamps = [], pins = [] } = state.progress.user_markers;
  for (const s of stamps) {
    if (s.layer !== state.layer) continue;
    const iconName = 'stamp_' + s.icon;
    const title = t('userMarkers.stampTitle', { name: stampName(s.icon) });
    const m = L.marker(toLatLng(s), {
      icon: userMarkerIcon(iconName, '<span>◈</span>', 22, 'umk umk-stamp'),
      zIndexOffset: 800,
    });
    const imgHtml = state.gameIcons && state.gameIcons.has(iconName) ? `<img src="${iconSrc(iconName)}" alt="">` : '<span>◈</span>';
    stackable(m, {
      icon: imgHtml, name: title, st: '', kind: t('userMarkers.stamp'),
      body: () => userMarkerRows(stampName(s.icon), s, s.layer),
    });
    userMarkerLayer.addLayer(m);
  }
  for (const p of pins) {
    const pLayer = layerOf(p.y);
    const other = pLayer !== state.layer;
    const iconName = 'pin_' + p.color;
    const title = t('userMarkers.pinTitle', { name: pinName(p.color) });
    const col = PIN_HEX[p.color] || '#e8e2d0';
    const fb = `<span style="background:${col}"></span>`;
    const m = L.marker(toLatLng(p), {
      icon: userMarkerIcon(iconName, fb, 24, 'umk umk-pin' + (other ? ' other-layer' : '')),
      zIndexOffset: other ? 790 : 850,
    });
    const imgHtml = state.gameIcons && state.gameIcons.has(iconName) ? `<img src="${iconSrc(iconName)}" alt="">` : `<span class="umk-dot" style="background:${col}"></span>`;
    stackable(m, {
      icon: imgHtml, name: title, st: '', kind: t('userMarkers.pin'),
      body: () => userMarkerRows(pinName(p.color), p, pLayer),
    });
    userMarkerLayer.addLayer(m);
  }
}

// Link's position: live from the running game when TotK Recomp's control port answers
// (/api/live, see pollLive), else where the game last saved (PlayerStatus.SavePos). Shown on the layer he's on.
// Inside a shrine the game gives the shrine's own coordinates, which mean nothing on this map: when the socket
// says which shrine (live.shrine, its internal name), Link is shown at that shrine's entrance, without a facing.
const playerLayer = L.layerGroup().addTo(map);
let playerMarker = null, playerMarkerKey = '';
const SHRINE_CAT = CATS.find(c => c.key === 'shrine');
const shrineOf = name => (state.data && state.data.shrines || []).find(o => o.internal_name === name) || null;
function playerPos() {
  const live = state.live;
  if (live && live.shrine) {   // a shrine this map doesn't know: nowhere to show him
    const o = shrineOf(live.shrine);
    return o ? { ...o.position, shrine: o } : null;
  }
  return live || (state.progress && state.progress.player) || null;
}
function playerRows() {
  const p = playerPos();
  if (!p) return '';
  if (p.shrine) return `<div class="row">${esc(t('player.inShrineLive', { name: objName(SHRINE_CAT, p.shrine) }))} · ${esc(layerName(layerOf(p.y)))}</div>`;
  const when = !state.live && state.progress && state.progress.mtime ? new Date(state.progress.mtime * 1000).toLocaleString(LOCALE) : '';
  return `<div class="row">${esc(t(state.live ? 'player.whereLive' : 'player.where'))} · ${esc(layerName(layerOf(p.y)))}</div>
    ${when ? `<div class="row">${esc(t('player.saved', { when }))}</div>` : ''}<div class="row">x ${Math.round(p.x)} · y ${Math.round(p.y)} · z ${Math.round(p.z)}</div>`;
}
const playerPopup = () => `<div class="pop"><h3>${esc(t('link'))}</h3>${playerRows()}</div>`;
function renderPlayer() {
  if (miniTrack()) return;   // the mini map went to Link's layer, which drew him already
  const p = playerPos();
  $('#find-link').hidden = !p;
  const key = p && layerOf(p.y) === state.layer ? (state.live ? 'live' : 'saved') : '';
  if (key && key === playerMarkerKey && playerMarker) {   // same marker: just move it (live updates, 4 a second)
    playerMarker.setLatLng(toLatLng(p));
    movePopup(playerMarker, playerPopup());
    turnPlayer(p);
    return;
  }
  playerLayer.clearLayers();
  playerMarker = null;
  playerMarkerKey = key;
  if (!key) return;
  const s = 30;
  playerMarker = L.marker(toLatLng(p), {
    icon: L.divIcon({ className: 'mk player' + (state.live ? ' live' : ''), html: `<img src="${iconSrc('player')}" alt="">`,
      iconSize: [s, s], iconAnchor: [s / 2, s / 2], popupAnchor: [0, -s / 2] }),
    zIndexOffset: 10000, keyboard: false,
  });
  stackable(playerMarker, { icon: `<img src="${iconSrc('player')}" alt="">`, name: t('link'), st: '', body: playerRows, pop: playerPopup });
  playerLayer.addLayer(playerMarker);
  playerTurn = null;
  turnPlayer(p);
}
// The arrow points up (north) in the icon; the game says which way Link faces (heading, degrees clockwise
// from north). The angle is kept unwrapped so the short glide between updates never spins the long way round
// (359 -> 1 turns by 2 degrees). A save has no facing: the arrow then points north.
let playerTurn = null;
function turnPlayer(p) {
  const img = playerMarker && playerMarker.getElement() && playerMarker.getElement().querySelector('img');
  if (!img) return;
  if (typeof p.heading !== 'number') { img.style.transform = ''; playerTurn = null; return; }
  if (playerTurn === null) playerTurn = p.heading;
  else playerTurn += ((p.heading - playerTurn) % 360 + 540) % 360 - 180;
  img.style.transform = `rotate(${playerTurn}deg)`;
}

// Live position. TotK Recomp started with its control port on (TOTK_CONTROL=<port>, or control = <port> in totk.ini)
// answers `pos` on 127.0.0.1; the server asks it and answers /api/live. Fast polls while it answers, slow ones while
// it doesn't (game closed, port off), and none while switched off here.
const LIVE_MS = 250, LIVE_IDLE_MS = 2000;
state.liveOn = store.get('live', true);
state.live = null;
state.liveReason = 'missing';
state.livePort = 7777;
let liveTimer = null;
function setLive(p, reason) {
  const was = state.live;
  state.live = p;
  state.liveReason = p ? 'live' : reason || 'missing';
  if (!!was !== !!p || (was && p && (was.x !== p.x || was.y !== p.y || was.z !== p.z || was.heading !== p.heading
    || was.shrine !== p.shrine))) renderPlayer();
  renderLiveStatus();
}
async function pollLive() {
  clearTimeout(liveTimer);
  if (!state.liveOn) { setLive(null, 'off'); return; }
  try {
    const r = await getJSON('/api/live');
    if (r.port) state.livePort = r.port;
    setLive(r.live ? { x: r.x, y: r.y, z: r.z, heading: r.heading, shrine: r.shrine } : null, r.reason);
  } catch { setLive(null, 'missing'); }
  if (state.liveOn) liveTimer = setTimeout(pollLive, state.live ? LIVE_MS : LIVE_IDLE_MS);
}
let liveErrorUntil = 0;   // a refused port's message stays this long: the next update is only 250 ms away
function renderLiveStatus() {
  const el = $('#live-msg');
  if (el && Date.now() >= liveErrorUntil) el.textContent = t('live.status.' + state.liveReason, { port: state.livePort });
  const box = $('#live-port');
  if (box && document.activeElement !== box) box.value = state.livePort;
  renderLiveChip();
  renderLiveGuide();
}

// The chip beside the Link button says whether he is followed live, and opens the guide: how to turn the connection
// on in the game. The guide also comes up by itself until it was closed or the connection worked once (kept as
// liveGuide). A phone can't press F1 on the PC: it gets no guide, and the chip only while live.
const GUIDE_DONE_MS = 4000;   // how long the guide stays to say that it worked
let guideTimer = null;
function renderLiveChip() {
  const chip = $('#live-chip'), on = !!state.live;
  chip.hidden = !state.liveOn || (REMOTE && !on);
  chip.classList.toggle('on', on);
  chip.classList.toggle('near', state.liveReason === 'not_in_world');
  chip.lastElementChild.textContent = t(on ? 'live.chip.on' : 'live.chip.off');
}
function renderLiveGuide() {
  const el = $('#live-guide');
  if (el.hidden) return;
  if (!state.liveOn) { showLiveGuide(false); return; }
  const msg = $('#live-guide-msg'), on = !!state.live;
  const text = state.liveReason === 'missing' ? t('live.guide.waiting') : t('live.status.' + state.liveReason, { port: state.livePort });
  msg.classList.toggle('on', on);
  msg.classList.toggle('near', state.liveReason === 'not_in_world');
  if (msg.lastElementChild.textContent !== text) msg.lastElementChild.textContent = text;   // read out only when it changes
  if (on && !store.get('liveGuide', false)) {   // it worked: say so for a moment, then out of the way
    store.set('liveGuide', true);
    guideTimer = setTimeout(() => showLiveGuide(false), GUIDE_DONE_MS);
  }
}
function showLiveGuide(on) {
  clearTimeout(guideTimer);
  $('#live-guide').hidden = !on;
  $('#live-chip').setAttribute('aria-expanded', on);
  if (on) renderLiveGuide();
}
function closeLiveGuide() { store.set('liveGuide', true); showLiveGuide(false); }
// Once the game had time to answer: someone who already has the connection on needs no guide.
function offerLiveGuide() {
  if (REMOTE || !state.liveOn || isMini() || store.get('liveGuide', false)) return;
  if (state.live || state.liveReason === 'not_in_world') store.set('liveGuide', true);
  else showLiveGuide(true);
}

// A display setting at the top of the legend: icon, name, a line saying what it does, and a switch
function viewSwitch(id, icon, note) {
  return `<label class="view-opt" title="${esc(t(`${id}.hint`))}">${icon}<span><b>${esc(t(`${id}.name`))}</b>
    <small id="${id}-note" role="status">${esc(note)}</small></span>
    <input type="checkbox" role="switch" id="${id}" ${state[id] ? 'checked' : ''}></label>`;
}
const REVEAL_ICON = `<svg class="view-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6l6-2.5v14.5L3 20.5zM9 3.5l6 2.5v14.5L9 18z" fill="currentColor" fill-opacity=".25"/>
  <path d="M3 6l6-2.5L15 6l6-2.5v14.5L15 20.5 9 18l-6 2.5zM9 3.5V18M15 6v14.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
function renderLegend() {
  const done = state.progress ? state.progress.done : {};
  const el = $('#legend');
  el.innerHTML = `<h2>${esc(t('view.title'))}</h2><div class="view-opts">${viewSwitch('reveal', REVEAL_ICON, revealText())}
    ${viewSwitch('mystery', '<span class="unk-ico">?</span>', t('mystery.what'))}
    ${viewSwitch('userMarkers', '<span class="umk-ico">◈</span>', t('userMarkers.what'))}</div>`;
  el.querySelector('#userMarkers').onchange = e => { state.userMarkers = e.target.checked; store.set('userMarkers', state.userMarkers); renderUserMarkers(); };
  el.querySelector('#mystery').onchange = e => { state.mystery = e.target.checked; store.set('mystery', state.mystery); renderLegend(); render(); };
  if (state.mystery) {
    const found = (state.progress && state.progress.found) || {};
    let left = 0;
    for (const cat of CATS) {
      const d = done[cat.key] || [], f = found[cat.key] || [];
      (state.data[cat.data] || []).forEach((o, i) => { if (!d[i] && !f[i]) left++; });
    }
    const b = document.createElement('button');
    b.className = 'cat' + (state.off.has(UNK) ? ' off' : '');
    b.title = state.off.has(UNK) ? t('legend.show') : t('legend.hide');
    b.innerHTML = `<span class="unk-ico">?</span><span>${esc(t('mystery.label'))}</span><span class="n">${left}</span>`;
    b.onclick = () => { state.off.has(UNK) ? state.off.delete(UNK) : state.off.add(UNK); store.set('off', [...state.off]); renderLegend(); render(); };
    el.appendChild(b);
    el.insertAdjacentHTML('beforeend', `<p class="mystery-note">${esc(t('mystery.note'))}</p>`);
  }
  renderRevealNote();
  el.querySelector('#reveal').onchange = e => { state.reveal = e.target.checked; store.set('reveal', state.reveal); syncReveal(); };
  let group = null;
  for (const cat of CATS) {
    if (cat.group !== group) {
      group = cat.group;
      el.insertAdjacentHTML('beforeend', `<h2>${esc(group)}</h2>`);
      if (cat.key === 'cave') el.appendChild(namesButton());   // first row of "Places"
    }
    const total = (state.data[cat.data] || []).length;
    const n = (done[cat.key] || []).filter(Boolean).length;
    const b = document.createElement('button');
    b.className = 'cat' + (state.off.has(cat.key) ? ' off' : '') + (total && n === total ? ' complete' : '');
    b.title = state.off.has(cat.key) ? t('legend.show') : t('legend.hide');
    b.innerHTML = cat.track === false
      ? `<img src="${iconSrc(cat.icon)}" alt=""><span>${esc(cat.label)}</span><span class="n">${total}</span>`
      : `<img src="${iconSrc(cat.icon)}" alt=""><span>${esc(cat.label)}</span><span class="n">${n} / ${total}</span>
      <span class="bar"><i style="width:${total ? (100 * n / total).toFixed(1) : 0}%"></i></span>`;
    b.onclick = () => { state.off.has(cat.key) ? state.off.delete(cat.key) : state.off.add(cat.key); store.set('off', [...state.off]); renderLegend(); render(); };
    el.appendChild(b);
  }
}

function namesButton() {
  const off = state.off.has(NAMES);
  const b = document.createElement('button');
  b.className = 'cat' + (off ? ' off' : '');
  b.title = off ? t('legend.show') : t('legend.hide');
  b.innerHTML = `<span class="names-ico">Aa</span><span>${esc(t('legend.names'))}</span>`;
  b.onclick = () => { off ? state.off.delete(NAMES) : state.off.add(NAMES); store.set('off', [...state.off]); renderLegend(); renderLabels(); };
  return b;
}

function renderSummary() {
  const d = state.progress ? state.progress.done : {};
  const cnt = k => (d[k] || []).filter(Boolean).length;
  const all = k => ((state.data && state.data[k]) || []).length;
  const items = [
    [t('sum.korokSeeds'), cnt('hidden_korok') + cnt('carry_korok'), 900],
    [t('cat.shrine'), cnt('shrine'), 152],
    [t('cat.lightroot'), cnt('lightroot'), 120],
    [t('cat.skyview_tower'), cnt('skyview_tower'), all('skyview_towers') || 15],
    [t('cat.dragon_tear'), cnt('dragon_tear'), all('dragon_tears') || 12],
    [t('sum.playtime'), state.progress ? fmtTime(state.progress.playtime) : '–', null],
  ];
  $('#summary').innerHTML = items.map(([l, n, t]) =>
    `<div class="big"><b>${t == null ? esc(n) : `${n}<small style="color:var(--muted);font-size:12px"> / ${t}</small>`}</b><span>${esc(l)}</span></div>`).join('');
}

// ---------- quests ----------
const ptLatLng = p => toLatLng({ x: p[0], z: p[2] });
const rawStatus = q => (state.progress && state.progress.quests && state.progress.quests[q.id]) || ['locked', 'NotReady'];
// "queued": unlocked, but its giver hands out the previous quest of the series first
function qStatus(q) {
  const s = rawStatus(q);
  if (s[0] === 'available' && q.after) {
    const prev = state.quests.find(x => x.id === q.after);
    if (prev && rawStatus(prev)[0] !== 'done') return ['queued', s[1], false];
  }
  return s;
}
const qStep = (q, name) => q.steps.find(s => s.name === name);
const humanize = s => s.replace(/_/g, ' ').replace(/([a-z])([A-Z0-9])/g, '$1 $2');

const questName = id => (state.quests.find(q => q.id === id) || {}).name || humanize(id);
const startPoints = q => (q.start && q.start.points) || [];
// "To start: talk to <giver> in <region>." (either part may be missing)
const startText = q => (q.giver && q.region ? t('quest.startBoth', { who: q.giver, region: q.region })
  : q.giver ? t('quest.startWho', { who: q.giver }) : q.region ? t('quest.startWhere', { region: q.region }) : '');

function questText(q) {
  const [st, step] = qStatus(q);
  const sp = startPoints(q), approx = q.start && !q.start.exact;
  if (st === 'locked') {
    const needs = ((q.requires && q.requires.quests) || []).filter(id => id !== q.id)
      .filter(id => { const s = state.quests.find(x => x.id === id); return !s || qStatus(s)[0] !== 'done'; });
    return {
      label: t('qs.locked'),
      need: needs.length ? t('quest.needs', { list: needs.map(questName).join(t('list.sep')) }) : t('quest.later'),
      points: sp, goto: sp.length ? (approx ? t('goto.area') : t('goto.giver')) : '', kind: 'start',
    };
  }
  if (st === 'queued') {
    return {
      label: t('qs.queued'),
      need: t('quest.queuedBy', { who: q.giver || t('quest.theGiver'), quest: questName(q.after) }),
      points: sp, goto: sp.length ? (approx ? t('goto.area') : t('goto.giver')) : '', kind: 'start',
    };
  }
  if (st === 'available') {
    return {
      label: q.category === 'main' ? t('quest.mainNotStarted') : t('qs.available'),
      need: startText(q),
      hint: q.category === 'main' ? '' : t('quest.appearHint'),
      points: sp, goto: sp.length ? (approx ? t('goto.startArea') : t('goto.giver')) : '', kind: 'start',
    };
  }
  const s = qStep(q, step);
  if (st === 'done') return { label: t('quest.completed'), text: s ? s.text : '' };
  const pts = s ? s.points : [];
  return { label: t('quest.current', { step: humanize(step) }), text: (s && s.text) || '', points: pts, goto: pts.length ? t('goto.step') : '', kind: 'target' };
}

function renderQuests() {
  const el = $('#quests');
  if (!state.quests) { el.innerHTML = `<div class="empty">${t('quests.noData')}</div>`; return; }
  const q = state.search.trim().toLowerCase();
  const counts = { active: 0, available: 0, queued: 0, done: 0, locked: 0 };
  for (const x of state.quests) counts[qStatus(x)[0]]++;
  $('#qsummary').innerHTML = [[t('qs.active'), counts.active], [t('qs.done'), `${counts.done}<small style="color:var(--muted);font-size:12px"> / ${state.quests.length}</small>`],
    [t('qsum.ready'), counts.available], [t('qsum.waiting'), `${counts.queued + counts.locked}`]]
    .map(([l, n]) => `<div class="big"><b>${n}</b><span>${esc(l)}</span></div>`).join('');
  const open = store.get('qopen', { main: true, side_adventure: true, side_quest: true, shrine: true });
  let html = '', shown = 0;
  for (const [cat, label] of QCATS) {
    const all = state.quests.filter(x => x.category === cat);
    const list = all.filter(x => {
      const st = qStatus(x)[0];
      if (state.qmode === 'active' && st !== 'active') return false;
      if (state.qmode === 'available' && !['available', 'queued', 'locked'].includes(st)) return false;
      if (state.qmode === 'done' && st !== 'done') return false;
      return !q || `${x.name} ${x.giver} ${x.region}`.toLowerCase().includes(q);
    });
    if (!list.length) continue;
    shown += list.length;
    const done = all.filter(x => qStatus(x)[0] === 'done').length;
    html += `<details class="qgroup" data-cat="${cat}" ${open[cat] !== false ? 'open' : ''}><summary>${esc(label)}<span class="n">${esc(t('quests.groupDone', { done, all: all.length }))}</span></summary>`;
    for (const x of list) {
      const [st] = qStatus(x);
      const t = questText(x);
      html += `<div class="quest ${state.openQuest === x.id ? 'open' : ''}" data-id="${esc(x.id)}">
        <div class="t"><b>${esc(x.name)}</b><span class="chip ${st}">${QSTATUS[st]}</span></div>
        <div class="meta">${esc([x.giver, x.region].filter(Boolean).join(' · '))}</div>
        <div class="body"><div class="step">${esc(t.label)}</div>
        ${t.need ? `<div class="need">${esc(t.need)}</div>` : ''}${t.text ? `<div class="txt">${esc(t.text)}</div>` : ''}
        ${t.hint ? `<div class="hint">${esc(t.hint)}</div>` : ''}
        ${t.goto ? `<button class="goto" data-id="${esc(x.id)}">${esc(t.goto)}</button>` : ''}</div></div>`;
    }
    html += '</details>';
  }
  el.innerHTML = shown ? html : `<div class="empty">${esc(q ? t('quests.noneSearch') : t('quests.none'))}</div>`;
}

function renderQuestTargets(focusId) {
  questLayer.clearLayers();
  if (!state.quests || !state.progress) return;
  for (const x of state.quests) {
    const [st, step] = qStatus(x);
    const focus = x.id === focusId;
    if (st === 'active' && (state.qtargets || focus)) {
      const s = qStep(x, step);
      for (const p of (s ? s.points : [])) {
        if (layerOf(p[1]) !== state.layer) continue;
        const m = L.marker(ptLatLng(p), { icon: L.divIcon({ className: 'qmk' + (focus ? ' focus' : ''), iconSize: [26, 26] }), zIndexOffset: 1000 });
        stackable(m, { icon: '<b class="q"></b>', name: x.name, kind: t('tab.quests'), st: '', body: () => `<div class="row">${esc(t('quest.current', { step: humanize(step) }))}</div>
          <div class="row">${esc([x.giver, x.region].filter(Boolean).join(' · '))}</div>` });
        questLayer.addLayer(m);
      }
    } else if ((st === 'available' && state.qstarts) || (['available', 'queued', 'locked'].includes(st) && focus)) {
      const approx = x.start && !x.start.exact;
      for (const p of startPoints(x).slice(0, approx ? 1 : 4)) {
        if (layerOf(p[1]) !== state.layer) continue;
        const m = L.marker(ptLatLng(p), { icon: L.divIcon({ className: 'smk' + (approx ? ' approx' : '') + (focus ? ' focus' : ''), html: '!', iconSize: [22, 22] }), zIndexOffset: 900 });
        stackable(m, { icon: `<b class="s${approx ? ' approx' : ''}">!</b>`, name: x.name, kind: t('tab.quests'), st: '', body: () => `
          <div class="row">${QSTATUS[st]}${x.giver ? ` · ${esc(x.giver)}` : ''}${x.region ? ` · ${esc(x.region)}` : ''}</div>
          <div class="row">${esc(approx ? t('quest.approx') : t('quest.giverSpot'))}</div>` });
        questLayer.addLayer(m);
      }
    }
  }
}

function showQuestOnMap(id) {
  const x = state.quests.find(q => q.id === id);
  const t = x && questText(x);
  if (!t || !t.points || !t.points.length) return;
  const p = t.points[0];
  if (layerOf(p[1]) !== state.layer) setLayer(layerOf(p[1]));
  renderQuestTargets(id);
  map.flyTo(ptLatLng(p), Math.max(map.getZoom(), 1.5), { duration: 0.6 });
  if (window.innerWidth <= 760) document.body.classList.remove('panel-open');
}

$('#quests').addEventListener('click', e => {
  const go = e.target.closest('.goto');
  if (go) { e.stopPropagation(); showQuestOnMap(go.dataset.id); return; }
  const card = e.target.closest('.quest');
  if (card) { state.openQuest = state.openQuest === card.dataset.id ? null : card.dataset.id; renderQuests(); }
});
$('#quests').addEventListener('toggle', e => {
  const d = e.target.closest('.qgroup');
  if (!d) return;
  const open = store.get('qopen', {}); open[d.dataset.cat] = d.open; store.set('qopen', open);
}, true);

// ---------- outfits ----------
// Definitions from /data/outfits.json (build_outfits.py): sets of pieces, each with its upgrade levels (one actor
// and IsGet flag per level, the materials and rupees each takes) and where to get it. The save gives, per piece,
// [best level ever had, level carried now] (-1: none) and the material counts in the inventory.
const outfitLayer = L.layerGroup().addTo(map);
const pieces = () => (state.outfits || []).flatMap(s => s.pieces);
const oState = p => (state.progress && state.progress.outfits && state.progress.outfits[p.id]) || [-1, -1];
const maxLevel = p => p.levels.length - 1;
const fairiesRestored = () => ((state.progress && state.progress.done.great_fairy) || []).filter(Boolean).length;
function oStatus(p) {
  const [ever, now] = oState(p);
  if (ever < 0) return 'missing';
  if (ever >= maxLevel(p) && maxLevel(p) > 0) return 'max';
  return now < 0 ? 'stored' : 'have';
}
const OSTATUS = Object.fromEntries(['missing', 'have', 'stored', 'max'].map(k => [k, t('ost.' + k)]));
const stars = (n, max) => max > 0 ? `<span class="stars">${'★'.repeat(Math.max(n, 0))}<i>${'★'.repeat(max - Math.max(n, 0))}</i></span>` : '';
// the piece's inventory picture from the game files (build_outfits.write_icons); ?v= changes after a rebuild
const outfitImg = (p, cls) => p.icon ? `<img class="${cls}" src="/assets/outfiticons/${encodeURIComponent(p.id)}.webp?v=${state.outfitStamp || 0}" alt="" loading="lazy">` : `<span class="${cls} noimg"></span>`;
const sourceWhere = s => s.type === 'shop'
  ? (s.place ? t('outfit.shop', { who: s.who, place: s.place }) : t('outfit.shopNoPlace', { who: s.who }))
  : t('outfit.chest', { place: s.place });

function sourceHtml(p, s, i) {
  const go = s.points && s.points.length ? `<button class="goto" data-id="${esc(p.id)}" data-src="${i}">${esc(t('goto.outfit'))}</button>` : '';
  const sub = [];
  if (s.type === 'shop') {
    if (s.points && s.points.length > 1 && !s.place) sub.push(tn('outfit.spots', s.points.length));
    if (s.price) sub.push(t(s.currency === 'poe' ? 'outfit.poes' : 'outfit.price', { n: s.price.toLocaleString(LOCALE) }));
    if (s.rebuy) sub.push(t('outfit.rebuy'));
    if (s.later) sub.push(t('outfit.later'));
  }
  return `<div class="src"><span>${esc(sourceWhere(s))}${sub.length ? `<br><span class="sub">${esc(sub.join(' · '))}</span>` : ''}</span>${go}</div>`;
}

function upgradesHtml(p) {
  if (maxLevel(p) < 1) return '';
  const [ever] = oState(p);
  const have = (state.progress && state.progress.materials) || {};
  const fairies = fairiesRestored();
  let html = `<div class="sec">${esc(t('outfit.upgrades'))}</div>`;
  p.levels.forEach((lv, i) => {
    if (!i) return;
    const done = ever >= i;
    const mats = lv.mats.map(([id, name, n]) => {
      const c = have[id] || 0;
      return done ? `${esc(name)} ×${n}` : `<span class="${c >= n ? 'ok' : 'short'}">${esc(name)} ${c}/${n}</span>`;
    });
    if (lv.rupees) mats.push(esc(t('outfit.price', { n: lv.rupees.toLocaleString(LOCALE) })));
    const fairy = done ? '' : `<span class="fairy">${esc(tn('outfit.fairiesNeeded', i, { have: fairies }))}</span>`;
    html += `<div class="lv ${done ? 'done' : ''}"><b>${esc(t('outfit.level', { n: i }))}</b>${done ? `${esc(t('outfit.levelDone'))} · ` : ''}${mats.join(', ')}${fairy}</div>`;
  });
  return html;
}

function renderOutfits() {
  const el = $('#outfits');
  if (!state.outfits) { el.innerHTML = `<div class="empty">${t('outfits.noData')}</div>`; $('#osummary').innerHTML = ''; return; }
  const all = pieces();
  const q = state.tab === 'outfits' ? state.search.trim().toLowerCase() : '';
  const haveN = all.filter(p => oState(p)[0] >= 0).length;
  const upg = all.filter(p => maxLevel(p) > 0);
  const setsDone = state.outfits.filter(s => s.pieces.every(p => oState(p)[0] >= 0)).length;
  const small = n => `<small style="color:var(--muted);font-size:12px"> / ${n}</small>`;
  $('#osummary').innerHTML = [[t('osum.have'), `${haveN}${small(all.length)}`], [t('osum.sets'), `${setsDone}${small(state.outfits.length)}`],
    [t('osum.max'), `${upg.filter(p => oStatus(p) === 'max').length}${small(upg.length)}`], [t('osum.fairies'), `${fairiesRestored()}${small(4)}`]]
    .map(([l, n]) => `<div class="big"><b>${n}</b><span>${esc(l)}</span></div>`).join('');
  const open = store.get('oopen', {});
  let html = '', shown = 0;
  for (const set of state.outfits) {
    const list = set.pieces.filter(p => {
      const st = oStatus(p);
      if (state.omode === 'missing' && st !== 'missing') return false;
      if (state.omode === 'have' && st === 'missing') return false;
      if (state.omode === 'upgrade' && !((st === 'have' || st === 'stored') && maxLevel(p) > 0)) return false;
      if (!q) return true;
      const hay = [p.name, set.name, p.effect, ...p.sources.map(s => `${s.who || ''} ${s.place || ''}`)].join(' ');
      return hay.toLowerCase().includes(q);
    });
    if (!list.length) continue;
    shown += list.length;
    const got = set.pieces.filter(p => oState(p)[0] >= 0).length;
    html += `<details class="qgroup" data-set="${esc(set.name)}" ${open[set.name] !== false ? 'open' : ''}><summary>${esc(set.name)}<span class="n">${esc(t('outfits.groupHave', { have: got, all: set.pieces.length }))}</span></summary>`;
    for (const p of list) {
      const st = oStatus(p), [ever, now] = oState(p);
      const meta = [t('oslot.' + p.slot), p.effect].filter(Boolean).join(' · ');
      const carried = now > 0 ? t('outfit.carried', { n: now }) : st === 'stored' && maxLevel(p) > 0 ? t('outfit.everHad', { n: ever }) : '';
      html += `<div class="quest outfit ${st} ${state.openOutfit === p.id ? 'open' : ''}" data-id="${esc(p.id)}">
        <div class="orow">${outfitImg(p, 'oimg')}<div class="ocol">
        <div class="t"><b>${esc(p.name)}</b>${stars(Math.max(ever, 0), maxLevel(p))}<span class="chip ${st}">${esc(OSTATUS[st])}</span></div>
        <div class="meta">${esc(meta)}</div></div></div>
        <div class="body">${p.icon ? outfitImg(p, 'obig') : ''}${carried ? `<div class="need">${esc(carried)}</div>` : ''}
          <div class="sec">${esc(t('outfit.howTo'))}</div>
          ${p.sources.length ? p.sources.map((s, i) => sourceHtml(p, s, i)).join('') : `<div class="src">${esc(t('outfit.unknown'))}</div>`}
          ${upgradesHtml(p)}</div></div>`;
    }
    html += '</details>';
  }
  el.innerHTML = shown ? html : `<div class="empty">${esc(q ? t('outfits.noneSearch') : t('outfits.none'))}</div>`;
}

// The source picked with "Show on map": its markers on the layer shown (sky, surface or depths)
let outfitShown = null;
function renderOutfitMarkers() {
  outfitLayer.clearLayers();
  const p = outfitShown && pieces().find(x => x.id === outfitShown.id);
  const s = p && p.sources[outfitShown.i];
  if (!s) return;
  for (const pt of s.points || []) {
    if (layerOf(pt[1]) !== state.layer) continue;
    const m = L.marker(ptLatLng(pt), { icon: L.divIcon({ className: 'omk', html: '★', iconSize: [22, 22] }), zIndexOffset: 1100 });
    stackable(m, { icon: '<b class="o">★</b>', name: p.name, kind: t('tab.outfits'), st: '', body: () => `<div class="row">${esc(sourceWhere(s))}</div>`,
      pop: () => `<div class="pop opop">${outfitImg(p, 'pimg')}<div><h3>${esc(p.name)}</h3><div class="row">${esc(sourceWhere(s))}</div></div></div>` });
    outfitLayer.addLayer(m);
  }
}

function showOutfitSource(id, i) {
  const p = pieces().find(x => x.id === id);
  const s = p && p.sources[i];
  if (!s || !s.points || !s.points.length) return;
  outfitShown = { id, i };
  // the layer with most of the spots (the Bargainer statues: one at Lookout Landing, six in the Depths), and only
  // the spots on it; the others show when you switch layers
  const count = {};
  for (const pt of s.points) count[layerOf(pt[1])] = (count[layerOf(pt[1])] || 0) + 1;
  const layer = Object.keys(count).sort((a, b) => count[b] - count[a] || (b === state.layer) - (a === state.layer))[0];
  const pts = s.points.filter(pt => layerOf(pt[1]) === layer);
  if (layer !== state.layer) setLayer(layer); else renderOutfitMarkers();
  if (pts.length === 1) map.flyTo(ptLatLng(pts[0]), Math.max(map.getZoom(), 1.5), { duration: 0.6 });
  else map.flyToBounds(L.latLngBounds(pts.map(ptLatLng)).pad(0.3), { duration: 0.6, maxZoom: 1.5 });
  if (window.innerWidth <= 760) document.body.classList.remove('panel-open');
}

$('#outfits').addEventListener('click', e => {
  const go = e.target.closest('.goto');
  if (go) { e.stopPropagation(); showOutfitSource(go.dataset.id, Number(go.dataset.src)); return; }
  const card = e.target.closest('.outfit');
  if (card) { state.openOutfit = state.openOutfit === card.dataset.id ? null : card.dataset.id; renderOutfits(); }
});
$('#outfits').addEventListener('toggle', e => {
  const d = e.target.closest('.qgroup');
  if (!d) return;
  const open = store.get('oopen', {}); open[d.dataset.set] = d.open; store.set('oopen', open);
}, true);

function setTab(tab) {
  state.tab = tab; store.set('tab', tab);
  document.body.classList.toggle('tab-quests', tab === 'quests');
  document.body.classList.toggle('tab-outfits', tab === 'outfits');
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#search').placeholder = t(tab === 'quests' ? 'search.quests' : tab === 'outfits' ? 'search.outfits' : 'search.map');
  $('#search').value = '';
  state.search = '';
  render();
  renderQuests();
  renderOutfits();
}

function setStatus(text, cls) { const s = $('#status'); s.textContent = text; s.className = 'status' + (cls ? ' ' + cls : ''); }

// ---------- data ----------
async function getJSON(url) {
  const r = await fetch(url, { cache: 'no-store' });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || r.statusText);
  return j;
}

async function loadSlots() {
  const s = await getJSON('/api/slots');
  const sel = $('#slot');
  const cur = state.slot;
  sel.innerHTML = `<option value="latest">${esc(t('slot.latest', { n: s.latest ?? '–' }))}</option>` +
    s.slots.map(x => `<option value="${x.slot}" ${x.error ? 'disabled' : ''}>${esc(t('slot.item', { n: x.slot,
      info: x.error ? t('slot.unreadable') : fmtTime(x.playtime), date: new Date(x.mtime * 1000).toLocaleString(LOCALE) }))}</option>`).join('');
  sel.value = [...sel.options].some(o => o.value === String(cur)) ? String(cur) : 'latest';
  state.slot = sel.value;
  return s;
}

async function loadProgress() {
  const p = await getJSON('/api/progress?slot=' + encodeURIComponent(state.slot));
  state.progress = p;
  state.lastMtime = p.mtime;
  renderSummary(); renderLegend(); render(); renderQuests(); renderQuestTargets(); renderOutfits();
  setStatus(t('status.live', { n: p.slot, time: new Date(p.mtime * 1000).toLocaleTimeString(LOCALE) }), 'live');
  if (state.reveal) syncReveal();
}

async function poll() {
  let again = true;
  try {
    const s = await loadSlots();
    const slotNo = state.slot === 'latest' ? s.latest : Number(state.slot);
    const info = s.slots.find(x => x.slot === slotNo);
    if (info && (info.mtime !== state.lastMtime || !state.progress || state.progress.slot !== slotNo)) await loadProgress();
    // background update of the map data (e.g. first start after an app update)
    if (s.job && s.job.upgrade) {
      if (s.job.running) setStatus(`${tMsg(s.job.message)} ${Math.round(s.job.progress * 100)}%`);
      else if (state.upgrading && s.job.done) { location.reload(); return; }
      state.upgrading = s.job.running;
    }
  } catch (e) {
    if (e instanceof TypeError) setStatus(t('status.notRunning'), 'err');
    else if (/setup required/.test(e.message)) { again = false; setStatus(t('status.setup')); openSetup(true); }
    else setStatus(t('status.cannotRead', { error: tMsg(e.message) }), 'err');
  } finally {
    if (again) setTimeout(poll, POLL_MS);
  }
}

// ---------- UI wiring ----------
function setLayer(l) {
  state.layer = l; store.set('layer', l);
  for (const k in overlays) map.hasLayer(overlays[k]) && map.removeLayer(overlays[k]);
  overlays[l].addTo(map);
  if (overlays[l].syncDetail) overlays[l].syncDetail();
  if (overlays[l].bringToBack) overlays[l].bringToBack();
  document.querySelectorAll('#layers button[data-layer]').forEach(b => b.classList.toggle('on', b.dataset.layer === l));
  render();
  renderQuestTargets();
  renderOutfitMarkers();
}

document.querySelectorAll('#layers button[data-layer]').forEach(b => b.onclick = () => setLayer(b.dataset.layer));
$('#find-link').onclick = () => {
  const p = playerPos();
  if (!p) return;
  if (layerOf(p.y) !== state.layer) setLayer(layerOf(p.y));
  map.flyTo(toLatLng(p), Math.max(map.getZoom(), 1.5), { duration: 0.8 });
  setTimeout(() => playerMarker && playerMarker.fire('click'), 900);   // the popup (or stack list) a click would open
};
document.querySelectorAll('#mode button').forEach(b => {
  b.classList.toggle('on', b.dataset.mode === state.mode);
  b.onclick = () => {
    state.mode = b.dataset.mode; store.set('mode', state.mode);
    document.querySelectorAll('#mode button').forEach(x => x.classList.toggle('on', x === b));
    render();
  };
});
$('#slot').onchange = e => { state.slot = e.target.value; store.set('slot', state.slot); loadProgress().catch(err => setStatus(tMsg(err.message), 'err')); };
let searchTimer;
$('#search').oninput = e => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { state.search = e.target.value; render(); renderQuests(); renderOutfits(); }, 150); };
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));
document.querySelectorAll('#qmode button').forEach(b => {
  b.classList.toggle('on', b.dataset.q === state.qmode);
  b.onclick = () => {
    state.qmode = b.dataset.q; store.set('qmode', state.qmode);
    document.querySelectorAll('#qmode button').forEach(x => x.classList.toggle('on', x === b));
    renderQuests();
  };
});
document.querySelectorAll('#omode button').forEach(b => {
  b.classList.toggle('on', b.dataset.o === state.omode);
  b.onclick = () => {
    state.omode = b.dataset.o; store.set('omode', state.omode);
    document.querySelectorAll('#omode button').forEach(x => x.classList.toggle('on', x === b));
    renderOutfits();
  };
});
$('#qtargets').checked = state.qtargets;
$('#qtargets').onchange = e => { state.qtargets = e.target.checked; store.set('qtargets', state.qtargets); renderQuestTargets(); };
$('#qstarts').checked = state.qstarts;
$('#qstarts').onchange = e => { state.qstarts = e.target.checked; store.set('qstarts', state.qstarts); renderQuestTargets(); };
$('#all-on').onclick = () => { state.off.clear(); store.set('off', []); renderLegend(); render(); };
$('#all-off').onclick = () => { LEGEND.forEach(c => state.off.add(c.key)); state.off.add(UNK); store.set('off', [...state.off]); renderLegend(); render(); };
$('#panel-toggle').onclick = () => document.body.classList.toggle('panel-open');
// On small screens the open panel covers the ☰ button: close with ×, by tapping the map beside it, or Esc.
const closePanel = () => document.body.classList.remove('panel-open');
$('#panel-close').onclick = closePanel;
$('#panel-scrim').onclick = closePanel;
addEventListener('keydown', e => { if (e.key === 'Escape') closePanel(); });

// ---------- setup / settings ----------
async function post(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-TotK-Progress': '1' }, body: JSON.stringify(body || {}) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || r.statusText);
  return j;
}

const setup = { selected: null, candidates: [], firstRun: false, polling: null };

function badgeHtml(info) {
  const b = [];
  b.push(info.exe || info.game ? '<span class="badge ok">TotK Recomp</span>' : `<span class="badge warn">${esc(t('badge.saveOnly'))}</span>`);
  b.push(info.slots ? `<span class="badge ok">${esc(tn('badge.slots', info.slots))}</span>` : `<span class="badge warn">${esc(t('badge.noSaves'))}</span>`);
  b.push(info.game ? `<span class="badge ok">${esc(t('badge.quests'))}</span>` : `<span class="badge warn">${esc(t('badge.noQuests'))}</span>`);
  return `<div class="badges">${b.join('')}</div>`;
}

function renderCandidates() {
  const el = $('#cands');
  const list = [...setup.candidates];
  if (setup.selected && !list.some(c => c.path.toLowerCase() === setup.selected.path.toLowerCase())) list.unshift(setup.selected);
  if (!list.length) {
    el.innerHTML = `<div class="muted">${t('setup.noneFound')}</div>`;
  } else {
    el.innerHTML = list.map((c, i) => `<button class="cand ${setup.selected && setup.selected.path === c.path ? 'sel' : ''}" data-i="${i}">
      <span class="radio"></span><span><div class="p">${esc(c.path)}</div>${badgeHtml(c)}</span></button>`).join('');
    el.querySelectorAll('.cand').forEach(b => b.onclick = () => { selectFolder(list[+b.dataset.i]); });
  }
}

function selectFolder(info) {
  setup.selected = info;
  renderCandidates();
  const ch = $('#choice');
  ch.hidden = !(info && info.notes && info.notes.length);
  ch.innerHTML = info && info.notes ? info.notes.map(n => `<div class="note">${esc(tMsg(n))}</div>`).join('') : '';
  $('#setup-go').disabled = !(info && info.ok);
}

// ---------- new versions (the server asks GitHub; see server.Updates)
function renderUpdate(u) {
  const v = u.latest && u.latest.version;
  $('#update').hidden = !(u.newer && store.get('updateSkip', null) !== v);
  if (v) {
    $('#update-text').textContent = t('update.available', { v });
    $('#update-link').href = u.latest.url;
  }
  $('#update-on').checked = !!u.enabled;
  $('#update-msg').textContent = !u.enabled ? ''
    : u.newer ? t('update.available', { v }) + ' ' + t('update.current', { v: u.current })
    : v ? t('update.latest', { v: u.current })
    : u.error ? t('update.failed') : t('update.checking');
}
async function checkUpdate() {
  if (REMOTE) return;
  try { renderUpdate(await getJSON('/api/update')); } catch {}
}
$('#update-skip').onclick = () => {   // hidden until a version newer than this one
  getJSON('/api/update').then(u => { if (u.latest) store.set('updateSkip', u.latest.version); $('#update').hidden = true; }).catch(() => {});
};
$('#update-on').onchange = async e => {
  try { renderUpdate(await post('/api/update', { enabled: e.target.checked })); } catch {}
  setTimeout(checkUpdate, 4000);   // the check itself runs in the background
};
if (!REMOTE) { setTimeout(checkUpdate, 4000); setInterval(checkUpdate, 30 * 60 * 1000); }

// ---------- Live position switch (Settings)
$('#live-on').checked = state.liveOn;
$('#live-port-row').hidden = REMOTE;   // a phone can't change settings
$('#live-port').onchange = async e => {
  const port = Number(e.target.value);
  try {
    const r = await post('/api/live', { port });
    state.livePort = r.port;
    liveErrorUntil = 0;
    pollLive();
  } catch (err) {
    liveErrorUntil = Date.now() + 6000;
    $('#live-msg').textContent = tMsg(err.message);
  }
};
$('#live-on').onchange = e => {
  state.liveOn = e.target.checked;
  liveErrorUntil = 0;
  store.set('live', state.liveOn);
  pollLive();
};
renderLiveStatus();
$('#live-chip').disabled = REMOTE;
$('#live-chip').onclick = () => { if ($('#live-guide').hidden) showLiveGuide(true); else closeLiveGuide(); };
$('#live-guide-close').onclick = $('#live-guide-ok').onclick = closeLiveGuide;

// ---------- Open on your phone
function renderLan(st) {
  // Settings section and the floating phone button's popup show the same thing
  $('#share-btn').classList.toggle('on', !!st.enabled);
  $('#share-off').hidden = !!st.enabled;
  $('#share-box').hidden = !st.enabled;
  $('#share-qr').innerHTML = st.qr || '';
  $('#share-url').textContent = st.url || '';
  $('#share-msg').hidden = !st.error;
  $('#share-msg').textContent = tMsg(st.error) || '';
  $('#lan-on').checked = !!st.enabled;
  $('#lan-box').hidden = !st.enabled;
  $('#lan-qr').innerHTML = st.qr || '';
  $('#lan-url').textContent = st.url || '';
  $('#lan-msg').hidden = !st.error;
  $('#lan-msg').textContent = tMsg(st.error) || '';
}
async function setLan(enabled) {
  const btn = enabled ? $('#share-on') : $('#share-stop'), label = btn.textContent;
  btn.disabled = true;
  btn.textContent = enabled ? t('share.turningOn') : t('share.turningOff');
  try { renderLan(await post('/api/lan', { enabled })); }
  catch (err) { renderLan({ enabled: false, error: err.message }); }
  finally { btn.disabled = false; btn.textContent = label; }
}
$('#lan-on').onchange = e => setLan(e.target.checked);
$('#share-on').onclick = () => setLan(true);
$('#share-stop').onclick = () => setLan(false);
function showShare(open) {
  $('#share-pop').hidden = !open;
  $('#share-btn').setAttribute('aria-expanded', String(open));
  if (open) getJSON('/api/lan').then(renderLan).catch(e => renderLan({ enabled: false, error: e.message }));
}
$('#share-btn').onclick = () => showShare($('#share-pop').hidden);
$('#share-close').onclick = () => showShare(false);
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#share-pop').hidden) showShare(false); });
$('#share-btn').hidden = REMOTE;   // the phone itself doesn't need it
if (!REMOTE) getJSON('/api/lan').then(st => $('#share-btn').classList.toggle('on', !!st.enabled)).catch(() => {});

async function openSetup(firstRun) {
  setup.firstRun = firstRun;
  $('#setup').hidden = false;
  $('#setup-close').hidden = firstRun;
  $('#setup-go').textContent = firstRun ? t('setup.go') : t('setup.save');
  $('#setup-title').textContent = firstRun ? t('setup.title') : t('settings');
  $('#setup-error').hidden = true;
  $('#job').hidden = true;
  $('#rebuild-row').hidden = true;
  $('#cands').innerHTML = `<div class="muted">${esc(t('setup.looking'))}</div>`;
  const dataNote = (dir, portable) => { $('#data-note').innerHTML = t('setup.dataNote', { dir: `<code id="data-dir">${esc(dir)}</code>` + (portable ? ' ' + esc(t('setup.portable')) : '') }); };
  dataNote('');
  try {
    const st = await getJSON('/api/setup?scan=1');
    dataNote(st.data_dir, st.portable);
    $('#setup-foot').textContent = t('setup.version', { v: st.version }) + (st.install ? t('setup.folder', { path: st.install.path }) : '');
    setup.candidates = st.candidates || [];
    setup.current = st.ready && st.install ? st.install.path : null;
    $('#rebuild-row').hidden = firstRun || !setup.current;
    $('#rebuild').disabled = false;
    $('#lan-step').hidden = firstRun;
    $('#live-step').hidden = firstRun;
    if (!firstRun) getJSON('/api/lan').then(renderLan).catch(() => {});
    checkUpdate();
    renderLang(st.lang);
    selectFolder(st.install && st.install.ok ? st.install : (setup.candidates[0] || null));
    if (st.job.running) watchJob();
  } catch (e) {
    $('#cands').innerHTML = `<div class="err">${esc(tMsg(e.message))}</div>`;
  }
}

// Language of the game text (names, quests): built from the game files in that language.
function renderLang(l) {
  if (!l) return;
  const name = code => (l.options.find(o => o[0] === code) || [code, code])[1];
  $('#lang-sel').innerHTML = [`<option value="auto">${esc(t('lang.auto', { name: name(l.game) }))}</option>`,
    ...l.options.map(([code, label]) => `<option value="${esc(code)}">${esc(label)}</option>`)].join('');
  $('#lang-sel').value = l.setting;
  $('#lang-msg').hidden = true;
}
$('#lang-sel').onchange = async e => {
  $('#lang-msg').hidden = true;
  try {
    await post('/api/lang', { lang: e.target.value });
    const st = await getJSON('/api/setup');
    if (st.job.running) watchJob();   // rebuilding names and quests in the new language, then reloads
    else if (st.lang && st.lang.effective !== I18N.lang) location.reload();   // nothing to rebuild (e.g. not set up yet)
  } catch (err) {
    $('#lang-msg').hidden = false;
    $('#lang-msg').textContent = tMsg(err.message);
  }
};

$('#browse').onclick = async () => {
  $('#browse-note').textContent = t('setup.browseNote');
  try {
    const r = await post('/api/setup/browse', { initial: setup.selected && setup.selected.path });
    if (r.info) selectFolder(r.info);
  } catch (e) {
    $('#browse-note').textContent = tMsg(e.message);
    return;
  }
  $('#browse-note').textContent = '';
};

function watchJob() {
  $('#job').hidden = false;
  $('#setup-go').disabled = true;
  $('#rebuild').disabled = true;
  clearInterval(setup.polling);
  setup.polling = setInterval(async () => {
    let st;
    try { st = await getJSON('/api/setup'); } catch { return; }
    const j = st.job;
    $('#job-bar').style.width = `${Math.round(j.progress * 100)}%`;
    $('#job-msg').textContent = tMsg(j.message) || '';
    if (j.running) return;
    clearInterval(setup.polling);
    if (j.error) {
      $('#setup-error').hidden = false;
      $('#setup-error').textContent = tMsg(j.error);
      $('#setup-go').disabled = false;
      $('#setup-go').textContent = t('setup.retry');
      $('#rebuild').disabled = false;
    } else if (j.done) {
      $('#job-msg').textContent = j.warning ? t('setup.readyWarn', { warning: tMsg(j.warning) }) : t('setup.ready');
      setTimeout(() => location.reload(), j.warning ? 2500 : 700);
    }
  }, 500);
}

// Everything again from the game files already set up (e.g. after they changed, or a damaged map).
$('#rebuild').onclick = async () => {
  $('#setup-error').hidden = true;
  $('#rebuild').disabled = true;
  try {
    await post('/api/setup/rebuild');
    watchJob();
  } catch (e) {
    $('#rebuild').disabled = false;
    $('#setup-error').hidden = false;
    $('#setup-error').textContent = tMsg(e.message);
  }
};

$('#setup-go').onclick = async () => {
  if (!setup.selected) return;
  // Settings with the same, already set up folder: nothing to rebuild, just close.
  if (!setup.firstRun && setup.current && setup.selected.path === setup.current) { $('#setup').hidden = true; return; }
  $('#setup-error').hidden = true;
  try {
    await post('/api/setup/apply', { path: setup.selected.path });
    watchJob();
  } catch (e) {
    $('#setup-error').hidden = false;
    $('#setup-error').textContent = tMsg(e.message);
  }
};
$('#setup-close').onclick = () => { $('#setup').hidden = true; };
$('#open-settings').onclick = () => openSetup(false);
$('#open-settings').hidden = REMOTE;   // settings stay on the PC
// Inside the app's own window (server.run_window opens /?app=1) closing the window quits, so there's no
// Quit button; "Open in browser" shows the same map in the browser (e.g. on a second screen).
const IN_APP = new URLSearchParams(location.search).has('app');
$('#quit').hidden = IN_APP;
$('#open-browser').hidden = !IN_APP;
$('#open-browser').onclick = () => post('/api/open-browser').catch(() => {});
$('#quit').onclick = async () => {
  try { await post('/api/quit'); } catch {}
  document.body.insertAdjacentHTML('beforeend', `<div class="bye"><div><h2>${esc(t('bye.title'))}</h2><p>${esc(t('bye.text'))}</p></div></div>`);
};

// ---------- Mini map (app window only): the window shrinks to a corner of the screen and stays on top of the game
// (server.Ui.set_view: size, place, on top), showing only the map around Link and the zoom buttons. It goes to the
// layer Link is on (no layer buttons in it) and moves with him each time the game saves. Back to the full window with
// the button at the top right, or Esc. The browser (and the packaged Linux build, which always uses it) has no window
// to shrink: no button there.
const MINI_WAIT_MS = 5000;   // dragged around in the mini map: a new save or live step doesn't pull it back to Link before this
let miniBusy = false, miniTimer = null, miniAt = null, miniDragged = 0;
$('#mini-btn').hidden = !IN_APP || REMOTE;
function isMini() { return document.body.classList.contains('mini'); }
function showMini(on) {
  document.body.classList.toggle('mini', on);
  if (on) { closePanel(); showShare(false); }
}
async function setMini(on) {
  if (miniBusy || isMini() === on) return;
  miniBusy = true;
  clearTimeout(miniTimer);
  map.closePopup();
  showMini(on);
  try { await post('/api/window', { mode: on ? 'mini' : 'normal' }); }
  catch (e) { showMini(!on); setStatus(tMsg(e.message), 'err'); }
  finally { miniBusy = false; }
  // the window has its new size now: let the map fill it, then go to Link
  setTimeout(() => { map.invalidateSize(); miniFollow(); }, 200);
}
const miniKey = p => `${p.x},${p.y},${p.z}`;
// Centre on Link (live, or where the game last saved), on his layer. True if that changed the layer (setLayer
// re-renders). keepZoom: a live step, a short glide at the zoom the map is at.
function miniFollow(keepZoom = false) {
  const p = playerPos();
  if (!isMini() || !p) return false;
  miniAt = miniKey(p);
  const layer = layerOf(p.y) !== state.layer;
  if (layer) setLayer(layerOf(p.y));
  if (keepZoom) map.panTo(toLatLng(p), { animate: true, duration: 0.25, easeLinearity: 1, noMoveStart: true });
  else map.setView(toLatLng(p), Math.max(map.getZoom(), 1), { animate: false });
  return layer;
}
// Before each renderPlayer: Link has moved (live, or a new save) -> follow him, unless the map was just dragged or
// is zooming.
function miniTrack() {
  if (!isMini()) return false;
  const p = playerPos();
  if (!p || miniKey(p) === miniAt) return false;
  const wait = Math.max(miniDragged + MINI_WAIT_MS - Date.now(), map._animatingZoom ? 300 : 0);
  clearTimeout(miniTimer);
  if (wait > 0) { miniTimer = setTimeout(renderPlayer, wait); return false; }
  return miniFollow(!!state.live);
}
map.on('dragstart dragend', () => { miniDragged = Date.now(); });
$('#mini-btn').onclick = () => setMini(true);
$('#mini-back').onclick = () => setMini(false);
$('#mini-back').ondblclick = () => setMini(false);
addEventListener('keydown', e => { if (e.key === 'Escape' && isMini()) setMini(false); });

(async function init() {
  try {
    const st = await getJSON('/api/setup');
    if (!st.ready && REMOTE) { setStatus(t('status.remoteNotSetUp'), 'err'); return; }
    if (!st.ready) { setStatus(t('status.setup')); await openSetup(true); return; }
    await setupBaseMaps();
    state.data = await getJSON('/data/map_data.json');
    try { state.quests = (await getJSON('/data/quests.json')).quests; } catch { state.quests = null; }
    try { const o = await getJSON('/data/outfits.json'); state.outfits = o.sets; state.outfitStamp = o.built || 0; } catch { state.outfits = null; }
    setTab(state.tab);
    if (state.reveal) { await loadSlots(); await syncReveal(); }   // before the first tiles are asked for
    setLayer(state.layer);
    renderLegend(); renderSummary();
    await loadSlots();
    await loadProgress();
    // reloaded while mini (e.g. a language change): stay mini
    if (IN_APP && !REMOTE && (await getJSON('/api/window')).view === 'mini') { showMini(true); miniFollow(); }
  } catch (e) {
    setStatus(t('status.error', { error: tMsg(e.message) }), 'err');
  }
  setTimeout(poll, POLL_MS);
  pollLive();
  setTimeout(offerLiveGuide, 3000);   // the first answers only say the app has just begun to ask the game
})();
