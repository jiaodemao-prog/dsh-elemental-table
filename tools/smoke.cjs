// Offline smoke test: loads client.js with a stub module loader and checks that
// the browser half registers the sidebar entry and the main panel.
const fs = require('node:fs');
const path = require('node:path');

const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
const code = fs.readFileSync(path.join(__dirname, '..', 'client.js'), 'utf8');

let mod = null;
global.window = { __ModuleLoader__: { load(entry) { mod = entry; } } };
// eslint-disable-next-line no-new-func
new Function('window', code)(global.window);

if (!mod) throw new Error('client.js did not call __ModuleLoader__.load');
if (mod.id !== pkg.name) throw new Error(`module id ${mod.id} does not match the package name ${pkg.name}`);

const React = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  useRef: () => ({ current: null }),
  useState: (v) => [v, () => {}],
  useEffect: () => {},
};
const requireStub = (name) => {
  if (name === 'react') return React;
  throw new Error('unexpected require: ' + name);
};

const plugin = mod.factory(requireStub);
if (!Array.isArray(plugin.inject) || !plugin.inject.includes('slots')) throw new Error('plugin does not inject slots');

const registered = [];
let disposed = false;
function makeSlots() {
  return {
    inject(key, cb) { const out = cb(); registered.push({ key, ...out }); return function () {}; },
    register(options, component) {
      if (!options || !options.name) throw new Error('register without name');
      return { options, component };
    },
  };
}
const slots = makeSlots();
const ctx = {
  slots,
  // The composer seat is mounted through a child plugin so the sidebar switch can unmount it.
  plugin(plugin) {
    if (!plugin || typeof plugin.apply !== 'function') throw new Error('child plugin without apply');
    plugin.apply({ slots: makeSlots() });
    return { dispose() { disposed = true; } };
  },
  inject(deps, cb) {
    if (deps.indexOf('modelDirectories') >= 0) cb({ modelDirectories: {} });
    if (deps.indexOf('sessions') >= 0) cb({ sessions: {} });
  },
};

plugin.apply(ctx);

const byName = new Map(registered.map((r) => [r.options.name, r]));
const sidebar = byName.get('sidebar.panellist');
const main = byName.get('main');
if (!sidebar) throw new Error('sidebar.panellist was not registered');
if (!main) throw new Error('main panel was not registered');
if (sidebar.options.id !== 'elemental-table') throw new Error('sidebar id mismatch: ' + sidebar.options.id);
if (typeof sidebar.options.label !== 'function') throw new Error('sidebar label must be a thunk');
if (!sidebar.options.label().length) throw new Error('sidebar label thunk returned empty text');
if (main.options.key !== 'elemental-table') throw new Error('main key mismatch: ' + main.options.key);
if (typeof sidebar.component !== 'function') throw new Error('sidebar icon component missing');
if (typeof main.component !== 'function') throw new Error('page component missing');

// Icon must render without throwing.
const icon = sidebar.component({ size: 16, active: false });
if (!icon || !icon.type) throw new Error('icon component returned nothing');

console.log('SMOKE OK');
console.log('  sidebar entry:', sidebar.options.id, '| order', sidebar.options.order, '| label', JSON.stringify(sidebar.options.label()));
console.log('  main panel key:', main.options.key);
console.log('  registered slots:', registered.map((r) => r.options.name).join(', '));
if (registered.some((r) => r.options.name === 'conversation.input.model')) {
  console.log('  composer seat: mounted through the child plugin');
} else {
  console.log('  composer seat: not mounted (switch off)');
}
