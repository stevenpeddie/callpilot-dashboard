const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const ts = require('typescript');
const read = (file) => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
function load(file) {
  const module_ = { exports: {} };
  vm.runInNewContext(ts.transpileModule(read(file), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { module: module_, exports: module_.exports, require: () => ({ createContext: () => ({}), useContext: () => undefined }) });
  return module_.exports;
}
const J = '/dashboard/ai-jigsaw';

test('every lane is in the left menu and opens only for people ticked for it', () => {
  const menu = read('components/sidebar.tsx');
  const { canOpenPage } = load('services/member-access.ts');
  for (const [page, area] of [['sales-lane', 'sales-lane'], ['tender-lane', 'tender-lane'], ['timesheet-lane', 'timesheets'], ['availability-agent', 'sales-lane']]) {
    assert.ok(menu.includes(`${J}/${page}'`), page);
    assert.equal(canOpenPage({ limited: true, areas: [area] }, `${J}/${page}`), true, page);
    assert.equal(canOpenPage({ limited: true, areas: ['voip'] }, `${J}/${page}`), false, page);
  }
});
test('Debbie and Deborah get Phone and Timesheet Lane but not the sales pages', () => {
  const { staffTiles } = load('components/jigsaw/staff-home.tsx');
  const names = Array.from(staffTiles(['voip', 'timesheets']), (tile) => tile.name);
  assert.ok(names.includes('Phone') && names.includes('Timesheet Lane'));
  assert.ok(!names.includes('Sales Lane') && !names.includes('Availability Agent') && !names.includes('Financials'));
});
test('deleting the main number names its replacement', () => {
  const { nextMain } = load('components/jigsaw/business-numbers.tsx');
  const rows = [{ uid: 'a', number: '+441', is_main: true }, { uid: 'c', number: '+443' }, { uid: 'b', number: '+442', is_active: false }];
  assert.equal(nextMain(rows, rows[0]).uid, 'c');
  assert.equal(nextMain(rows, rows[1]), undefined);
  assert.equal(nextMain([rows[0]], rows[0]), undefined);
});
