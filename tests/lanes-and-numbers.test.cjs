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
  for (const [page, area] of [['sales-lane', 'sales-lane'], ['tender-lane', 'tender-lane'], ['timesheet-lane', 'timesheets'], ['reference-checks', 'automations']]) {
    assert.ok(menu.includes(`${J}/${page}'`), page);
    assert.equal(canOpenPage({ limited: true, areas: [area] }, `${J}/${page}`), true, page);
    assert.equal(canOpenPage({ limited: true, areas: ['voip'] }, `${J}/${page}`), false, page);
  }
});
test('the lanes sit inside their dropdowns', () => {
  const menu = read('components/sidebar.tsx');
  const group = (name) => { const start = menu.indexOf(`label: '${name}'`); return Array.from(menu.slice(start, menu.indexOf('] }', start)).matchAll(/\{ label: '([^']+)'/g), (match) => match[1]); };
  assert.deepEqual(group('Sales Agent'), ['Sales Lane', 'Tender Lane', 'Availability']);
  assert.deepEqual(group('Automations'), ['Automation Controls', 'Reference Checks']);
  assert.deepEqual(group('Financials'), ['Timesheet Lane', 'Accounts Agent']);
  assert.deepEqual(group('AI Call Agent'), ['Applicant Screening Call', 'Conversational Screening Call', 'AI Call Builder', 'Testing Screening']);
  assert.deepEqual(group('Chatbot Agent'), ['Recruiter Chatbot']);
});
test('Sales Agent and Timesheet Lane are marked coming soon and still open', () => {
  const menu = read('components/sidebar.tsx');
  assert.match(menu, /label: 'Sales Agent', isBold: true, soon: true/);
  assert.match(menu, /label: 'Timesheet Lane', href: '\/dashboard\/ai-jigsaw\/timesheet-lane', soon: true/);
  assert.equal((menu.match(/soon: true/g) || []).length, 2);
});
test('Debbie and Deborah get Phone and Timesheet Lane but not the sales pages', () => {
  const { staffTiles } = load('components/jigsaw/staff-home.tsx');
  const names = Array.from(staffTiles(['voip', 'timesheets']), (tile) => tile.name);
  assert.ok(names.includes('VoIP') && names.includes('Timesheet Lane'));
  assert.ok(!names.includes('Sales Lane') && !names.includes('Availability Agent') && !names.includes('Financials'));
});
test('VoIP, Sales Lane and Tender Lane access shows those three and nothing else', () => {
  const access = { limited: true, areas: ['voip', 'sales-lane', 'tender-lane'] };
  const { staffTiles } = load('components/jigsaw/staff-home.tsx');
  assert.deepEqual(Array.from(staffTiles(access.areas), (tile) => tile.name), ['VoIP', 'Sales Lane', 'Tender Lane']);
  const { canOpenPage } = load('services/member-access.ts');
  for (const page of [`${J}/workspace/phone`, `${J}/sales-lane`, `${J}/tender-lane`, '/dashboard/profile']) assert.equal(canOpenPage(access, page), true, page);
  for (const page of [`${J}/xero`, `${J}/timesheets`, `${J}/timesheet-lane`, `${J}/availability-agent`, `${J}/automations`, `${J}/reference-checks`, `${J}/microsoft365`, `${J}/setup`, `${J}/products/screening`,
    '/dashboard/billing', '/dashboard/users', '/dashboard/organization', '/dashboard/connect-ats', '/dashboard/phone-numbers', '/dashboard/control-centre', '/dashboard/call-logs', '/dashboard/payment']) assert.equal(canOpenPage(access, page), false, page);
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
test('Sales Lane opens the version that reads live records, signed in with a one-use ticket', () => {
  const frame = read('components/jigsaw/lane-frame.tsx');
  assert.doesNotMatch(frame, /lanes\/sales-lane\/index\.html/);
  assert.match(frame, /\/lanes\/auth\/launch\//); assert.match(frame, /method="POST"/);
});
test('adding a user says whether an email goes out', () => {
  const page = read('components/organization-users-content.tsx');
  assert.match(page, /inviteSentEmailNotifications \? `Invitation sent to/); assert.match(page, /'\(Required\)'/);
});
test('no screen names one owner or uses block capitals for the Help steps', () => {
  assert.doesNotMatch(read('components/jigsaw/jigsaw-dashboard.tsx'), /Steven/);
  assert.doesNotMatch(read('components/helps-content.tsx'), /STEP \d/);
});
test('the phone page has a Messages tab with a count of new messages', () => {
  const page = read('components/voip-dashboard-content.tsx');
  assert.match(page, /data-tab="messages"/); assert.match(page, /useNewMessages\(\)/);
});
