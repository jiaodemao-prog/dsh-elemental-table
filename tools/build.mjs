// Builds client.js from src/page.template.js + src/core.js + the data files.
// The data markers mirror the original prototype build (tools/build.py):
//   __ELEMENTS__ / __COMPOUNDS__ / __CATALOG__
// The module id must equal the package name, so __PKG_NAME__ comes from package.json.
// Usage: node tools/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const here = dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const root = join(here, '..');
const read = (p) => readFileSync(join(root, 'src', p), 'utf8');
const json = (p) => JSON.stringify(JSON.parse(read(p)));

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const template = read('page.template.js');
const core = read('core.js');
const elements = json('elements.json');
const compounds = json('compounds.json');
const catalog = json('catalog.json');

const required = [
  ['page.template.js', template, ['/*__CORE__*/', '__CATALOG__', '__PKG_NAME__']],
  ['core.js', core, ['__ELEMENTS__', '__COMPOUNDS__', '__CATALOG__']],
];
for (const [file, text, markers] of required) {
  for (const marker of markers) {
    if (!text.includes(marker)) throw new Error(`${file} is missing the marker ${marker}`);
  }
}
if (!pkg.name || typeof pkg.name !== 'string') throw new Error('package.json has no name');

const coreFilled = core
  .replace('__ELEMENTS__', elements)
  .replace('__COMPOUNDS__', compounds)
  .replace('__CATALOG__', catalog);

const out = template
  .replace('__CATALOG__', catalog)
  .replace('__PKG_NAME__', pkg.name)
  .replace('/*__CORE__*/', coreFilled);

const leftovers = out.match(/__[A-Z][A-Z0-9_]{2,}__/g);
if (leftovers) throw new Error('unreplaced markers: ' + [...new Set(leftovers)].join(', '));
if (!out.includes('__ElementalCore')) throw new Error('core does not export __ElementalCore');
if (!out.includes(`id: '${pkg.name}'`)) throw new Error('module id does not match the package name ' + pkg.name);

writeFileSync(join(root, 'client.js'), out, 'utf8');
console.log('client.js written:', out.length, 'chars |', pkg.name, '|',
  JSON.parse(read('catalog.json')).models.length, 'models |',
  JSON.parse(read('elements.json')).length, 'elements |',
  Object.keys(JSON.parse(read('compounds.json'))).length, 'compound keys');
