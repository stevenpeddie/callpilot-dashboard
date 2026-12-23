const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const ts = require('typescript');

const module_ = { exports: {} };
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.resolve(__dirname, '../services/member-access.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
  { module: module_, exports: module_.exports, require: () => ({ createContext: () => ({}), useContext: () => undefined }) });
const { canOpenPage } = module_.exports;
const person = (areas) => ({ limited: true, areas });
const J = '/dashboard/ai-jigsaw';

test('VoIP only opens the phone, messages and contacts and nothing else', () => {
  for (const page of ['/dashboard', J, `${J}/workspace/phone`, `${J}/workspace/calls`, `${J}/workspace/messages`, `${J}/workspace/contacts`, `${J}/voip`, '/dashboard/profile']) assert.equal(canOpenPage(person(['voip']), page), true, page);
  for (const page of ['/dashboard/users', '/dashboard/billing', '/dashboard/phone-numbers', '/dashboard/connect-ats', '/dashboard/phone-call-flows', '/dashboard/control-centre', `${J}/xero`, `${J}/timesheets`, `${J}/sales-lane`, `${J}/tender-lane`, `${J}/sales/tenders`, `${J}/setup`, `${J}/activity`, `${J}/products`, `${J}/ai`]) assert.equal(canOpenPage(person(['voip']), page), false, page);
});
test('each ticked area opens its own page', () => {
  assert.equal(canOpenPage(person(['tender-lane']), `${J}/tender-lane`), true);
  assert.equal(canOpenPage(person(['tender-lane']), `${J}/sales/tenders`), true);
  assert.equal(canOpenPage(person(['tender-lane']), `${J}/workspace/calls`), false);
  assert.equal(canOpenPage(person(['ats']), `${J}/workspace/contacts`), true);
  assert.equal(canOpenPage(person(['ai-calls']), '/dashboard/call-logs'), true);
});
test('owners, administrators, unrestricted staff and older servers see every page', () => {
  for (const access of [undefined, { limited: false, areas: [] }]) assert.equal(canOpenPage(access, '/dashboard/users'), true);
});
test('every dashboard page is either open to all or has a rule', () => {
  const pages = fs.readdirSync(path.resolve(__dirname, '../app/dashboard'), { withFileTypes: true }).filter((item) => item.isDirectory()).map((item) => `/dashboard/${item.name}`);
  assert.ok(pages.length > 15);
  const open = pages.filter((page) => canOpenPage(person([]), page));
  assert.deepEqual(open.sort(), ['/dashboard/ai-jigsaw', '/dashboard/help', '/dashboard/helps', '/dashboard/organization', '/dashboard/profile', '/dashboard/sales-lane', '/dashboard/tender-lane']);
});
