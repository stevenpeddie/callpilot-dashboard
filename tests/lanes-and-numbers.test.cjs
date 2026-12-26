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

test('Sales opens Sales Lane and Tender Lane from the dashboard, Timesheets opens Timesheet Lane, and every lane opens only for people ticked for it', () => {
  const home = read('components/jigsaw/jigsaw-products.tsx');
  const { canOpenPage } = load('services/member-access.ts');
  for (const [page, area] of [['sales-lane', 'sales-lane'], ['tender-lane', 'tender-lane'], ['timesheet-lane', 'timesheet-lane']]) {
    assert.ok(home.includes(page === 'timesheet-lane' ? '`${ROOT}/timesheet-lane`' : `['${page}', '`), page);
    assert.equal(canOpenPage({ limited: true, areas: [area] }, `${J}/${page}`), true, page);
    assert.equal(canOpenPage({ limited: true, areas: ['voip'] }, `${J}/${page}`), false, page);
  }
});
test('the left menu is short: Automations and Reference Checks open from the dashboard, and Availability is not in it', () => {
  const menu = read('components/sidebar.tsx'), start = menu.indexOf("label: 'AI Control Centre', href"), items = menu.slice(start, menu.indexOf('const settingsMenuItems'));
  assert.deepEqual(Array.from(items.matchAll(/label: '([^']+)'(?!, isHeader)/g), (match) => match[1]), ['AI Control Centre', 'AI Jigsaw', 'AI Call', 'AI Call Builder', 'Testing Screening', 'Business Telephone Numbers', 'AI Voices', 'Reports', 'Screening Results', 'Call Activity']);
  assert.match(read('components/phone-numbers-content.tsx'), /Buy A Number/); // buying a number is inside Business Telephone Numbers
});
test('Settings is an icon at the top right, not a menu button', () => {
  assert.doesNotMatch(read('components/sidebar.tsx'), /<span>Settings<\/span>/);
  assert.match(read('components/topbar.tsx'), /href="\/dashboard\/profile"\s+aria-label="Settings"/);
});
test('pages that were only in the menu open from the AI Call Agent page', () => {
  const page = read('components/jigsaw/jigsaw-products.tsx');
  assert.match(page, /href="\/dashboard\/testing-screening"/); assert.match(page, /'\/dashboard\/phone-call-flows'/);
});
test('Debbie and Deborah get Phone and Timesheet Lane but not the sales pages', () => {
  const { staffTiles } = load('components/jigsaw/staff-home.tsx');
  const names = Array.from(staffTiles(['voip', 'timesheet-lane']), (tile) => tile.name);
  assert.ok(names.includes('VoIP') && names.includes('Timesheet Lane'));
  assert.ok(!names.includes('Sales Lane') && !names.includes('Availability Agent') && !names.includes('Financials'));
});
test('staff are given products, never everything, and only administrators have the full dashboard', () => {
  const { accessText } = load('components/access-picker.tsx'), { withArea } = load('components/product-access.tsx');
  assert.doesNotMatch(read('components/access-picker.tsx'), /VoIP Only|mode/);
  const areas = ['voip', 'timesheet-lane', 'sales-lane', 'tender-lane'].map((key) => ({ key }));
  assert.deepEqual(Array.from(withArea(areas, ['voip', 'tender-lane'], 'sales-lane', true)), ['voip', 'sales-lane', 'tender-lane']);
  assert.deepEqual(Array.from(withArea(areas, ['voip'], 'voip', false)), []);
  assert.equal(accessText('ADMINISTRATOR', false, [], []), 'Full Dashboard');
  assert.equal(accessText('STAFF', true, ['voip', 'timesheet-lane'], [{ key: 'voip', name: 'VoIP' }, { key: 'timesheet-lane', name: 'Timesheet Lane' }]), 'VoIP, Timesheet Lane');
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
test('only the owner sees Delete beside a business number', () => {
  const page = read('components/jigsaw/business-numbers.tsx');
  assert.match(page, /setOwner\(data\.can_delete === true\)/); assert.match(page, /: owner && <button/);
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
test('Availability sits inside Sales Lane, and its settings page is for administrators', () => {
  const page = read('public/lanes/sales-lane/index.html');
  assert.match(page, /\.\.\/availability\/index\.html/); assert.match(page, /\['avail','Availability'/);
  const { canOpenPage } = load('services/member-access.ts');
  assert.equal(canOpenPage({ limited: true, areas: ['sales-lane'] }, `${J}/availability-agent`), false);
  assert.equal(canOpenPage({ limited: false, areas: [] }, `${J}/availability-agent`), true);
  assert.equal(canOpenPage({ limited: true, areas: ['sales-lane'] }, `${J}/availability`), true);
  assert.equal(canOpenPage({ limited: true, areas: ['voip'] }, `${J}/availability`), false);
  assert.match(read('components/jigsaw/jigsaw-products.tsx'), /'availability', 'Availability Agent', 'sales-lane'/);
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
test('the AI Call Agent dropdown shows the two screening calls and nothing else', () => {
  const { AI_CALL_PAGES, AUTOMATION_PAGES, CHATBOT_PAGES } = load('components/jigsaw/jigsaw-products.tsx');
  assert.deepEqual(Array.from(AI_CALL_PAGES, (item) => item.name), ['Applicant Screening Call', 'Conversational Screening Call']);
  assert.deepEqual(Array.from(AUTOMATION_PAGES, (item) => [item.name, item.status]), [['Onboarding', 'Live'], ['Documents Request', 'Live'], ['Reference Checks', 'Live'], ['CV Formatter', 'Coming Soon']]);
  assert.equal(AI_CALL_PAGES[0].status, 'Live');
  assert.deepEqual(Array.from(CHATBOT_PAGES, (item) => [item.name, item.status]), [['Recruiter Chatbot', 'Coming Soon']]);
  for (const item of AI_CALL_PAGES) assert.equal(!item.href, item.status === 'Coming Soon', item.name);
});
test('client search is in the top bar for people who can open contacts, and shows the client company', () => {
  assert.match(read('components/topbar.tsx'), /canOpenPage\(member, '\/dashboard\/ai-jigsaw\/workspace\/contacts'\) && <ContactSearch \/>/);
  const { canOpenPage } = load('services/member-access.ts'), { contactCompany } = load('components/contact-search.tsx');
  assert.equal(canOpenPage({ limited: true, areas: ['voip'] }, `${J}/workspace/contacts`), true);
  assert.equal(canOpenPage({ limited: true, areas: ['tender-lane'] }, `${J}/workspace/contacts`), false);
  assert.equal(contactCompany({ metadata: { company: { name: 'Northgate' } } }), 'Northgate');
  assert.equal(contactCompany({ metadata: { companyName: 'Lomond' } }), 'Lomond');
  assert.equal(contactCompany({ metadata: {} }), '');
});
test('the phone page lets the owner delete a call or a number', () => {
  assert.match(read('components/voip-dashboard-content.tsx'), /c\.can_delete && c\.uid/);
  assert.match(read('components/delete-call.tsx'), /Delete Number/);
  assert.match(read('components/delete-call.tsx'), /Delete Contact/);
});

test('the conversational call is Coming Soon until it is released', () => {
  const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '../components/jigsaw/jigsaw-products.tsx'), 'utf8');
  assert.match(source, /name: 'Conversational Screening Call', status: 'Coming Soon'/);
  assert.doesNotMatch(source, /conversational-screening', status: 'Live'/);
});
test('no lane has an SMS button while SMS is Coming Soon', () => {
  for (const lane of ['sales-lane', 'timesheet-lane', 'availability']) assert.doesNotMatch(read(`public/lanes/${lane}/index.html`), /href="sms:|by WhatsApp and SMS/, lane);
});
