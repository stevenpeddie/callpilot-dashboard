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

test('Timesheet Lane is in the left menu, Sales Agents is not, and every lane opens only for people ticked for it', () => {
  const menu = read('components/sidebar.tsx');
  const { canOpenPage } = load('services/member-access.ts');
  for (const [page, area] of [['sales-lane', 'sales-lane'], ['tender-lane', 'tender-lane'], ['timesheet-lane', 'timesheets']]) {
    assert.equal(menu.includes(`href: '${J}/${page}'`), page === 'timesheet-lane', page);
    assert.equal(canOpenPage({ limited: true, areas: [area] }, `${J}/${page}`), true, page);
    assert.equal(canOpenPage({ limited: true, areas: ['voip'] }, `${J}/${page}`), false, page);
  }
});
test('the lanes sit inside their dropdowns', () => {
  const menu = read('components/sidebar.tsx');
  const group = (name) => { const start = menu.indexOf(`label: '${name}'`); return Array.from(menu.slice(start, menu.indexOf('] }', start)).matchAll(/\{ label: '([^']+)'/g), (match) => match[1]); };
  assert.ok(!menu.includes("label: 'Sales Agents'"));
  assert.deepEqual(group('Financials'), ['Timesheet Lane', 'Accounts Agent']);
  assert.deepEqual(group('AI Call Agent'), ['Applicant Screening Call', 'Conversational Screening Call', 'Testing Screening']);
  assert.match(menu, /icon: Shuffle, label: 'AI Call Builder', href: '\/dashboard\/phone-call-flows', isBold: true \},\n      \{ icon: MessageCircle/);
  assert.deepEqual(group('Chatbot Agent'), ['Recruiter Chatbot']);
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

test('Sales Lane holds no business details, so one client cannot see another\'s', () => {
  const page = read('public/lanes/sales-lane/index.html');
  for (const value of ['Recruitment Direct', 'rd1.co.uk', '01324', 'Herkimer', '12.71', 'Scottish Water']) assert.ok(!page.includes(value), value);
  assert.match(page, /\/lanes\/sales\/company\//);
});
test('Availability sits inside Sales Lane, and its settings page follows Sales Lane access', () => {
  const page = read('public/lanes/sales-lane/index.html');
  assert.match(page, /\.\.\/availability\/index\.html/); assert.match(page, /\['avail','Availability'/);
  const { canOpenPage } = load('services/member-access.ts');
  assert.equal(canOpenPage({ limited: true, areas: ['sales-lane'] }, `${J}/availability-agent`), true);
  assert.equal(canOpenPage({ limited: true, areas: ['voip'] }, `${J}/availability-agent`), false);
});
test('the Timesheet Lane and Availability pages hold no real people or business details', () => {
  for (const file of ['timesheet-lane', 'availability']) {
    const page = read(`public/lanes/${file}/index.html`);
    for (const value of ['Peddie', 'rd1.co.uk', 'Recruitment Direct', 'Blyth', 'claude.ai']) assert.ok(!page.includes(value), `${file} ${value}`);
    assert.match(page, /lanes\/live/);
  }
});
test('Sales Lane opens on the business\'s own leads and labels the samples', () => {
  const page = read('public/lanes/sales-lane/index.html');
  assert.match(page, /\/lanes\/sales\/leads\//); assert.match(page, /Demo: sample clients and figures/);
});
test('no screen names one owner or uses block capitals for the Help steps', () => {
  assert.doesNotMatch(read('components/jigsaw/jigsaw-dashboard.tsx'), /Steven/);
  assert.doesNotMatch(read('components/helps-content.tsx'), /STEP \d/);
});
test('the phone page has a Messages tab with a count of new messages', () => {
  const page = read('components/voip-dashboard-content.tsx');
  assert.match(page, /data-tab="messages"/); assert.match(page, /useNewMessages\(\)/);
});
