const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const cache = new Map();
function load(relative) {
  const filename = path.resolve(root, relative);
  if (cache.has(filename)) return cache.get(filename);
  const module = { exports: {} };
  cache.set(filename, module.exports);
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const imports = {
    'react': React,
    'react/jsx-runtime': require('react/jsx-runtime'),
    'next/link': { default: ({ children, ...props }) => React.createElement('a', props, children) },
    '@/services/jigsaw-service': { jigsaw: () => Promise.resolve({ results: [] }), results: value => value?.results || [] },
    'next/navigation': { useSearchParams: () => new URLSearchParams() },
    'lucide-react': new Proxy({}, { get: () => () => null }),
  };
  vm.runInNewContext(code, {
    module, exports: module.exports,
    require(name) {
      if (imports[name]) return imports[name];
      if (name.startsWith('.')) {
        const target = path.resolve(path.dirname(filename), name);
        const extension = ['.tsx', '.ts'].find(ext => fs.existsSync(target + ext));
        return load(path.relative(root, target + extension));
      }
      if (name === '@/services/profile-service') return { profileService: { getOrganization: async () => ({ data: {} }) } };
      throw new Error(`Unexpected runtime import: ${name}`);
    },
  }, { filename });
  cache.set(filename, module.exports);
  return module.exports;
}
const { JigsawOverview } = load('components/jigsaw/jigsaw-overview.tsx');
const { JigsawSetup } = load('components/jigsaw/jigsaw-setup.tsx');
const destinations = {
  'AI Calls': '/dashboard/ai-call-flow-options',
  'AI Agents': '/dashboard/ai-jigsaw/agents',
  'Sales Lane': '/dashboard/ai-jigsaw/sales-lane',
  'Tender Lane': '/dashboard/ai-jigsaw/tender-lane',
  'AI Providers': '/dashboard/ai-jigsaw/ai',
  'VoIP Business Lines': '/dashboard/ai-jigsaw/voip',
  'WhatsApp & SMS': '/dashboard/ai-jigsaw/whatsapp',
  'Email': '/dashboard/ai-jigsaw/microsoft365',
  'Calendar & Booking': '/dashboard/ai-jigsaw/calendar',
  'CRM / ATS': '/dashboard/ai-jigsaw/ats',
  'Timesheets': '/dashboard/ai-jigsaw/timesheets',
  'Financials': '/dashboard/ai-jigsaw/xero',
  'Automations': '/dashboard/ai-jigsaw/automations',
};
const keys = ['ai-calls', 'agents', 'ai', 'voip', 'whatsapp', 'microsoft365', 'calendar', 'ats', 'timesheets', 'xero'];
const overview = layers => ({
  organization: { uid: 'business-a', name: 'My Actual Business' }, mode: 'observation',
  layers, metrics: { contacts: 11, messages: 19, unread_alerts: 7, pending_actions: 3 },
  recent_events: [], capabilities: {}, observation_started_at: '2026-11-30T00:00:00Z',
});
const connection = (key, enabled = true, status = 'connected') => ({ key, enabled, status });
const render = data => renderToStaticMarkup(React.createElement(JigsawOverview, { overview: data }));
const decode = text => text.replaceAll('&amp;', '&').replaceAll('&#x27;', "'").replaceAll('&quot;', '"');
const label = text => decode(text.replace(/<[^>]*>/g, '')).trim();
const rows = html => [...html.matchAll(/<a\b([^>]*class="jigsaw-row"[^>]*)>([\s\S]*?)<\/a>/g)].map(match => ({
  name: label(match[2].match(/<strong>([\s\S]*?)<\/strong>/)[1]),
  href: decode(match[1].match(/href="([^"]+)"/)[1]),
  action: decode((match[1].match(/aria-label="([^"]+)"/) || ['', ''])[1]).split(' ')[0],
  status: (match[2].match(/jigsaw-pill[^>]*>(?:<i[^>]*><\/i>)?([^<]*)</) || [])[1],
}));
const dials = html => [...html.matchAll(/aria-label="([^":]+): (\d+)% connected"/g)].map(match => [match[1], Number(match[2])]);

test('overview rows use business connections instead of sample or inferred statuses', () => {
  const html = render(overview([connection('ai'), connection('voip', false), connection('ats', true, 'attention_required')]));
  const row = name => rows(html).find(item => item.name === name);
  assert.deepEqual([row('AI Providers').action, row('AI Providers').status], ['Manage', 'Connected']);
  for (const name of ['VoIP Business Lines', 'CRM / ATS', 'AI Calls', 'AI Agents']) assert.deepEqual([row(name).action, row(name).status], ['Connect', 'Not Connected']);
  assert.deepEqual(dials(html)[0], ['Connected', 10]);
});

test('enabling and disabling a connection changes its row and dial', () => {
  const enabled = render(overview([connection('whatsapp')]));
  const disabled = render(overview([connection('whatsapp', false)]));
  assert.equal(rows(enabled).find(row => row.name === 'WhatsApp & SMS').status, 'Connected');
  assert.equal(rows(disabled).find(row => row.name === 'WhatsApp & SMS').status, 'Not Connected');
  assert.deepEqual(dials(enabled).slice(0, 2), [['Connected', 10], ['Communication', 25]]);
  assert.deepEqual(dials(disabled).slice(0, 2), [['Connected', 0], ['Communication', 0]]);
});

test('all connected and empty business accounts have accurate totals without counting Automations', () => {
  const connected = render(overview(keys.map(key => connection(key))));
  const empty = render(overview([]));
  assert.deepEqual(dials(connected).map(item => item[1]), [100, 100, 100, 100]);
  assert.deepEqual(dials(empty).map(item => item[1]), [0, 0, 0, 0]);
  assert.equal(rows(connected).filter(row => row.action === 'Manage').length, 10);
  assert.equal(rows(empty).filter(row => row.action === 'Connect').length, 10);
  assert.equal(rows(empty).find(row => row.name === 'Automations').action, 'Open');
});

test('every row opens its original destination, including Sales Lane and Tender Lane', () => {
  const html = render(overview([]));
  assert.equal(rows(html).length, 13);
  assert.deepEqual(Object.fromEntries(rows(html).map(row => [row.name, row.href])), destinations);
  for (const href of ['/dashboard/ai-jigsaw/setup', '/dashboard/ai-jigsaw/workspace/calls']) assert.ok(html.includes(`href="${href}"`));
  assert.doesNotMatch(html, /href="#"|ai-jigsaw-ui/);
});

test('overview shows real business counts and no reference organisation', () => {
  const html = render(overview([connection('ats')]));
  assert.match(html, /Contacts\s*<b>11<\/b>/);
  assert.match(html, /Messages\s*<b>19<\/b>/);
  assert.doesNotMatch(html, /JobAdder|Sage|Recruitment Direct|Your Organisation/);
});

test('calls chart counts only days the call list covers', () => {
  const { callsPerDay } = load('components/jigsaw/jigsaw-market.tsx');
  const now = new Date(2026, 11, 22, 12);
  const at = (day, hour) => ({ started_at: new Date(2026, 11, day, hour).toISOString() });
  assert.deepEqual(Array.from(callsPerDay([at(22, 9), at(22, 10), at(20, 9)], now), item => item.value), [1, 0, 2]);
  assert.equal(callsPerDay([], now).length, 0);
  assert.doesNotMatch(render(overview([])), /jigsaw-market/);
});

test('setup renders ten working integration steps without asking for removed document mappings', () => {
  const html = renderToStaticMarkup(React.createElement(JigsawSetup));
  assert.equal((html.match(/class="jigsaw-setup-step"/g) || []).length, 10);
  const links = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*class="jigsaw-setup-action"/g)].map(match => decode(match[1]));
  assert.deepEqual(links, [
    '/dashboard/users', '/dashboard/phone-numbers', '/dashboard/ai-jigsaw/ats',
    '/dashboard/ai-jigsaw/whatsapp', '/dashboard/ai-jigsaw/ai', '/dashboard/ai-jigsaw/microsoft365',
    '/dashboard/ai-jigsaw/timesheets', '/dashboard/ai-jigsaw/xero', '/dashboard/ai-jigsaw/automations',
    '/dashboard/ai-jigsaw/workspace/phone',
  ]);
  assert.match(html, /Only an authorised administrator/);
  assert.doesNotMatch(html, /document types|candidate document mapping|JobAdder|Recruitment Direct|Sage|href="#"|ai-jigsaw-ui/);
});

test('Sales Lane and Tender Lane open as apps and are not counted as connections', () => {
  const html = render(overview([]));
  for (const name of ['Sales Lane', 'Tender Lane']) {
    const row = rows(html).find(item => item.name === name);
    assert.deepEqual([row.action, row.status], ['Open', 'Ready']);
  }
  assert.deepEqual(dials(html)[0], ['Connected', 0]);
  assert.doesNotMatch(html, /AI Sales Agent/);
});

test('a business with a plan sees only its own products and a way to add more', () => {
  const html = render({ ...overview([connection('voip')]), products: ['voip', 'whatsapp'] });
  assert.deepEqual(rows(html).map(row => [row.name, row.status || '']), [['VoIP Business Lines', 'Connected'], ['WhatsApp & SMS', 'Not Connected'], ['Add Products', '']]);
  assert.deepEqual(dials(html), [['Connected', 50]]);
  assert.doesNotMatch(html, /Xero|Financials|Tender Lane|Automations/);
});

test('a new client sees six boxes that open full screen, with no prices or other connections', () => {
  const html = render({ ...overview([]), products: [] });
  const boxes = [...html.matchAll(/<section\b[^>]*class="jigsaw-card [a-z]+"[^>]*>([\s\S]*?)<\/section>/g)].map(match => [label(match[1].match(/<strong>([\s\S]*?)<\/strong>/)[1]), match[1].match(/href="([^"]+)"/)[1].split('/').pop()]);
  assert.deepEqual([...html.matchAll(/href="([^"]+)\/connect"/g)].map(match => match[1].split('/').pop()), ['voip', 'screening', 'automation', 'messages', 'email']);
  assert.deepEqual(boxes, [['VoIP', 'voip'], ['AI Call Agent', 'screening'], ['Chatbot Agent', 'chatbot'], ['Automation', 'automation'], ['Messages', 'messages'], ['Email', 'email']]);
  assert.equal((html.match(/Coming Soon</g) || []).length, 2);
  assert.match(html, /<summary[^>]*>[\s\S]*>Sales<[\s\S]*Sales Lane[\s\S]*Tender Lane/);
  assert.doesNotMatch(html, /href="[^"]*(sales|tender)-lane"/);
  assert.equal(rows(html).length, 0);
  assert.doesNotMatch(html, /\$|£|Financials|Timesheets|jigsaw-ticker|jigsaw-dial|billing/);
});

test('Sales is on the dashboard in place of Social Media, and opens only the lanes in the plan', () => {
  const { JigsawHome } = load('components/jigsaw/jigsaw-products.tsx');
  const home = products => renderToStaticMarkup(React.createElement(JigsawHome, { overview: { ...overview([connection('voip')]), products } }));
  const links = products => { const html = home(products), start = html.indexOf('<strong>Sales</strong>'); return Array.from(html.slice(start, html.indexOf('</details>', start)).matchAll(/href="\/dashboard\/ai-jigsaw\/([^"]+)"/g), match => match[1]); };
  assert.doesNotMatch(home(undefined), /Social Media/);
  assert.deepEqual(links(undefined), ['sales-lane', 'tender-lane', 'availability']);
  assert.deepEqual(links(['voip', 'sales-lane']), ['sales-lane', 'availability']);
  assert.deepEqual(links(['voip']), []);
});
test('every box around CallPilot opens the same dropdown, and each line shows its own connection', () => {
  const { JigsawHome, atsPages, assistantPages, emailPages, messagePages, voipPages } = load('components/jigsaw/jigsaw-products.tsx');
  const html = renderToStaticMarkup(React.createElement(JigsawHome, { overview: overview(keys.map(key => connection(key))) }));
  const map = html.slice(html.indexOf('jigsaw-map"'), html.indexOf('jigsaw-boxes-view'));
  assert.equal((map.match(/<details/g) || []).length, 12);
  assert.doesNotMatch(map, /<a [^>]*jigsaw-map-node/);
  const pairs = pages => Array.from(pages, item => [item.name, item.status]);
  assert.deepEqual(pairs(atsPages({ Ashby: false, Greenhouse: false, JobAdder: true, RecruitCRM: false })), [['JobAdder', 'Live'], ['Greenhouse', 'Connect'], ['Ashby', 'Connect'], ['RecruitCRM', 'Connect']]);
  assert.equal(pairs(atsPages({ Ashby: true, JobAdder: false }))[0][0], 'Ashby');
  assert.ok(pairs(atsPages(undefined)).every(item => item[1] === undefined)); // nothing is called Live before the server answers
  assert.deepEqual(pairs(assistantPages({ openai: true, anthropic: false })), [['Claude', 'Connect'], ['ChatGPT', 'Live'], ['Grok', 'Connect']]);
  assert.deepEqual(pairs(messagePages(true)), [['WhatsApp', 'Live'], ['SMS', 'Coming Soon']]);
  assert.deepEqual(pairs(emailPages(true)), [['Microsoft', 'Live'], ['Google', 'Connect']]);
  assert.deepEqual(pairs(voipPages(true)).map(item => item[0]), ['Phone', 'Calls', 'Voicemail']);
});
test('Financials opens Xero, marked Live only when connected, and Accounts Agent, Live only for the business it runs for', () => {
  const { FinancialsBox } = load('components/jigsaw/jigsaw-products.tsx');
  const html = (live, business) => renderToStaticMarkup(React.createElement(FinancialsBox, { live, business }));
  assert.match(html(true), /href="\/dashboard\/ai-jigsaw\/xero"><span class="jigsaw-product-icon[\s\S]*?<span class="jigsaw-drop-name">Xero<\/span><span class="jigsaw-pill live">Live/);
  assert.match(html(false), /<span class="jigsaw-drop-name">Xero<\/span><span class="jigsaw-pill ready">Connect/);
  assert.match(html(true, '8ff52102-fcc8-4e9c-bfee-09190cf9b899'), /<span class="jigsaw-drop-name">Accounts Agent<\/span><span class="jigsaw-pill live">Live/);
  assert.match(html(true, 'another-business'), /<span class="jigsaw-drop-name">Accounts Agent<\/span><span class="jigsaw-pill soon">Coming Soon/);
});
test('Timesheets opens Timesheet Portal, marked Live only when connected, and Timesheet Lane, marked Coming Soon', () => {
  const { TimesheetsBox } = load('components/jigsaw/jigsaw-products.tsx');
  const pages = props => Array.from(renderToStaticMarkup(React.createElement(TimesheetsBox, props)).matchAll(/<(a|p)\b[^>]*>(?:(?!<\/\1>)[\s\S])*?<span class="jigsaw-drop-name">([^<]+)<\/span><span[^>]*>([^<]+)</g), match => [match[2], match[3], match[1] === 'a']);
  assert.deepEqual(pages({ live: true }), [['Timesheet Portal', 'Live', true], ['Timesheet Lane', 'Coming Soon', true]]);
  assert.deepEqual(pages({ live: false, plan: ['voip'] }), [['Timesheet Portal', 'Connect', true], ['Timesheet Lane', 'Coming Soon', false]]);
});
test('each live product has a Connect button and the chatbot does not until it is ready', () => {
  const { ProductScreen, PRODUCTS, pageInPlan, suggestField } = load('components/jigsaw/jigsaw-products.tsx');
  for (const item of PRODUCTS) {
    const html = renderToStaticMarkup(React.createElement(ProductScreen, { slug: item.slug }));
    assert.equal(html.includes(`href="/dashboard/ai-jigsaw/products/${item.slug}/connect"`), !item.soon, item.name);
  }
  assert.match(renderToStaticMarkup(React.createElement(ProductScreen, { slug: 'voip', connect: true })), /Search any system[\s\S]*Bullhorn[\s\S]*Connect any other API/);
  assert.doesNotMatch(renderToStaticMarkup(React.createElement(ProductScreen, { slug: 'chatbot', connect: true })), /Search any system/);
  const { findSystems } = load('components/jigsaw/jigsaw-products.tsx');
  assert.deepEqual(Array.from(findSystems('zoho').flatMap(group => group.names)), ['Zoho Recruit']);
  assert.equal(findSystems('no such system').length, 0);
  assert.equal(suggestField('phone', ['id', 'mobile_number', 'email']), 'mobile_number');
  assert.equal(suggestField('status', ['id']), '');
  assert.equal(pageInPlan(['voip'], 'xero'), false);
  assert.equal(pageInPlan(['voip'], 'voip'), true);
  assert.equal(pageInPlan([], 'workspace'), false);
  assert.equal(pageInPlan(undefined, 'xero'), true);
});

test('the connected home shows each product and system once, and only calls connected ones Live', () => {
  const { JigsawHome } = load('components/jigsaw/jigsaw-products.tsx');
  const home = data => renderToStaticMarkup(React.createElement(JigsawHome, { overview: data }));
  const boxes = html => html.slice(html.indexOf('jigsaw-boxes-view'));
  const systems = html => [...boxes(html).matchAll(/aria-label="([^"]+): Live"/g)].map(match => decode(match[1]));
  const full = home(overview(keys.filter(key => key !== 'calendar').map(key => connection(key))));
  assert.deepEqual(systems(full), ['CRM / ATS', 'Timesheets', 'Financials', 'AI Assistant']);
  assert.equal((boxes(full).match(/jigsaw-pill live/g) || []).length, 12); // four boxes, then Timesheet Portal, Xero, Applicant Screening Call, Onboarding, Documents Request, Reference Checks, WhatsApp and Microsoft in their dropdowns
  assert.match(boxes(full), /Checking Telnyx/); // VoIP says live only after Telnyx has answered
  assert.match(full, /jigsaw-map-hub/);
  const phone = home({ ...overview([connection('voip'), connection('xero')]), products: ['voip'] });
  assert.doesNotMatch(phone, /jigsaw-map-hub/);
  assert.deepEqual(systems(phone), []);
  assert.equal((boxes(phone).match(/jigsaw-pill live/g) || []).length, 0);
  assert.match(boxes(phone), /Checking Telnyx/);
});
