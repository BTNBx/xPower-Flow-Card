// Card-level tests: config handling and rendering with missing/odd sensor data. Run: npm test
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

// XPF_SRC=dist/xpower-flow-card.js runs the same tests on the minified release file
const src = readFileSync(process.env.XPF_SRC || new URL('../xpower-flow-card.js', import.meta.url), 'utf8');

// Legacy option names still accepted from YAML and mapped to current ones in setConfig
const ALIASES = new Set([
  'autarky_frame',
  'appliance_power', 'appliance_name', 'heatpump_power', 'heatpump_name', 'garage_power', 'garage_name',
]);
// Read by the code but not card options: the dashboard's own `type` key (the editor keeps it first in the YAML)
const NOT_OPTIONS = new Set(['type', 'grid_options']);

// Every window opened by a test is closed afterwards, even when an assertion fails (an open window keeps node alive)
const OPEN = [];
afterEach(() => { while (OPEN.length) { try { OPEN.pop().close(); } catch {} } });

// Boot a fresh window with the card loaded. rAF is queued and flushed by hand so tests are deterministic.
function boot() {
  const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' });
  const w = dom.window;
  OPEN.push(w);
  const E = w.SVGElement.prototype;
  E.getComputedTextLength = function () { return (this.textContent || '').length * 6; };
  E.getBBox = () => ({ x: 0, y: 0, width: 10, height: 10 });
  E.getTotalLength = () => 100;
  E.getPointAtLength = () => ({ x: 0, y: 0 });
  let q = [];
  w.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  w.cancelAnimationFrame = () => {};
  w.console.info = () => {};
  const errors = [];
  w.console.error = (...a) => errors.push(a.join(' '));
  w.eval(src + '\n;window.__x={DEFAULTS,ENTITY_FIELDS,PRESETS,LANG,EDL,FLBL,EDK,EDX,V};');
  const flush = () => {
    for (let i = 0; i < 50 && q.length; i++) {
      const cur = q; q = [];
      const t = w.performance.now() + 60000;
      cur.forEach(cb => cb(t));
    }
  };
  return { w, flush, errors, ...w.__x };
}

const st = (v, u = 'W') => ({ state: String(v), attributes: { unit_of_measurement: u } });

function mount(config, states, { now, hass: hx } = {}) {
  const B = boot();
  const { w } = B;
  if (now !== undefined) w.Date.now = () => now.t;
  const el = w.document.createElement('xpower-flow-card');
  el.setConfig(config);
  w.document.body.appendChild(el);
  const hass = s => ({ states: s, themes: { darkMode: true }, language: 'en', locale: { language: 'en' }, callWS: async () => ({}), callApi: async () => ({}), ...hx });
  const set = s => { el.hass = hass(s); el._update(); B.flush(); };
  set(states);
  const $ = id => { const n = el.shadowRoot.getElementById(id); return n ? n.textContent : null; };
  const text = () => el.shadowRoot.textContent;
  const close = () => { el.remove(); w.close(); };
  return { el, set, $, text, close, errors: B.errors };
}

const FULL = {
  preset: 'deye', language: 'en',
  solar: 'sensor.solar', battery: 'sensor.bat', grid: 'sensor.grid', load: 'sensor.load', soc: 'sensor.soc',
  daily_solar: 'sensor.d_sol', daily_import: 'sensor.d_imp', daily_export: 'sensor.d_exp',
  daily_load: 'sensor.d_load', daily_charge: 'sensor.d_chg', daily_discharge: 'sensor.d_dis',
};
const ok = (over = {}) => ({
  'sensor.solar': st(2000), 'sensor.bat': st(-500), 'sensor.grid': st(0), 'sensor.load': st(1500), 'sensor.soc': st(60, '%'),
  'sensor.d_sol': st(10.5, 'kWh'), 'sensor.d_imp': st(1.2, 'kWh'), 'sensor.d_exp': st(3.4, 'kWh'),
  'sensor.d_load': st(8.1, 'kWh'), 'sensor.d_chg': st(4, 'kWh'), 'sensor.d_dis': st(2, 'kWh'),
  ...over,
});
const allAs = state => Object.fromEntries(Object.keys(ok()).map(k => [k, { state, attributes: {} }]));
const noJunk = (t, why) => assert.doesNotMatch(t, /NaN|undefined|Infinity|null|\[object/, `junk in card text (${why})`);

// ── Config ───────────────────────────────────────────

test('every option the card reads is in DEFAULTS (otherwise setConfig drops it, #29)', { skip: !!process.env.XPF_SRC && 'reads the source, not the build' }, () => {
  const { DEFAULTS, w } = boot();
  const read = new Set();
  for (const m of src.matchAll(/\b(?:c|this\._c|this\._config|cfg)\.([a-z][a-z0-9_]*)/g)) read.add(m[1]);
  const missing = [...read].filter(k => !(k in DEFAULTS) && !ALIASES.has(k) && !NOT_OPTIONS.has(k)).sort();
  assert.deepEqual(missing, [], 'add these to DEFAULTS (or to ALIASES in this test if they are legacy names)');
  w.close();
});

test('every editor entity field is in DEFAULTS', () => {
  const { DEFAULTS, ENTITY_FIELDS, w } = boot();
  const missing = Array.from(ENTITY_FIELDS, f => f.key).filter(k => !(k in DEFAULTS));
  assert.deepEqual(missing, []);
  w.close();
});

test('every DEFAULTS key set in YAML survives setConfig', () => {
  const { DEFAULTS, w } = boot();
  const el = w.document.createElement('xpower-flow-card');
  const cfg = { preset: 'deye' };
  // show_solar: false clears the solar inputs on purpose — covered by its own test below
  for (const k of Object.keys(DEFAULTS)) if (k !== 'preset' && k !== 'show_solar') cfg[k] = typeof DEFAULTS[k] === 'number' ? 7 : typeof DEFAULTS[k] === 'boolean' ? !DEFAULTS[k] : 'x_' + k;
  el.setConfig(cfg);
  for (const k of Object.keys(cfg)) assert.deepEqual(el._c[k], cfg[k], `option ${k} was lost`);
  w.close();
});

// ── Rendering with bad / missing data ────────────────

test('renders with all sensors available', () => {
  const c = mount(FULL, ok());
  assert.match(c.$('ds'), /10\.5 kWh/);
  assert.match(c.$('dg'), /1\.2 kWh.*3\.4 kWh/);
  noJunk(c.text(), 'all available');
  assert.deepEqual(c.errors, []);
  c.close();
});

for (const state of ['unavailable', 'unknown', '', 'abc']) {
  test(`renders with every sensor "${state}" (#32)`, () => {
    const c = mount(FULL, allAs(state));
    for (const id of ['ds', 'dl']) assert.doesNotMatch(c.$(id), /kWh/, `${id} should show --`);
    assert.doesNotMatch(c.$('dg'), /kWh/);
    assert.doesNotMatch(c.$('db'), /kWh/);
    noJunk(c.text(), state);
    assert.deepEqual(c.errors, []);
    c.close();
  });
}

test('renders with entities that do not exist in HA', () => {
  const c = mount(FULL, {});
  noJunk(c.text(), 'missing entities');
  assert.deepEqual(c.errors, []);
  c.close();
});

test('renders with only solar and load configured', () => {
  const c = mount({ preset: 'deye', language: 'en', solar: 'sensor.solar', load: 'sensor.load', battery: '', grid: '', soc: '' },
    { 'sensor.solar': st(800), 'sensor.load': st(600) });
  noJunk(c.text(), 'minimal config');
  assert.deepEqual(c.errors, []);
  c.close();
});

test('one daily sensor of a pair missing: total uses the other one', () => {
  const c = mount(FULL, ok({ 'sensor.d_exp': st('unavailable') }));
  assert.match(c.$('dg'), /1\.2 kWh/);
  noJunk(c.text(), 'half pair');
  c.close();
});

test('unbalanced readings never show phantom solar (#30)', () => {
  const c = mount(FULL, ok({ 'sensor.solar': st(0), 'sensor.bat': st(0), 'sensor.grid': st(0), 'sensor.load': st(500) }));
  assert.doesNotMatch(c.$('va') || '', /100/, 'no 100% self-sufficiency with 0 W solar and battery');
  noJunk(c.text(), 'unbalanced');
  c.close();
});

test('kW sensors and odd values do not break the card', () => {
  const c = mount(FULL, ok({ 'sensor.solar': st(2.5, 'kW'), 'sensor.load': st(-30), 'sensor.soc': st(150, '%'), 'sensor.bat': st(1e9) }));
  noJunk(c.text(), 'odd values');
  assert.deepEqual(c.errors, []);
  c.close();
});

// ── Time-based behaviour ─────────────────────────────

test('battery runtime ignores readings from before a long gap (#31)', () => {
  const now = { t: Date.parse('2026-01-15T22:00:00Z') };
  const night = { 'sensor.solar': st(0), 'sensor.grid': st(0), 'sensor.soc': st(60, '%') };
  const a = mount(FULL, ok({ ...night, 'sensor.bat': st(3000), 'sensor.load': st(3000) }), { now });
  now.t += 3600000; // card idle for 1 h
  a.set(ok({ ...night, 'sensor.bat': st(300), 'sensor.load': st(300) }));
  const fresh = mount(FULL, ok({ ...night, 'sensor.bat': st(300), 'sensor.load': st(300) }), { now });
  assert.equal(a.$('br'), fresh.$('br'), 'runtime after the gap must match a card that only saw the current power');
  a.close(); fresh.close();
});

test('battery runtime still averages within the 15 min window', () => {
  const now = { t: Date.parse('2026-01-15T22:00:00Z') };
  const night = { 'sensor.solar': st(0), 'sensor.grid': st(0), 'sensor.soc': st(60, '%') };
  const a = mount(FULL, ok({ ...night, 'sensor.bat': st(3000), 'sensor.load': st(3000) }), { now });
  now.t += 5 * 60000;
  a.set(ok({ ...night, 'sensor.bat': st(300), 'sensor.load': st(300) }));
  const fresh = mount(FULL, ok({ ...night, 'sensor.bat': st(300), 'sensor.load': st(300) }), { now });
  assert.notEqual(a.$('br'), fresh.$('br'), 'recent readings should still be averaged in');
  a.close(); fresh.close();
});

// ── Chart legend ─────────────────────────────────────

test('show_solar: false removes the solar node and crops the card (#23)', () => {
  const vb = c => c.el.shadowRoot.getElementById('main').getAttribute('viewBox').split(' ').map(Number);
  const full = mount(FULL, ok());
  assert.deepEqual(vb(full), [0, -8, 526, 478]);
  assert.doesNotMatch(full.el.shadowRoot.querySelector('style').textContent, /#nSolar,/);
  full.close();

  const c = mount({ ...FULL, show_solar: false, energy_chart: 'bottom' }, ok({ 'sensor.grid': st(900), 'sensor.bat': st(600) }));
  assert.equal(c.el._c.show_solar, false);
  const [, y, , h] = vb(c);
  assert.ok(y > 150 && Math.abs(y + h - 470) < 0.01, 'top cropped, bottom edge unchanged');
  assert.match(c.el.shadowRoot.querySelector('style').textContent, /#nSolar,#flS,#fs,#cfs,#as,#aubadge\{display:none/);
  // a solar sensor that still reports power is ignored: the house is fed by battery + grid only
  const off = id => c.el.shadowRoot.getElementById(id).getAttribute('offset');
  assert.equal(off('hs1'), '0.0%', 'no solar share on the house line');
  assert.equal(c.el.shadowRoot.getElementById('fs').getAttribute('opacity'), '0');
  assert.equal(c.el.shadowRoot.getElementById('led1').getAttribute('class') || '', '');
  assert.equal(c.el.shadowRoot.querySelector('#cvE [data-s="s"]'), null, 'no solar item in the chart header');
  assert.ok(c.el.shadowRoot.querySelector('#cvE [data-s="g"]'));
  assert.equal(c.el.getGridOptions().rows, undefined, 'the cell takes the height of the card');
  noJunk(c.text(), 'no solar');
  assert.deepEqual(c.errors, []);
  c.close();

  // extra consumers and the weather / price pills need room above the grid row
  const top = cfg => { const m = mount({ ...FULL, show_solar: false, ...cfg }, ok()); const v = vb(m)[1]; m.close(); return v; };
  const base = top({});
  assert.ok(top({ price_sensor: 'sensor.price' }) < base);
  assert.ok(top({ extra1_power: 'sensor.x' }) < top({ price_sensor: 'sensor.price' }));
  assert.ok(top({ extra2_power: 'sensor.x' }) < top({ extra1_power: 'sensor.x' }));
});

test('editor: Solar / PV select writes show_solar only when hidden', () => {
  const { w } = boot();
  const ed = w.document.createElement('xpower-flow-card-editor');
  ed.setConfig({ preset: 'deye' });
  w.document.body.appendChild(ed);
  let out = null;
  ed.addEventListener('config-changed', e => { out = e.detail.config; });
  const sel = ed.querySelector('#ed-pvshow');
  assert.equal(sel.value, 'true');
  sel.value = 'false';
  sel.dispatchEvent(new w.Event('change', { bubbles: true }));
  assert.equal(out.show_solar, false);
  ed.setConfig(out);
  ed.querySelector('#ed-pvshow').value = 'true';
  ed.querySelector('#ed-pvshow').dispatchEvent(new w.Event('change', { bubbles: true }));
  assert.ok(!('show_solar' in out));
});

test('separate charger node: values, flows and battery share (#21)', () => {
  const sr = c => c.el.shadowRoot, g = (c, id) => sr(c).getElementById(id);
  const none = mount(FULL, ok());
  assert.equal(g(none, 'nChg').style.display, 'none');
  none.close();

  const cfg = { ...FULL, charger_ac_power: 'sensor.chg_ac', charger_dc_power: 'sensor.chg_dc' };
  // battery shunt reads -1500 W charging, of which 900 W come from the charger → inverter charges 600 W
  const c = mount(cfg, ok({ 'sensor.bat': st(-1500), 'sensor.chg_ac': st(1000), 'sensor.chg_dc': st(900), 'sensor.solar': st(2100), 'sensor.load': st(1500) }));
  assert.equal(g(c, 'nChg').style.display, '');
  assert.match(c.$('vch'), /1[.,]0 kW|1000 W/);
  assert.match(c.$('dchg'), /^DC .*· 90%$/);
  assert.equal(g(c, 'fca').getAttribute('opacity'), '0.7');
  assert.equal(g(c, 'fcb').getAttribute('opacity'), '0.7');
  assert.equal(g(c, 'fb').getAttribute('class'), 'fa fd', 'inverter still charging');
  assert.equal(c.el._fsp.b, Math.min(6, Math.max(0.5, 2500 / 600)), 'inverter line speed from 600 W, not 1500 W');
  noJunk(c.text(), 'charger');
  assert.deepEqual(c.errors, []);
  c.close();

  // battery sensor measures the inverter only: nothing is taken off
  const c2 = mount({ ...cfg, charger_in_battery: false }, ok({ 'sensor.bat': st(-1500), 'sensor.chg_ac': st(1000), 'sensor.chg_dc': st(900) }));
  assert.equal(c2.el._fsp.b, Math.min(6, Math.max(0.5, 2500 / 1500)));
  c2.close();

  // AC sensor only, charger off
  const c3 = mount({ ...FULL, charger_ac_power: 'sensor.chg_ac' }, ok({ 'sensor.chg_ac': st(0) }));
  assert.equal(c3.$('dchg'), '');
  assert.equal(g(c3, 'fca').getAttribute('opacity'), '0');
  noJunk(c3.text(), 'charger idle');
  c3.close();
});

test('extra consumers 4-6 branch below the home; EV keeps the centre (#28)', () => {
  const sr = c => c.el.shadowRoot, slot = (c, k) => { const p = sr(c).getElementById('fex' + k); return p ? p.getAttribute('d') : null; };
  const st3 = { 'sensor.a': st(7400), 'sensor.b': st(3600), 'sensor.c': st(0) };
  const three = mount({ ...FULL, extra4_power: 'sensor.a', extra4_name: 'Wattpilot', extra5_power: 'sensor.b', extra6_power: 'sensor.c' }, ok(st3));
  assert.match(slot(three, 4), /L381,338$/);
  assert.match(slot(three, 5), /L434,388$/);
  assert.match(slot(three, 6), /L487,338$/);
  assert.equal(three.$('ex4lbl'), 'WATTPILOT');
  assert.equal(three.$('ex5lbl'), 'EV', 'car icon is the default, labelled like the EV node');
  assert.match(three.$('ex4val'), /7[.,]4 kW/);
  assert.equal(sr(three).getElementById('nExtra4').style.display, '');
  noJunk(three.text(), 'three below');
  assert.deepEqual(three.errors, []);
  three.close();

  const one = mount({ ...FULL, extra6_power: 'sensor.a' }, ok(st3));
  assert.match(slot(one, 6), /L434,388$/, 'a single one goes straight down');
  one.close();

  const ev = mount({ ...FULL, ev_power: 'sensor.a', extra4_power: 'sensor.a', extra5_power: 'sensor.b', extra6_power: 'sensor.c' }, ok(st3));
  assert.match(slot(ev, 4), /L381,338$/);
  assert.match(slot(ev, 5), /L487,338$/);
  assert.equal(slot(ev, 6), null, 'no third slot next to the EV node');
  ev.close();

  const none = mount(FULL, ok());
  assert.equal(sr(none).getElementById('nExtra4'), null);
  none.close();
});

test('custom icons: mdi via ha-icon, images, extras, editor keeps them (#44)', async () => {
  const PATHS = { 'mdi:home': 'M10,20V14H14V20H19V12H22L12,3L2,12H5V20H10Z', 'mdi:flash': 'M7,2V13H10V22L17,10H13L17,2H7Z' };
  const { w } = boot();
  // stand-in for Home Assistant's <ha-icon>: renders <ha-svg-icon> with .path
  w.customElements.define('ha-icon', class extends w.HTMLElement {
    connectedCallback() { const r = this.attachShadow({ mode: 'open' }); const sv = w.document.createElement('ha-svg-icon'); sv.path = PATHS[this.icon] || ''; r.appendChild(sv); }
  });
  const el = w.document.createElement('xpower-flow-card');
  el.setConfig({ ...FULL, grid_icon: 'mdi:flash', load_icon: '/local/house.png', inverter_icon: 'mdi:home', extra1_power: 'sensor.load', extra1_icon: 'mdi:home', extra4_power: 'sensor.load', extra4_icon: '/local/"x".png' });
  w.document.body.appendChild(el);
  const r = el.shadowRoot;
  await new Promise(res => setTimeout(res, 50));
  assert.equal(r.querySelector('#gridIcon path[data-ic]').getAttribute('d'), PATHS['mdi:flash']);
  assert.equal(r.querySelector('#loadIcon image').getAttribute('href'), '/local/house.png');
  assert.equal(r.querySelector('path[data-ic="mdi:home"]:not(#gridIcon *)').getAttribute('d'), PATHS['mdi:home']);
  assert.ok(r.querySelector('#ex1Icon [data-t="mdi:home"] path'));
  assert.equal(r.querySelector('#ex4Icon image').getAttribute('href'), '/local/"x".png', 'quotes escaped, not breaking the markup');
  assert.equal(r.getElementById('ivbar'), null, 'default inverter replaced');
  assert.equal(w.document.querySelectorAll('ha-icon').length, 0, 'helper icons are removed');
  // defaults untouched
  const d = mount(FULL, ok());
  assert.ok(d.el.shadowRoot.querySelector('#gridIcon path[d^="M6 34"]'));
  assert.ok(d.el.shadowRoot.getElementById('ivbar'));
  d.close();
});

test('colors option sets the --xpf-* properties; light theme texts follow the theme (#42)', () => {
  const c = mount({ ...FULL, colors: { solar: '#123456', text: ' #222 ', background: 'rgb(240,240,240)', grid: 'red;x:1', bogus: '#fff' } }, ok());
  const v = n => c.el.style.getPropertyValue(n);
  assert.equal(v('--xpf-green'), '#123456', 'solar colour is the green token');
  assert.equal(v('--xpf-charge'), '#123456', 'solar colour also sets the charging green');
  assert.equal(v('--xpf-text'), '#222');
  assert.equal(v('--xpf-bg'), 'rgb(240,240,240)');
  assert.equal(v('--xpf-grid'), '', 'unsafe value ignored');
  c.el.setConfig({ ...FULL });
  assert.equal(v('--xpf-green'), '', 'removed when the option goes away');
  c.el.setConfig({ ...FULL, colors: { battery: '#abcdef' } });
  assert.equal(v('--xpf-solar'), '#abcdef');
  assert.equal(v('--xpf-orange'), '#abcdef');
  assert.match(c.el.shadowRoot.getElementById('bpe').getAttribute('style'), /fill:var\(--t1\)/);
  assert.doesNotMatch(c.el.shadowRoot.querySelector('style').textContent, /\.il\{fill:rgba\(255/);
  c.close();
});

test('clicking a chart legend item hides and shows its line', () => {
  const c = mount({ ...FULL, energy_chart: 'bottom', solar_forecast: false }, ok());
  const N = 96, ser = v => Array.from({ length: N }, (_, k) => (k < 60 ? v : null));
  c.el._hist = { solar: ser(2000), load: ser(800), grid: ser(100), bat: null, soc: null };
  c.el._drawSparks();
  const svg = () => c.el.shadowRoot.getElementById('cgE').innerHTML;
  const item = id => c.el.shadowRoot.querySelector('#cvE [data-s="' + id + '"]');
  assert.match(svg(), /stroke="var\(--load\)"/);
  item('l').click();
  assert.doesNotMatch(svg(), /stroke="var\(--load\)"/, 'house line hidden');
  assert.match(svg(), /stroke="var\(--green\)"/, 'solar line still there');
  assert.ok(item('l').classList.contains('off'));
  assert.equal(item('l').getAttribute('aria-pressed'), 'false');
  item('l').click();
  assert.match(svg(), /stroke="var\(--load\)"/, 'house line back');
  assert.ok(!item('l').classList.contains('off'));
  c.close();
});

test('rows set in the layout options make the card fill its grid cell', () => {
  const c = mount({ ...FULL, grid_options: { columns: 12, rows: 6 } }, ok());
  assert.ok(c.el.classList.contains('fill'));
  assert.match(c.el.shadowRoot.querySelector('style').textContent, /:host\(\.fill\) #diaw\{flex:1 1 0/);
  c.el.setConfig({ ...FULL, grid_options: { columns: 12 } });
  assert.ok(!c.el.classList.contains('fill'), 'no rows: natural height');
  c.el.setConfig({ ...FULL, grid_options: { rows: 'auto' } });
  assert.ok(!c.el.classList.contains('fill'), 'auto rows: natural height');
  c.close();
});

test('backup loads get their own node and come off the home', () => {
  const c = mount({ ...FULL, backup_power: 'sensor.bk' }, ok({ 'sensor.bk': st(500), 'sensor.load': st(1700) }));
  const n = c.el.shadowRoot.getElementById('nBak');
  assert.notEqual(n.style.display, 'none');
  assert.equal(c.$('bkval'), '500 W');
  assert.equal(c.$('bklbl'), 'BACKUP');
  assert.equal(c.$('vl'), '1.2 kW', 'home = load − backup');
  c.close();
  const d = mount({ ...FULL, backup_power: 'sensor.bk', backup_in_load: false, backup_name: 'Eps' }, ok({ 'sensor.bk': st(450), 'sensor.load': st(1600) }));
  assert.equal(d.$('vl'), '1.6 kW', 'load without the backup stays as it is');
  assert.equal(d.$('bklbl'), 'EPS');
  d.close();
  const e = mount(FULL, ok());
  assert.equal(e.el.shadowRoot.getElementById('nBak').style.display, 'none', 'hidden when not set');
  e.close();
});

test('EV on the grid side: junction on the grid line, meter on the grid node, EV split by source (#58)', () => {
  const sr = c => c.el.shadowRoot, g = (c, id) => sr(c).getElementById(id);
  const ev = { ...FULL, ev_power: 'sensor.ev', ev_soc: 'sensor.ev_soc' };

  // default: EV under the home, grid node shows the grid sensor, no junction
  const d = mount(ev, ok({ 'sensor.grid': st(-2800), 'sensor.ev': st(7400), 'sensor.ev_soc': st(54, '%') }));
  assert.equal(g(d, 'fgi'), null);
  assert.equal(g(d, 'nEV').getAttribute('transform'), null);
  assert.equal(g(d, 'fg').getAttribute('d'), 'M90,225 L212.7,225');
  assert.equal(d.$('vg'), '2.8 kW');
  d.close();

  // inverter sends 2.8 kW onto the bus, EV takes 7.4 kW → meter imports 4.6 kW, EV 38% inverter / 62% grid
  const bus = { ...ev, ev_position: 'upstream_bus' };
  const c = mount(bus, ok({ 'sensor.solar': st(5200), 'sensor.bat': st(-1500), 'sensor.load': st(900), 'sensor.grid': st(-2800), 'sensor.ev': st(7400), 'sensor.ev_soc': st(54, '%') }));
  assert.equal(c.$('vg'), '4.6 kW', 'grid node = main meter');
  assert.equal(c.$('vgi'), '2.8 kW', 'inverter grid port on its own segment');
  assert.equal(c.$('vl'), '900 W', 'home unchanged');
  assert.equal(g(c, 'fg').getAttribute('class'), 'fa fr', 'meter imports');
  assert.equal(g(c, 'fgi').getAttribute('class'), 'fa fL', 'inverter exports onto the bus');
  assert.equal(g(c, 'fe').getAttribute('class'), 'fa fd');
  assert.equal(g(c, 'fe').getAttribute('stroke'), 'var(--red)', 'grid gives most of it');
  assert.equal(g(c, 'nEV').getAttribute('transform'), 'translate(-373,2)');
  const cfe = g(c, 'cfe');
  const cols = [...cfe.querySelectorAll('.cv')].map(n => n.style.stroke);
  assert.ok(cols.includes('var(--green)') && cols.includes('var(--red)'), 'EV chevrons split by source');
  noJunk(c.text(), 'ev bus');
  assert.deepEqual(c.errors, []);
  c.close();

  // a main meter sensor wins over grid + EV
  const m = mount({ ...bus, grid_meter: 'sensor.meter' }, ok({ 'sensor.grid': st(-2800), 'sensor.ev': st(7400), 'sensor.meter': st(4500) }));
  assert.equal(m.$('vg'), '4.5 kW');
  m.close();

  // meter sensor with the opposite sign to grid: its own polarity
  const mp = mount({ ...bus, grid_meter: 'sensor.meter', grid_meter_polarity: 'negative' }, ok({ 'sensor.grid': st(-2800), 'sensor.ev': st(7400), 'sensor.meter': st(-4500) }));
  assert.equal(mp.$('vg'), '4.5 kW');
  assert.equal(g(mp, 'fg').getAttribute('class'), 'fa fr', 'meter imports');
  mp.close();

  // inverter covers the whole EV and still exports: meter exports, EV line all from the inverter
  const x = mount(bus, ok({ 'sensor.grid': st(-5000), 'sensor.ev': st(2000) }));
  assert.equal(x.$('vg'), '3.0 kW');
  assert.equal(g(x, 'fg').getAttribute('class'), 'fa fL');
  assert.equal(g(x, 'fe').getAttribute('stroke'), 'var(--green)');
  x.close();

  // V2G: a negative EV reading flows back to the bus
  const v = mount(bus, ok({ 'sensor.grid': st(0), 'sensor.ev': st(-3000) }));
  assert.equal(g(v, 'fe').getAttribute('class'), 'fa fu');
  assert.equal(v.$('vg'), '3.0 kW');
  v.close();

  // without an EV sensor the option changes nothing
  const n = mount({ ...FULL, ev_position: 'upstream_bus' }, ok({ 'sensor.grid': st(-2800) }));
  assert.equal(g(n, 'fgi'), null);
  assert.equal(n.$('vg'), '2.8 kW');
  n.close();
});

test('energy chart draws grid export below the zero line', () => {
  const c = mount({ ...FULL, energy_chart: 'bottom', solar_forecast: false }, ok());
  const N = 96, ser = f => Array.from({ length: N }, (_, k) => (k < 60 ? f(k) : null));
  c.el._hist = { solar: ser(() => 3000), load: ser(() => 800), grid: ser(k => (k < 30 ? 500 : -2200)), bat: null, soc: null };
  c.el._drawSparks();
  const svg = c.el.shadowRoot.getElementById('cgE').innerHTML;
  assert.match(svg, /stroke="var\(--grid\)"/, 'export line drawn');
  assert.match(svg, /stroke="var\(--red\)"/, 'import line drawn');
  assert.match(svg, /\u22123</, 'negative scale label');
  assert.equal(c.el._cgE.mn, -3000);
  assert.ok(c.el._cgE.Y(-2200) > c.el._cgE.Y(0), 'export is below zero');
  const head = c.el.shadowRoot.getElementById('cvE').textContent;
  assert.match(head, /\u25B4 3\.4 kWh/, 'export total in the header, same arrow as the grid node');
  c.el._hist = { solar: ser(() => 3000), load: ser(() => 800), grid: ser(() => 500), bat: null, soc: null };
  c.el._drawSparks();
  assert.equal(c.el._cgE.mn, 0, 'no export: scale starts at zero');
  assert.doesNotMatch(c.el.shadowRoot.getElementById('cgE').innerHTML, /stroke="var\(--grid\)"/);
  c.close();
});

// ── Loading and config safety ────────────────────────

test('loading the file twice does not throw or register the card twice', () => {
  const { w, errors } = boot();
  assert.doesNotThrow(() => w.eval(src));
  assert.equal(w.customCards.filter(c => c.type === 'xpower-flow-card').length, 1);
  assert.deepEqual(errors, []);
});

test('font_size is used as a number only (no markup from YAML)', () => {
  const { w } = boot();
  const css = cfg => { const el = w.document.createElement('xpower-flow-card'); el.setConfig({ preset: 'deye', ...cfg }); return el.shadowRoot; };
  const bad = css({ font_size: '24px)}</style><b id="pwn">x</b><style>a{b:c(' });
  assert.equal(bad.getElementById('pwn'), null, 'markup from font_size reached the card');
  assert.match(bad.querySelector('style').textContent, /--xpf-font-size,24px\)/);
  assert.match(css({ font_size: 30 }).querySelector('style').textContent, /--xpf-font-size,30px\)/);
  assert.match(css({ font_size: 'abc' }).querySelector('style').textContent, /--xpf-font-size,24px\)/);
});

test('new cards start from a minimal config', () => {
  const { w } = boot();
  const stub = { ...w.customElements.get('xpower-flow-card').getStubConfig() };
  assert.deepEqual(stub, { preset: 'deye' });
  const c = mount(stub, ok());
  noJunk(c.text(), 'stub config');
  assert.deepEqual(c.errors, []);
  c.close();
});

// ── Visual editor ────────────────────────────────────

const TYPE = 'custom:xpower-flow-card';

// Open the editor on a config. Every config-changed is fed back with setConfig, as the dashboard editor does.
function editor(config) {
  const B = boot();
  const { w } = B;
  const ed = w.document.createElement('xpower-flow-card-editor');
  w.document.body.appendChild(ed);
  ed.hass = { states: {}, language: 'en', locale: { language: 'en' }, callWS: async () => ({}) };
  let out = null;
  ed.addEventListener('config-changed', e => { out = e.detail.config; ed.setConfig(out); });
  ed.setConfig(config);
  const field = id => ed.querySelector('#ed-' + id);
  // Change one field; returns the config written back to YAML (plain copy)
  const change = (id, v) => { const el = field(id); el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); return { ...out }; };
  // What the card ends up using for a given YAML config
  const used = cfg => { const el = w.document.createElement('xpower-flow-card'); el.setConfig(cfg); return { ...el._c }; };
  return { ed, field, change, used, full: () => ({ ...ed._config }), PRESETS: B.PRESETS, DEFAULTS: B.DEFAULTS };
}

test('editor: icon fields write the option and a custom extra icon survives an edit', () => {
  const e = editor({ type: TYPE, preset: 'deye', extra1_icon: 'mdi:pool' });
  assert.equal(e.field('ex1icon').value, 'mdi:pool');
  const out = e.change('gicon', ' mdi:transmission-tower ');
  assert.equal(out.grid_icon, 'mdi:transmission-tower');
  assert.equal(out.extra1_icon, 'mdi:pool');
});

test('editor writes only what differs from the preset', () => {
  const e = editor({ type: TYPE, preset: 'huawei' });
  assert.deepEqual(e.change('cap', '10000'), { type: TYPE, preset: 'huawei', battery_capacity: 10000 });
  assert.deepEqual(e.change('solar', 'sensor.my_pv'), { type: TYPE, preset: 'huawei', solar: 'sensor.my_pv', battery_capacity: 10000 });
});

test('the short config gives exactly the same card as the full one', () => {
  for (const preset of ['deye', 'sunsynk', 'huawei', 'fronius', 'growatt', 'victron', 'solaredge', 'solis', 'custom']) {
    const e = editor({ type: TYPE, preset });
    const out = e.change('cap', '7000');
    assert.deepEqual(e.used(out), e.used(e.full()), `preset ${preset}`);
  }
});

test('a config saved by an older editor (every option written) is trimmed without changing the card', () => {
  const e0 = editor({ type: TYPE, preset: 'sunsynk' });
  const old = { type: TYPE, ...e0.used({ preset: 'sunsynk' }), battery_capacity: 10240, grid_status: '' };
  const e = editor(old);
  const out = e.change('ssoc', '15');
  assert.deepEqual(out, { type: TYPE, preset: 'sunsynk', grid_status: '', shutdown_soc: 15, battery_capacity: 10240 });
  assert.deepEqual(e.used(out), e.used({ ...old, shutdown_soc: 15 }));
});

test('an entity cleared in the editor stays cleared', () => {
  const e = editor({ type: TYPE, preset: 'deye' });
  const out = e.change('grid_status', '');
  assert.equal(out.grid_status, '');
  assert.equal(e.used(out).grid_status, '');
});

test('switching brand writes the new preset, not a copy of its entities', () => {
  const e = editor({ type: TYPE, preset: 'deye' });
  const out = e.change('preset', 'huawei');
  assert.deepEqual(out, { type: TYPE, preset: 'huawei' });
  assert.equal(e.used(out).solar, e.PRESETS.huawei.e.solar);
  assert.equal(e.used(out).bat_polarity, 'positive');
  assert.equal(e.field('solar').value, e.PRESETS.huawei.e.solar, 'form shows the new brand');
});

test('detail level: preset applies, the form shows it, later edits keep it, own choices win', () => {
  const e = editor({ type: TYPE, preset: 'deye' });
  assert.deepEqual(e.change('detail', 'essential'), { type: TYPE, preset: 'deye', detail: 'essential' });
  assert.equal(e.field('ech').value, 'off', 'chart select follows the detail level');
  let out = e.change('cap', '10000');
  assert.equal(out.energy_chart, undefined);
  assert.equal(e.used(out).energy_chart, 'off', 'another edit must not undo the detail level');
  assert.equal(e.used(out).energy_frame, false);
  out = e.change('ech', 'bottom');
  assert.equal(out.energy_chart, 'bottom');
  assert.equal(e.used(out).energy_chart, 'bottom');
  out = e.change('detail', '');
  assert.equal(out.detail, undefined);
  assert.deepEqual(e.used(out), e.used(e.full()));
});

test('options the card does not own are kept', () => {
  const e = editor({ type: TYPE, preset: 'deye', view_layout: { column: 2 }, appliance_power: 'sensor.washer', autarky_frame: false });
  const out = e.change('cap', '10000');
  assert.equal(out.type, TYPE);
  assert.deepEqual({ ...out.view_layout }, { column: 2 });
  assert.equal(out.appliance_power, 'sensor.washer');
  assert.equal(e.used(out).extra1_power, 'sensor.washer');
  assert.equal(out.energy_frame, false, 'legacy autarky_frame carried over as energy_frame');
  assert.equal(out.autarky_frame, undefined);
});

test('an edit does not rebuild the form (keeps focus)', () => {
  const e = editor({ type: TYPE, preset: 'deye' });
  const cap = e.field('cap'), inv = e.field('inv');
  e.change('cap', '9000');
  e.change('inv', 'My inverter');
  assert.equal(e.field('cap'), cap);
  assert.equal(e.field('inv'), inv);
});

test('polarity hints in the editor match the presets', () => {
  const e = editor({ type: TYPE, preset: 'deye' });
  const hint = { negative: e.ed.querySelector('#ed-bpol option[value="negative"]').textContent, positive: e.ed.querySelector('#ed-bpol option[value="positive"]').textContent };
  for (const k of Object.keys(e.PRESETS)) {
    const brand = e.PRESETS[k].label.split(' ')[0], pol = e.PRESETS[k].bat_polarity, other = pol === 'negative' ? 'positive' : 'negative';
    assert.ok(!hint[other].includes(brand), `${brand} is listed under "${other}" but its preset is "${pol}"`);
    if (k !== 'custom') assert.ok(hint[pol].includes(brand), `${brand} is missing under "${pol}"`);
  }
  const grid = v => e.ed.querySelector(`#ed-gpol option[value="${v}"]`).textContent;
  for (const k of Object.keys(e.PRESETS)) if (k !== 'custom') assert.ok(grid(e.PRESETS[k].grid_polarity).includes(e.PRESETS[k].label.split(' ')[0]), `${k}: grid polarity hint`);
});

test('editor: option values from YAML cannot inject markup', () => {
  for (const k of ['shutdown_soc', 'battery_capacity', 'grid_threshold', 'font_size', 'mppt_scale', 'flow_size', 'inverter_name', 'extra1_name', 'solar']) {
    const e = editor({ type: TYPE, preset: 'deye', [k]: '1"><b id="pwn">x</b><i a="' });
    assert.equal(e.ed.querySelector('#pwn'), null, `markup from ${k} reached the editor`);
  }
});

// ── Energy units ─────────────────────────────────────

test('daily energy sensors in Wh / MWh are shown in kWh', () => {
  const c = mount({ ...FULL, energy_chart: 'bottom', battery_chart: 'bottom' }, ok({
    'sensor.d_sol': st(10500, 'Wh'), 'sensor.d_load': st(0.0081, 'MWh'), 'sensor.d_imp': st(1.2, 'kWh'), 'sensor.d_exp': st(3400, 'Wh'),
    'sensor.d_chg': st(4000, 'Wh'), 'sensor.d_dis': { state: '2', attributes: {} },
  }));
  assert.match(c.$('ds'), /10\.5 kWh/);
  assert.match(c.$('dl'), /8\.1 kWh/);
  assert.match(c.$('dg'), /1\.2 kWh.*3\.4 kWh/);
  assert.match(c.$('db'), /4\.0 kWh.*2\.0 kWh/);
  assert.match(c.$('cvE'), /10\.5 kWh.*8\.1 kWh.*1\.2 kWh/, 'energy chart header');
  assert.match(c.$('ckB'), /\+4\.0.*2\.0 kWh/, 'battery chart header');
  noJunk(c.text(), 'energy units');
  c.close();
});

// ── Translations ─────────────────────────────────────

test('every language has the same card texts', () => {
  const { LANG } = boot();
  const en = Object.keys(LANG.en).sort();
  for (const l of Object.keys(LANG)) assert.deepEqual(Object.keys(LANG[l]).sort(), en, `LANG.${l}`);
});

test('every entity field of the editor has a label in every language', () => {
  const { LANG, EDL, FLBL, ENTITY_FIELDS } = boot();
  const keys = Array.from(ENTITY_FIELDS, f => f.key);
  assert.deepEqual(keys.filter(k => !FLBL[k]), [], 'fields without a translatable label');
  for (const l of Object.keys(LANG)) {
    if (l === 'en') continue; // English labels are the field defaults
    assert.ok(EDL[l], `no editor labels for "${l}"`);
    const e = editor({ type: TYPE, preset: 'deye', language: l });
    for (const k of keys) {
      const txt = e.field(k).parentElement.querySelector('label').textContent;
      assert.doesNotMatch(txt, /undefined|NaN|^\s*$/, `${l}: label of ${k}`);
      assert.equal(txt, FLBL[k](EDL[l]), `${l}: label of ${k} is not the translated one`);
    }
  }
});

// ── v1.3.79 ──────────────────────────────────────────

test('editor keeps working after being detached and attached again (code editor <-> visual editor)', () => {
  const e = editor({ type: TYPE, preset: 'deye' });
  const host = e.ed.parentNode;
  e.ed.remove();
  host.appendChild(e.ed);
  e.ed.setConfig({ type: TYPE, preset: 'deye' }); // same config: the form is not rebuilt
  assert.equal(e.change('inv', 'AFTER').inverter_name, 'AFTER');
});

const dev = (v, dc, u = 'W') => ({ state: String(v), attributes: { unit_of_measurement: u, device_class: dc } });
const FOUND = {
  'sensor.inv_pv1_power': dev(1000, 'power'), 'sensor.inv_battery_power': dev(-200, 'power'),
  'sensor.inv_grid_power': dev(10, 'power'), 'sensor.inv_load_power': dev(800, 'power'), 'sensor.inv_battery_soc': dev(80, 'battery', '%'),
};

test('auto-detect replaces brand defaults that do not exist here, keeps sensors that do, never blanks a field', async () => {
  const e = editor({ type: TYPE, preset: 'deye', grid: 'sensor.my_grid' });
  let out = null;
  e.ed.addEventListener('config-changed', ev => { out = { ...ev.detail.config }; });
  e.ed.hass = { states: { ...FOUND, 'sensor.my_grid': dev(5, 'power') }, language: 'en', callWS: async () => ({ energy_sources: [] }) };
  await e.ed._autoDetect();
  assert.equal(out.solar, 'sensor.inv_pv1_power');
  assert.equal(out.battery, 'sensor.inv_battery_power');
  assert.equal(out.load, 'sensor.inv_load_power');
  assert.equal(out.soc, 'sensor.inv_battery_soc');
  assert.equal(out.grid, 'sensor.my_grid', 'an existing sensor is kept');
  // nothing to find: the preset defaults stay as they are
  const e2 = editor({ type: TYPE, preset: 'deye' });
  let out2 = null;
  e2.ed.addEventListener('config-changed', ev => { out2 = { ...ev.detail.config }; });
  await e2.ed._autoDetect();
  assert.deepEqual(out2, { type: TYPE, preset: 'deye' });
});

test('a new card starts from the sensors found in Home Assistant', () => {
  const { w, PRESETS } = boot();
  const stub = s => ({ ...w.customElements.get('xpower-flow-card').getStubConfig(s === undefined ? undefined : { states: s }) });
  assert.deepEqual(stub({}), { preset: 'deye' }, 'nothing found: as before');
  assert.deepEqual(stub(FOUND), {
    preset: 'custom', solar: 'sensor.inv_pv1_power', battery: 'sensor.inv_battery_power',
    grid: 'sensor.inv_grid_power', load: 'sensor.inv_load_power', soc: 'sensor.inv_battery_soc',
  });
  const hw = PRESETS.huawei.e;
  assert.deepEqual(stub({ ...FOUND, [hw.solar]: dev(1, 'power'), [hw.grid]: dev(1, 'power') }), { preset: 'huawei' }, 'a brand whose sensors exist wins');
});

test('no load sensor: the home is solar + grid + battery', () => {
  const cfg = { preset: 'custom', language: 'en', solar: 'sensor.solar', battery: 'sensor.bat', grid: 'sensor.grid', soc: 'sensor.soc' };
  const c = mount(cfg, ok({ 'sensor.solar': st(500), 'sensor.bat': st(200), 'sensor.grid': st(1000) }));
  assert.equal(c.$('vl'), '1.7 kW');
  assert.equal(c.$('va'), '41%', 'self-sufficiency uses the calculated load');
  c.set(ok({ 'sensor.solar': st('unavailable'), 'sensor.grid': st('unavailable') }));
  assert.equal(c.$('vl'), '--', 'nothing to calculate from');
  noJunk(c.text(), 'calculated load');
  c.close();
  const k = mount(FULL, ok({ 'sensor.load': st('unavailable') }));
  assert.equal(k.$('vl'), '--', 'a configured load sensor is never replaced');
  k.close();
});

test('numbers follow the Home Assistant number format; costs read naturally', () => {
  const cfg = { ...FULL, battery_voltage: 'sensor.bv', import_cost: 'sensor.cost' };
  const s = ok({ 'sensor.bv': st(52.34, 'V'), 'sensor.cost': st(1.234, 'EUR') });
  const c = mount(cfg, s, { hass: { locale: { language: 'en', number_format: 'decimal_comma' } } });
  assert.equal(c.$('vs'), '2,0 kW');
  assert.match(c.$('ds'), /10,5 kWh/);
  assert.equal(c.$('bv'), '52,3V');
  assert.match(c.$('dg'), /1,23 EUR/);
  c.close();
  const p = mount(cfg, s, { hass: { language: 'pt', locale: { language: 'pt', number_format: 'language' } } });
  assert.equal(p.$('vs'), '2,0 kW', '"language" format follows the locale');
  p.close();
  const d = mount(cfg, { ...s, 'sensor.cost': st(1.234, '€') });
  assert.equal(d.$('vs'), '2.0 kW');
  assert.match(d.$('dg'), /€1\.23/);
  d.close();
});

test('colors option also reaches the inverter LEDs and bar, the grid dot, the home line gradient and the charging battery', () => {
  const c = mount({ ...FULL, grid_status: 'binary_sensor.g' }, ok({ 'sensor.grid': st(400), 'binary_sensor.g': { state: 'on', attributes: {} } }));
  const at = (id, a) => c.el.shadowRoot.getElementById(id).getAttribute(a);
  assert.equal(at('led1', 'fill'), 'var(--green)');
  assert.equal(at('led3', 'fill'), 'var(--red)');
  assert.equal(at('gsd', 'fill'), 'var(--green)');
  assert.equal(at('hs0', 'stop-color'), 'var(--green)');
  assert.equal(at('hs4', 'stop-color'), 'var(--red)');
  assert.equal(at('ivbar', 'fill'), 'var(--green)', 'inverter bar: same colours as the grid dot');
  assert.equal(at('bl', 'fill'), 'var(--charge)', 'battery fill while charging');
  assert.equal(at('brt', 'fill'), 'var(--charge)', 'time to full');
  assert.match(c.el.shadowRoot.querySelector('style').textContent, /--charge:var\(--xpf-charge,#4CD964\)/, 'default charging green unchanged');
  c.close();
});

test('a slightly negative solar reading at night shows 0 W', () => {
  const c = mount(FULL, ok({ 'sensor.solar': st(-4), 'sensor.bat': st(0), 'sensor.grid': st(1500) }));
  assert.equal(c.$('vs'), '0 W');
  c.close();
});

test("a new day clears yesterday's chart data at once", () => {
  const c = mount(FULL, ok());
  c.el._hist = { solar: new Array(96).fill(500), load: [], grid: [], battery: [] };
  c.el._histT0 = 900000 * 4 * 24; // some earlier midnight
  Object.defineProperty(c.el.ownerDocument, 'hidden', { value: false, configurable: true }); // jsdom documents are hidden
  c.set(ok());
  assert.equal(c.el._hist.solar.length, 0);
  assert.equal(c.el._histT0, 0);
  c.close();
});

test('every plain label and choice of the editor is translated in every language', () => {
  const { LANG, EDK, EDX } = boot();
  for (const l of Object.keys(LANG)) {
    if (l === 'en') continue;
    assert.ok(EDX[l], `no option labels for "${l}"`);
    assert.equal(EDX[l].length, EDK.length, `EDX.${l}`);
    assert.equal(EDX[l].filter(t => !t || typeof t !== 'string').length, 0, `EDX.${l} has an empty entry`);
  }
  const txt = (e, id) => e.field(id).parentElement.querySelector('label').textContent;
  const pt = editor({ type: TYPE, preset: 'deye', language: 'pt' });
  assert.equal(txt(pt, 'theme'), 'Tema');
  assert.equal(pt.field('theme').querySelector('option[value="dark"]').textContent, 'Escuro');
  assert.equal(txt(pt, 'ex4name'), 'Consumo Extra 4 ↓: Nome');
  const en = editor({ type: TYPE, preset: 'deye', language: 'en' });
  assert.equal(txt(en, 'theme'), 'Theme');
  // no English label left behind in a translated editor (same words in both languages are skipped)
  const same = new Set(EDK.filter((k, i) => EDX.pt[i] === k));
  for (const lb of pt.ed.querySelectorAll('label')) assert.ok(!EDK.includes(lb.textContent) || same.has(lb.textContent), `untranslated label "${lb.textContent}"`);
});

test('version is the same in the card, package.json and the changelog', () => {
  const { V } = boot();
  const root = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.equal(JSON.parse(root('package.json')).version, V);
  assert.equal(JSON.parse(root('package-lock.json')).version, V);
  assert.match(root('CHANGELOG.md'), new RegExp('^## v' + V.replace(/\./g, '\\.') + '\\n'));
  if (!process.env.XPF_SRC) assert.match(src, new RegExp('\\n## v' + V.replace(/\./g, '\\.') + '\\n'), 'changelog block inside the card');
});

test('chart history is read over the websocket (compressed states) and fills the series', async () => {
  const calls = [];
  const mid = new Date(); mid.setHours(0, 0, 0, 0);
  const t1 = mid.getTime() / 1000 + 3600, t2 = t1 + 1800;
  const callWS = async m => {
    calls.push(m.type);
    if (m.type === 'history/history_during_period') {
      assert.deepEqual([m.minimal_response, m.no_attributes, m.significant_changes_only], [true, true, true]);
      return { 'sensor.solar': [{ s: '1000', lu: t1 }, { s: '2000', lu: t2 + 5, lc: t2 }], 'sensor.load': [{ s: '500', lu: t1 }] };
    }
    return {};
  };
  const callApi = async () => { calls.push('rest'); return []; };
  // Clock at 06:00: run before 01:00 (the release of v1.3.86 ran at 00:38 UTC) the points were still in the future
  const now = { t: mid.getTime() + 6 * 3600000 };
  const m = mount({ ...FULL, solar_forecast: false }, ok(), { now, hass: { callWS, callApi } });
  await m.el._loadHistory();
  assert.ok(calls.includes('history/history_during_period'));
  assert.ok(!calls.includes('rest'), 'no REST history call');
  const H = m.el._hist;
  assert.ok(H.solar && H.solar.some(v => v > 0), 'solar series filled');
  assert.ok(H.load && H.load.some(v => v > 0), 'load series filled');
  noJunk(m.text(), 'after history');
});

test('resize redraws once per frame and only when the card size changes', () => {
  const m = mount(FULL, ok());
  const w = m.el.ownerDocument.defaultView;
  let n = 0; const orig = m.el._drawSparks.bind(m.el); m.el._drawSparks = () => { n++; orig(); };
  let q = []; w.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  const cd = m.el.shadowRoot.getElementById('xcard');
  let W = 400; Object.defineProperty(cd, 'clientWidth', { get: () => W, configurable: true });
  m.el._rzK = undefined;
  m.el._size(); q = []; // phone text sizes switch on at this width: that update is not a redraw
  m.el._onRz(); m.el._onRz(); m.el._onRz();
  assert.equal(q.length, 1, 'one frame queued for a burst of resizes');
  q.shift()(0); assert.equal(n, 1);
  m.el._onRz(); q.shift()(0); assert.equal(n, 1, 'same size: no redraw');
  W = 380; m.el._onRz(); q.shift()(0); assert.equal(n, 2, 'new size: redraw');
});

// ── v1.3.86 ──────────────────────────────────────────

test('HACS installs the release file (hacs.json does not set content_in_root)', () => {
  const h = JSON.parse(readFileSync(new URL('../hacs.json', import.meta.url), 'utf8'));
  assert.equal(h.filename, 'xpower-flow-card.js');
  assert.ok(!h.content_in_root, 'content_in_root makes HACS skip the release asset and install the source from the repo root');
});

test('backup loads: the home trend arrow sits by the home value shown', () => {
  const c = mount({ ...FULL, backup_power: 'sensor.bk' }, ok({ 'sensor.bk': st(1150), 'sensor.load': st(1200) }));
  assert.equal(c.$('vl'), '50 W');
  const w = c.el._mw('50 W');
  assert.equal(c.el.shadowRoot.getElementById('al').getAttribute('transform'), 'translate(' + (434 - w / 2 - 11).toFixed(1) + ',268)');
  c.close();
});

test('daily labels: history when no daily sensor, left out with neither, -- when the sensor is unavailable', async () => {
  const cfg = { preset: 'custom', language: 'en', solar: 'sensor.solar', battery: 'sensor.bat', grid: 'sensor.grid', load: 'sensor.load', soc: 'sensor.soc', solar_forecast: false };
  const a = mount(cfg, ok());
  for (const id of ['ds', 'dl', 'dg', 'db']) assert.equal(a.$(id), '', id + ': no sensor and no history, left out');
  a.close();
  const b = mount({ ...cfg, daily_solar: 'sensor.d_sol', daily_load: 'sensor.not_here' }, ok({ 'sensor.d_sol': st('unavailable') }));
  assert.equal(b.$('ds'), '▸ --', 'sensor in HA but unavailable');
  assert.equal(b.$('dl'), '', 'sensor not in HA and no history');
  b.close();
  const mid = new Date(); mid.setHours(0, 0, 0, 0);
  const now = { t: mid.getTime() + 6 * 3600000 }, t1 = mid.getTime() / 1000 + 60;
  const hist = { 'sensor.solar': [{ s: '2000', lu: t1 }], 'sensor.load': [{ s: '1000', lu: t1 }], 'sensor.grid': [{ s: '-500', lu: t1 }], 'sensor.bat': [{ s: '-400', lu: t1 }] };
  const callWS = async m => (m.type === 'history/history_during_period' ? hist : {});
  const c = mount({ ...cfg, daily_load: 'sensor.not_here' }, ok(), { now, hass: { callWS } });
  await c.el._loadHistory();
  c.set(ok());
  assert.match(c.$('ds'), /^▸ \d+\.\d kWh$/, 'solar from history');
  assert.match(c.$('dl'), /^▸ \d+\.\d kWh$/, 'load sensor not in HA: from history');
  assert.match(c.$('dg'), /^▾ 0\.0 kWh ▴ [1-9]\d*\.\d kWh$/, 'import and export from the grid history');
  assert.match(c.$('db'), /^▾ [1-9]\d*\.\d kWh ▴ 0\.0 kWh$/, 'charge and discharge from the battery history');
  noJunk(c.text(), 'daily from history');
  c.close();
});

test('language on automatic: the card is drawn once on load, in the page language', () => {
  const { w } = boot();
  w.document.documentElement.lang = 'pt';
  const el = w.document.createElement('xpower-flow-card');
  el.setConfig({ preset: 'deye' });
  w.document.body.appendChild(el);
  const card = el.shadowRoot.getElementById('xcard');
  assert.match(el.shadowRoot.textContent, /CASA/);
  el.hass = { states: {}, themes: { darkMode: true }, language: 'pt', locale: { language: 'pt' }, callWS: async () => ({}) };
  assert.equal(el.shadowRoot.getElementById('xcard'), card, 'not drawn again when hass arrives');
});

test('idle flows: chevrons pause unless the flows are synced', () => {
  const c = mount(FULL, ok());
  assert.match(c.el.shadowRoot.querySelector('style').textContent, /:host\(:not\(\.sync\)\) \.cvg\.idle \.tr\{animation-play-state:paused\}/);
  assert.ok(!c.el.classList.contains('sync'));
  c.el.setConfig({ ...FULL, flow_speed: 'synced' });
  assert.ok(c.el.classList.contains('sync'), 'synced flows keep their phase: nothing paused');
  c.close();
});

test('animations: off stops the motion whatever the system setting', () => {
  const c = mount({ ...FULL, animations: 'off' }, ok());
  assert.ok(c.el.classList.contains('rm'));
  c.el._tween('vs', 3000, v => c.el._fmt(v));
  assert.equal(c.$('vs'), '3.0 kW', 'value set at once, no count-up');
  assert.deepEqual(Object.keys(c.el._twq), []);
  c.el.setConfig({ ...FULL, animations: 'always' });
  assert.ok(!c.el.classList.contains('rm'));
  c.close();
  const e = editor({ type: TYPE, preset: 'deye', animations: 'off' });
  assert.equal(e.field('anim').value, 'off');
  assert.equal(e.change('anim', 'auto').animations, undefined, 'auto is the default, not written');
});

test('power just under 1 kW reads 1.0 kW once rounded', () => {
  const c = mount(FULL, ok());
  assert.equal(c.el._fmt(999.6), '1.0 kW');
  assert.equal(c.el._fmt(999.4), '999 W');
  c.close();
});

test('EV on the grid side: grid icon and value stay lit when the EV draws only from the grid', () => {
  const c = mount({ ...FULL, ev_power: 'sensor.ev', ev_position: 'upstream_bus' }, ok({ 'sensor.grid': st(0), 'sensor.ev': st(7400) }));
  const sr = c.el.shadowRoot;
  assert.equal(c.$('vg'), '7.4 kW');
  assert.equal(sr.getElementById('vg').style.opacity, '1');
  assert.equal(sr.getElementById('gridIcon').style.opacity, '1');
  c.close();
});

const histMount = async (config, series, states = ok()) => {
  const mid = new Date(); mid.setHours(0, 0, 0, 0);
  const t = h => mid.getTime() / 1000 + h * 3600;
  const callWS = async m => m.type === 'history/history_during_period' ? series(t) : {};
  const m = mount({ ...config, solar_forecast: false }, states, { now: { t: mid.getTime() + 6 * 3600000 }, hass: { callWS } });
  await m.el._loadHistory();
  return m;
};

test('chart history: negative solar standby readings count as zero, not as production', async () => {
  const m = await histMount(FULL, t => ({ 'sensor.solar': [{ s: '-8', lu: t(1) }], 'sensor.load': [{ s: '300', lu: t(1) }] }));
  assert.ok(m.el._hist.solar.every(v => v === null || v === 0));
  m.close();
});

test('chart history: a later MPPT2 / MPPT3 still counts while MPPT1 has no data yet', async () => {
  const m = await histMount({ ...FULL, solar2: 'sensor.solar2' }, t => ({ 'sensor.solar': [{ s: '500', lu: t(3) }], 'sensor.solar2': [{ s: '800', lu: t(1) }] }), ok({ 'sensor.solar2': st(800) }));
  assert.ok(Math.abs(m.el._hist.solar[6] - 800) < 1, 'slot at 01:30 has MPPT2');
  m.close();
});

test('chart header: a daily sensor in HA but unavailable shows -- even with history', async () => {
  const m = await histMount(FULL, t => ({ 'sensor.solar': [{ s: '2000', lu: t(1) }] }), ok({ 'sensor.d_sol': { state: 'unavailable', attributes: {} } }));
  m.el._chHead();
  const L = m.el._lang;
  assert.ok(m.el.shadowRoot.getElementById('cvE').textContent.includes('☀ ' + L.unavailable));
  m.close();
});

test('chart history: no load sensor, a separate charger is taken off the home like the live value', async () => {
  const cfg = { ...FULL, load: '', charger_ac_power: 'sensor.chg', charger_in_battery: false };
  const m = await histMount(cfg, t => ({ 'sensor.solar': [{ s: '3000', lu: t(1) }], 'sensor.grid': [{ s: '0', lu: t(1) }], 'sensor.bat': [{ s: '-1000', lu: t(1) }], 'sensor.chg': [{ s: '500', lu: t(1) }] }), ok({ 'sensor.solar': st(3000), 'sensor.bat': st(-1000), 'sensor.chg': st(500) }));
  // battery reading without the charger: 3000 solar - 1000 into the battery - 500 drawn by the charger = 1500, as the live value
  assert.equal(m.$('vl'), '1.5 kW');
  assert.ok(Math.abs(m.el._hist.load[6] - 1500) < 1);
  m.close();
});

test('chart legend choices are kept per card', () => {
  const a = mount(FULL, ok()), b = mount({ ...FULL, solar: 'sensor.solar_b' }, ok({ 'sensor.solar_b': st(100) }));
  assert.notEqual(a.el._chOffK(), b.el._chOffK());
  a.close(); b.close();
});

// ── v1.3.88 ──────────────────────────────────────────

const el$ = (c, id) => c.el.shadowRoot.getElementById(id);

test('sections view: the card gives no row count, so its cell follows its height', () => {
  for (const cfg of [{}, { compact: true }, { show_solar: false }, { energy_chart: 'off' }, { battery_chart: 'bottom' }]) {
    const c = mount({ ...FULL, ...cfg }, ok());
    const g = c.el.getGridOptions();
    assert.ok(!('rows' in g), JSON.stringify(cfg));
    assert.equal(g.columns, 12);
    c.close();
  }
});

test('Huawei preset: a positive meter reading is export', () => {
  const s = m => ({ 'sensor.inverter_input_power': st(5000), 'sensor.battery_charge_discharge_power': st(0), 'sensor.battery_state_of_capacity': st(100, '%'), 'sensor.power_meter_active_power': st(m), 'sensor.house_consumption_power': st(1000) });
  const c = mount({ preset: 'huawei', language: 'en' }, s(4000));
  assert.equal(el$(c, 'fg').getAttribute('class'), 'fa fL', 'inverter to grid');
  assert.equal(el$(c, 'led3').getAttribute('class'), null, 'no grid import LED');
  c.set(s(-900));
  assert.equal(el$(c, 'fg').getAttribute('class'), 'fa fr', 'grid to inverter');
  c.close();
});

test('Fronius preset: positive battery power is discharge, negative load is consumption', () => {
  const c = mount({ preset: 'fronius', language: 'en' }, { 'sensor.fronius_power_photovoltaics': st(0), 'sensor.fronius_power_battery': st(1500), 'sensor.fronius_battery_soc': st(60, '%'), 'sensor.fronius_power_grid': st(0), 'sensor.fronius_power_load': st(-1500) });
  assert.equal(el$(c, 'fb').getAttribute('class'), 'fa fu', 'battery to inverter');
  assert.equal(c.$('vl'), '1.5 kW');
  assert.equal(c.$('va'), '100%', 'home covered by the battery');
  assert.equal(el$(c, 'loadIcon').style.opacity, '1');
  assert.ok(!el$(c, 'cfh').classList.contains('idle'), 'flow to the home');
  c.close();
});

test('Huawei and Fronius presets: a card with its own sensor and no polarity keeps the sign it had', () => {
  const s = { 'sensor.my_meter': st(900), 'sensor.my_bat': st(900) };
  const pol = cfg => { const c = mount({ language: 'en', ...cfg }, s); const r = [c.el._c.grid_polarity, c.el._c.bat_polarity]; c.close(); return r; };
  assert.deepEqual(pol({ preset: 'huawei' }), ['negative', 'positive']);
  assert.deepEqual(pol({ preset: 'huawei', grid: 'sensor.power_meter_active_power' }), ['negative', 'positive'], 'the sensor of the preset, written out');
  assert.deepEqual(pol({ preset: 'huawei', grid: 'sensor.my_meter' }), ['positive', 'positive']);
  assert.deepEqual(pol({ preset: 'huawei', grid: 'sensor.my_meter', grid_polarity: 'negative' }), ['negative', 'positive']);
  assert.deepEqual(pol({ preset: 'fronius' }), ['positive', 'negative']);
  assert.deepEqual(pol({ preset: 'fronius', battery: 'sensor.my_bat' }), ['positive', 'positive']);
  assert.deepEqual(pol({ preset: 'solaredge', grid: 'sensor.my_meter' }), ['negative', 'positive'], 'other presets as before');
});

test('editor: with an own sensor in the Huawei preset the polarity on screen is written to the config', () => {
  const e = editor({ type: TYPE, preset: 'huawei' });
  assert.equal(e.ed.querySelector('#ed-gpol').value, 'negative');
  const cfg = e.change('grid', 'sensor.my_meter');
  assert.equal(cfg.grid, 'sensor.my_meter');
  assert.equal(cfg.grid_polarity, 'negative', 'the card would take positive without it');
  const old = editor({ type: TYPE, preset: 'huawei', grid: 'sensor.my_meter' });
  assert.equal(old.ed.querySelector('#ed-gpol').value, 'positive', 'shows what the card uses');
});

test('SolarEdge preset: the home is the inverter output plus the grid; an own load sensor wins', async () => {
  const s = { 'sensor.solaredge_dc_power': st(5000), 'sensor.solaredge_ac_power': st(4900), 'sensor.solaredge_m1_ac_power': st(4000), 'sensor.my_home': st(870) };
  const c = mount({ preset: 'solaredge', language: 'en' }, s);
  assert.equal(c.$('vl'), '900 W', '4900 out of the inverter, 4000 of them exported');
  c.set({ ...s, 'sensor.solaredge_ac_power': st('unavailable') });
  assert.equal(c.$('vl'), '1.0 kW', 'without it: solar + grid + battery');
  c.close();
  const own = mount({ preset: 'solaredge', language: 'en', load: 'sensor.my_home' }, s);
  assert.equal(own.$('vl'), '870 W');
  own.close();
  const h = await histMount({ preset: 'solaredge', language: 'en' }, t => ({ 'sensor.solaredge_dc_power': [{ s: '5000', lu: t(1) }], 'sensor.solaredge_ac_power': [{ s: '4900', lu: t(1) }], 'sensor.solaredge_m1_ac_power': [{ s: '4000', lu: t(1) }] }), s);
  assert.ok(Math.abs(h.el._hist.load[8] - 900) < 1, 'same in the chart');
  h.close();
});

test('count-up: an update of another sensor lets it finish, a new target carries on from the number shown', () => {
  const c = mount(FULL, ok());
  const f = v => String(Math.round(v)), e = c.el;
  e._tween('vs', 3000, f);
  const q = e._twq.vs;
  e._twStep(q.t0 + 300);
  const shown = +c.$('vs');
  assert.ok(shown > 2500 && shown < 3000, 'half way: ' + shown);
  e._tween('vs', 3000, f);
  assert.equal(e._twq.vs, q, 'same target: not started again');
  e._tween('vs', 1000, f);
  assert.equal(Math.round(e._twq.vs.from), shown, 'new target: from the number on screen');
  c.close();
});

test('trend arrows: flat at first, then the last change of their own value', () => {
  const c = mount(FULL, ok());
  const d = () => el$(c, 'as').firstElementChild.children[0].getAttribute('d');
  const flat = d();
  assert.equal(el$(c, 'al').firstElementChild.children[0].getAttribute('d'), flat, 'nothing to compare with on load');
  c.set(ok({ 'sensor.solar': st(2600) }));
  const up = d();
  assert.notEqual(up, flat);
  c.set(ok({ 'sensor.solar': st(2600), 'sensor.load': st(900) }));
  assert.equal(d(), up, 'another sensor changed: stays');
  c.set(ok({ 'sensor.solar': st(2602) }));
  assert.equal(d(), flat, 'its own value barely moved');
  c.set(ok({ 'sensor.solar': st(1000) }));
  assert.ok(d() !== up && d() !== flat, 'down');
  c.close();
});

test('battery level stays readable when the battery is idle', () => {
  const c = mount(FULL, ok({ 'sensor.bat': st(0) }));
  assert.equal(el$(c, 'batIcon').style.opacity, '1');
  assert.equal(el$(c, 'vb').style.opacity, '0.25', 'only the power is dimmed');
  c.close();
});

test('grid export uses the export colour of the chart; colors.export sets it', () => {
  const c = mount({ ...FULL, colors: { export: '#0af' } }, ok({ 'sensor.grid': st(-900) }));
  assert.equal(el$(c, 'vg').style.fill, 'var(--grid)');
  assert.equal(el$(c, 'gridIcon').style.getPropertyValue('--red'), 'var(--grid)');
  assert.equal(c.el.style.getPropertyValue('--xpf-grid'), '#0af');
  c.set(ok({ 'sensor.grid': st(900) }));
  assert.equal(el$(c, 'vg').style.fill, 'var(--red)');
  assert.equal(el$(c, 'gridIcon').style.getPropertyValue('--red'), '');
  c.close();
});

test('node glow follows the power and can be turned off', () => {
  const c = mount(FULL, ok({ 'sensor.grid': st(0), 'sensor.bat': st(600) }));
  const o = id => +el$(c, id).style.opacity;
  assert.ok(o('gwS') > o('gwB') && o('gwB') > 0, 'solar 2000 W, battery 600 W');
  assert.equal(o('gwG'), 0, 'nothing from the grid');
  assert.equal(el$(c, 'gwB').getAttribute('fill'), 'url(#glB)');
  c.set(ok({ 'sensor.bat': st(-600) }));
  assert.equal(el$(c, 'gwB').getAttribute('fill'), 'url(#glC)', 'charging colour');
  c.close();
  const off = mount({ ...FULL, glow: false }, ok());
  assert.equal(el$(off, 'bk'), null);
  assert.deepEqual(off.errors, []);
  off.close();
  const e = editor({ type: TYPE, preset: 'deye' });
  assert.equal(e.change('glow', 'false').glow, false);
});

test('flows are strips moved by transform: one box per straight stretch, idle ones hidden', () => {
  const c = mount({ ...FULL, extra1_power: 'sensor.x1', flow_density: 'full' }, ok({ 'sensor.x1': st(300) }));
  assert.equal(c.el.shadowRoot.querySelectorAll('#cfs .sg').length, 1);
  assert.equal(c.el.shadowRoot.querySelectorAll('#cfex1 .sg').length, 2, 'a corner: two boxes');
  assert.equal(c.el.shadowRoot.querySelector('#main .cv'), null, 'nothing animated inside the diagram');
  const cs = c.el._cvs(el$(c, 'cfs'));
  assert.ok(cs.length >= 2 && cs.every(a => a.length === 2), 'every chevron twice: the strip is two paths long');
  assert.ok(el$(c, 'cfg').classList.contains('idle'), 'no grid power');
  assert.ok(!el$(c, 'cfs').classList.contains('idle'));
  assert.doesNotMatch(c.el.shadowRoot.querySelector('style').textContent, /offset-path|offset-distance/);
  c.close();
  const comet = mount({ ...FULL, flow_style: 'comet' }, ok());
  assert.equal(comet.el.shadowRoot.querySelector('.cvg'), null);
  comet.close();
});

test('grid energy with costs goes on two lines', () => {
  const s = ok({ 'sensor.ic': st(2.13, 'EUR'), 'sensor.ec': st(1.2, 'EUR') });
  const c = mount({ ...FULL, import_cost: 'sensor.ic', export_cost: 'sensor.ec' }, s);
  assert.equal(c.$('dg'), '▾ 1.2 kWh · 2.13 EUR');
  assert.equal(c.$('dg2'), '▴ 3.4 kWh · 1.20 EUR');
  c.close();
  const d = mount(FULL, ok());
  assert.equal(d.$('dg'), '▾ 1.2 kWh ▴ 3.4 kWh', 'one line without costs');
  assert.equal(d.$('dg2'), '');
  d.close();
});

test('long names of extra consumers are shrunk to their room', () => {
  const c = mount({ ...FULL, extra1_power: 'sensor.x1', extra1_name: 'A very long name for a dehumidifier', extra3_power: 'sensor.x1', extra3_name: 'Dehumidifier' }, ok({ 'sensor.x1': st(300) }));
  assert.ok(parseFloat(el$(c, 'ex1lbl').style.fontSize) < 10);
  assert.equal(el$(c, 'ex3lbl').style.textAnchor, 'end', 'at the edge of the card it grows inwards');
  c.close();
});

test('chart: room for a two-digit scale, both charts share the margin', () => {
  const c = mount({ ...FULL, energy_chart: 'bottom', battery_chart: 'bottom', solar_forecast: false }, ok());
  const ser = v => Array.from({ length: 96 }, (_, k) => (k < 60 ? v : null));
  const draw = v => { c.el._hist = { solar: ser(v), load: ser(800), grid: null, bat: null, soc: ser(50) }; c.el._drawSparks(); return el$(c, 'cgE').innerHTML; };
  draw(2000);
  const small = c.el._cgE.L0;
  assert.match(draw(13400), />15 kW</);
  assert.ok(c.el._cgE.L0 > small, 'wider margin');
  assert.equal(c.el._cgB.L0, c.el._cgE.L0);
  c.close();
});

test('chart header: when it does not fit the title goes first, then the text shrinks', () => {
  const c = mount({ ...FULL, energy_chart: 'bottom' }, ok());
  const v = el$(c, 'cvE'), box = v.parentElement;
  let room = 300, need = 250;
  Object.defineProperty(v, 'clientWidth', { get: () => room + (box.classList.contains('tt') ? 30 : 0) });
  Object.defineProperty(v, 'scrollWidth', { get: () => Math.max(need, v.clientWidth) });
  const fit = (r, n) => { room = r; need = n; v._h = null; c.el._chHead(); return [box.classList.contains('tt'), v.style.fontSize !== '']; };
  assert.deepEqual(fit(300, 250), [false, false], 'fits as it is');
  assert.deepEqual(fit(300, 320), [true, false], 'fits without the title');
  assert.deepEqual(fit(300, 400), [true, true]);
  assert.deepEqual(fit(420, 400), [false, false], 'back to normal when there is room again');
  c.close();
});

test('chart: the forecast is drawn as a curve through the hours', async () => {
  const mid = new Date(); mid.setHours(0, 0, 0, 0);
  const wh = {}; for (let h = 9; h < 17; h++) wh[new Date(mid.getTime() + h * 3600000).toISOString()] = 500 * (4 - Math.abs(12.5 - h));
  const callWS = async m => m.type === 'energy/solar_forecast' ? { e1: { wh_hours: wh } } : {};
  const c = mount({ ...FULL, energy_chart: 'bottom' }, ok(), { now: { t: mid.getTime() + 12 * 3600000 }, hass: { callWS } });
  await c.el._loadHistory();
  assert.equal(c.el._fcp.length, 10, '8 hours with sun plus the two ends');
  assert.match(el$(c, 'cgE').innerHTML, /stroke:var\(--fc\)/);
  c.close();
});

test('chart history: 5-minute statistics first, history only for what they lack', async () => {
  const mid = new Date(); mid.setHours(0, 0, 0, 0);
  const m0 = mid.getTime(), end = m0 + 6 * 3600000 - 240000, calls = [];
  const rows = v => Array.from({ length: 71 }, (_, i) => ({ start: m0 + i * 300000, end: m0 + (i + 1) * 300000, mean: v }));
  const callWS = async m => {
    calls.push(m);
    if (m.type === 'recorder/statistics_during_period') return { 'sensor.solar': rows(2000), 'sensor.bat': rows(-500), 'sensor.grid': rows(0), 'sensor.soc': rows(60) };
    if (m.type === 'history/history_during_period') return m.entity_ids.includes('sensor.load') ? { 'sensor.load': [{ s: '700', lu: m0 / 1000 + 10 }] } : { 'sensor.solar': [{ s: '3000', lu: Date.parse(m.start_time) / 1000 }] };
    return {};
  };
  const c = mount({ ...FULL, solar_forecast: false }, ok(), { now: { t: end + 60000 }, hass: { callWS } });
  await c.el._loadHistory();
  const st0 = calls.find(m => m.type === 'recorder/statistics_during_period');
  assert.equal(st0.period, '5minute');
  assert.deepEqual([...st0.types], ['mean']);
  const hist = calls.filter(m => m.type === 'history/history_during_period');
  assert.equal(hist.length, 2);
  const tail = hist.find(m => m.entity_ids.includes('sensor.solar')), whole = hist.find(m => m.entity_ids.includes('sensor.load'));
  assert.equal(Date.parse(tail.start_time), m0 + 71 * 300000, 'from the end of the last average');
  assert.ok(!tail.entity_ids.includes('sensor.load'));
  assert.deepEqual([...whole.entity_ids], ['sensor.load'], 'no statistics: the whole day');
  assert.equal(Date.parse(whole.start_time), m0);
  const H = c.el._hist;
  assert.ok(Math.abs(H.solar[8] - 2000) < 1 && Math.abs(H.bat[8] + 500) < 1 && Math.abs(H.soc[8] - 60) < 1 && Math.abs(H.load[8] - 700) < 1);
  // next refresh: only new states, no statistics
  calls.length = 0;
  await c.el._loadHistory();
  assert.deepEqual(calls.map(m => m.type), ['history/history_during_period']);
  c.close();
});

test('chart history: an error is tried again after 30 s, then less and less often', async () => {
  const now = { t: Date.now() };
  let fail = true;
  const callWS = async m => { if (fail && m.type === 'history/history_during_period') throw new Error('unknown_command'); return {}; };
  const c = mount({ ...FULL, solar_forecast: false }, ok(), { now, hass: { callWS } });
  c.el.ownerDocument.defaultView.console.warn = () => {};
  const wait = () => Math.round((c.el._histLastLoad + 300000 - now.t) / 1000);
  c.el._histErr = 0;
  await c.el._loadHistory(); assert.equal(wait(), 30);
  await c.el._loadHistory(); assert.equal(wait(), 60);
  for (let i = 0; i < 5; i++) await c.el._loadHistory();
  assert.equal(wait(), 300);
  fail = false;
  await c.el._loadHistory();
  assert.equal(c.el._histErr, 0);
  c.close();
});

test('editor: fields wrap instead of being squeezed into one row', () => {
  const e = editor({ type: TYPE, preset: 'deye' });
  assert.match(e.ed.querySelector('style').textContent, /\.row\{display:flex;flex-wrap:wrap/);
});

test('editor: entity fields suggest matching sensors', () => {
  const e = editor({ type: TYPE, preset: 'deye' });
  e.ed.hass = { states: {}, language: 'en' };
  const { w } = boot();
  const ed = w.document.createElement('xpower-flow-card-editor');
  w.document.body.appendChild(ed);
  ed.setConfig({ type: TYPE, preset: 'deye', language: 'en' });
  const S = (u, x) => ({ state: '1', attributes: { unit_of_measurement: u, friendly_name: 'N "x"', ...x } });
  ed.hass = { states: { 'sensor.pv': S('W'), 'sensor.pv_kw': S('kW'), 'sensor.day': S('kWh'), 'sensor.soc': S('%'), 'number.reserve': S('%'), 'sensor.volt': S('V'), 'sensor.price': S('€/kWh'), 'sensor.cost': S('EUR'), 'binary_sensor.grid': S(), 'sun.sun': S(), 'weather.home': S(), 'light.x': S() }, language: 'en' };
  const opts = k => { const i = ed.querySelector('#ed-' + k), l = ed.querySelector('datalist#' + i.getAttribute('list')); return l ? [...l.querySelectorAll('option')].map(o => o.value) : []; };
  assert.deepEqual(opts('solar'), ['sensor.pv', 'sensor.pv_kw']);
  assert.deepEqual(opts('daily_solar'), ['sensor.day']);
  assert.deepEqual(opts('reserve_entity'), ['number.reserve', 'sensor.soc']);
  assert.deepEqual(opts('battery_voltage'), ['sensor.volt']);
  assert.deepEqual(opts('price_sensor'), ['sensor.price']);
  assert.deepEqual(opts('import_cost'), ['sensor.cost']);
  assert.deepEqual(opts('grid_status'), ['binary_sensor.grid']);
  assert.deepEqual(opts('sun_entity'), ['sun.sun']);
  assert.deepEqual(opts('weather_entity'), ['weather.home']);
  assert.equal(ed.querySelectorAll('[id="x"]').length, 0);
});

// ── v1.3.89 ──────────────────────────────────────────

const AMPS = { battery_voltage: 'sensor.bv', battery_current: 'sensor.ba', battery_cycles: 'sensor.cy', battery_temperature: 'sensor.bt', grid_voltage: 'sensor.gv', frequency: 'sensor.hz', grid_current: 'sensor.ga', pv_voltage: 'sensor.v1', pv_current: 'sensor.a1' };
const amps = over => ok({ 'sensor.bv': st(52.1, 'V'), 'sensor.ba': st(-14.23, 'A'), 'sensor.cy': st(312.4, ''), 'sensor.bt': st(24, '°C'), 'sensor.gv': st(230, 'V'), 'sensor.hz': st(50, 'Hz'), 'sensor.ga': st(8400, 'mA'), 'sensor.v1': st(380, 'V'), 'sensor.a1': st(114.6, 'A'), ...over });

test('currents and battery cycles are shown next to the voltage and temperature (#68)', () => {
  const c = mount({ ...FULL, ...AMPS }, amps());
  assert.equal(c.$('bv'), '52.1V · 14.2A');
  assert.equal(c.$('bt'), '24°C · 312 cycles');
  assert.equal(c.$('bcy'), '');
  assert.equal(c.$('gv'), '230V · 50.0Hz · 8.4A', 'mA is converted');
  assert.equal(c.$('pv'), '380V · 115A', 'no decimals from 100 A');
  c.set(amps({ 'sensor.bv': st('unavailable'), 'sensor.ba': st('unknown'), 'sensor.cy': st('unavailable'), 'sensor.ga': st('unavailable'), 'sensor.v1': st('unavailable') }));
  assert.equal(c.$('bv'), '');
  assert.equal(c.$('bt'), '24°C');
  assert.equal(c.$('gv'), '230V · 50.0Hz');
  assert.equal(c.$('pv'), '115A', 'current without a voltage');
  noJunk(c.text(), 'currents');
  assert.deepEqual(c.errors, []);
  c.close();
});

test('without the new sensors the texts are as before', () => {
  const { battery_current, battery_cycles, grid_current, pv_current, ...old } = AMPS;
  const c = mount({ ...FULL, ...old }, amps());
  assert.deepEqual(['bv', 'bt', 'bcy', 'gv', 'pv'].map(c.$), ['52.1V', '24°C', '', '230V · 50.0Hz', '380V']);
  c.close();
});

test('battery cycles take their own line when an EV is next to the battery', () => {
  const c = mount({ ...FULL, ...AMPS, ev_power: 'sensor.load' }, amps());
  assert.equal(c.$('bt'), '24°C');
  assert.equal(c.$('bcy'), '312 cycles');
  c.set(amps({ 'sensor.bt': st('unavailable') }));
  assert.equal(c.$('bt'), '312 cycles');
  assert.equal(c.$('bcy'), '');
  c.close();
});

test('MPPT list: rows with a current make room before the sun ring', () => {
  const two = { ...FULL, ...AMPS, solar2: 'sensor.solar', pv_voltage2: 'sensor.v1', pv_current2: 'sensor.a1' };
  const c = mount(two, amps());
  assert.equal(c.$('mv2'), '380V · 115A');
  assert.match(c.el.shadowRoot.getElementById('mp1').getAttribute('transform'), /^translate\(-\d/);
  c.close();
  const p = mount({ ...two, pv_current: '', pv_current2: '' }, amps());
  assert.equal(p.$('mv2'), '380V');
  assert.match(p.el.shadowRoot.getElementById('mp1').getAttribute('transform'), /^translate\(0,/);
  p.close();
});

test('editor: current and cycle fields suggest matching sensors', () => {
  const { w } = boot();
  const ed = w.document.createElement('xpower-flow-card-editor');
  w.document.body.appendChild(ed);
  ed.setConfig({ type: TYPE, preset: 'deye', language: 'en' });
  ed.hass = { states: { 'sensor.amp': st(1, 'A'), 'sensor.battery_cycles': st(1, ''), 'sensor.w': st(1, 'W') }, language: 'en' };
  const opts = k => [...ed.querySelectorAll('datalist#' + ed.querySelector('#ed-' + k).getAttribute('list') + ' option')].map(o => o.value);
  assert.deepEqual(opts('pv_current2'), ['sensor.amp']);
  assert.deepEqual(opts('battery_cycles'), ['sensor.battery_cycles']);
});
