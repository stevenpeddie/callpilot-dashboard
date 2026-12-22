'use client';

import Link from 'next/link';
import { createContext, useContext, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, BarChart3, CalendarDays, Check, ChevronRight, Clock3, Database, Mail, MessageCircle, MessageSquareText, Mic, Phone, Plug, Plus, Search, Share2, Zap } from 'lucide-react';
import { jigsaw, results, type Overview } from '@/services/jigsaw-service';

const ROOT = '/dashboard/ai-jigsaw';

/** Connection keys this business may use. Undefined means no plan filter, so everything shows. */
export const ProductsContext = createContext<string[] | undefined>(undefined);
export const useProducts = () => useContext(ProductsContext);

/** Which plan key opens a page. This only tidies the screen; the server enforces access. */
export function pageInPlan(products: string[] | undefined, page: string): boolean {
  if (!products || ['overview', 'products'].includes(page)) return true;
  if (page === 'setup' || page === 'activity' || page === 'workspace' || page === 'mobile') return products.length > 0;
  return products.includes(page === 'cleanup' ? 'ats' : page);
}

/** Clients see the name of the product they bought. */
export const clientName = (products: string[] | undefined, key: string, name: string) => products && key === 'ai-calls' ? 'Applicant Screening Call' : name;

/** The six boxes every client sees, in two rows of three. No prices are shown here. */
export const PRODUCTS = [
  { key: 'voip', slug: 'voip', name: 'VoIP', icon: Phone, tint: 'mint', line: 'Voice recognition automation', points: ['Say it and documents are sent', 'Call from your CRM / ATS', 'Every call saved to the record'] },
  { key: 'ai-calls', slug: 'screening', name: 'Applicant Screening Call', icon: Mic, tint: 'blue', line: 'Pre-qualifies applicants 24/7', points: ['Asks your job questions', 'Collects their documents', 'Updates your CRM / ATS'] },
  { key: 'chatbot', slug: 'chatbot', name: 'Recruiter Chatbot', icon: MessageCircle, tint: 'red', soon: true, line: 'Screens applicants by WhatsApp', points: ['Asks your job questions', 'Collects their documents', 'Updates your CRM / ATS'] },
  { key: 'automations', slug: 'automation', name: 'Automation', icon: Zap, tint: 'amber', line: 'WhatsApp, SMS, Email to ATS / CRM', points: ['Messages saved to the record', 'Attachments filed for you', 'Missed calls followed up'] },
  { key: 'whatsapp', slug: 'messages', name: 'Messages', icon: MessageSquareText, tint: 'mint', line: 'WhatsApp and SMS in one inbox', points: ['One chat for each contact', 'SMS if WhatsApp fails', 'Saved to your CRM / ATS'] },
  { key: 'microsoft365', slug: 'email', name: 'Email', icon: Mail, tint: 'blue', line: 'Google and Microsoft mailboxes', points: ['New client orders flagged', 'Attachments filed for you', 'Timesheets sent to payroll'] },
];
type Product = typeof PRODUCTS[number];
export const productPath = (slug: string) => `${ROOT}/products/${slug}`;

interface CustomConnection { uid: string; product: string; name: string; status: string }
function useConnections() {
  const [items, setItems] = useState<CustomConnection[]>([]);
  useEffect(() => { let active = true; jigsaw('integrations/custom/').then((data) => { if (active) setItems(results<CustomConnection>(data)); }).catch(() => undefined); return () => { active = false; }; }, []);
  return items;
}
const liveConnections = (product: Product, connections: CustomConnection[]) => connections.filter((item) => item.product === product.key && item.status === 'connected');
/** Connect until the first system is joined, then Connect To for adding more. */
const connectLabel = (product: Product, connections: CustomConnection[]) => liveConnections(product, connections).length ? 'Connect to' : 'Connect';
function ProductStatus({ product, products, connections }: { product: Product; products: string[]; connections: CustomConnection[] }) {
  if (product.soon) return <span className="jigsaw-pill soon"><i aria-hidden="true" />Coming Soon</span>;
  if (liveConnections(product, connections).length) return <span className="jigsaw-pill live"><i aria-hidden="true" />Live</span>;
  return products.includes(product.key) ? <span className="jigsaw-pill ready"><i aria-hidden="true" />Active</span> : null;
}
function ProductIcon({ product, size = 28 }: { product: Product; size?: number }) {
  const Icon = product.icon;
  return <span className={`jigsaw-product-icon ${product.tint}`} aria-hidden="true"><i /><Icon size={size} /></span>;
}

/** Six boxes. Each one opens full screen. */
export function JigsawProducts({ products = [] }: { products?: string[] }) {
  const connections = useConnections();
  return <div className="jigsaw-overview">
    <header className="jigsaw-heading"><h1>{products.length ? 'Add Products' : 'Choose Your Products'}</h1></header>
    <div className="jigsaw-products">{PRODUCTS.map((item) => <section key={item.key} className={`jigsaw-card ${item.tint}`} aria-label={item.name}>
      <Link className="jigsaw-product-open" href={productPath(item.slug)} aria-label={`Open ${item.name}`} />
      <span className="jigsaw-product-top"><ProductIcon product={item} /><ProductStatus product={item} products={products} connections={connections} /></span>
      <strong>{item.name}</strong><span>{item.line}</span>
      {item.soon ? <Link className="jigsaw-btn" href={productPath(item.slug)} aria-label={`View ${item.name}`}>View</Link> : <Link className="jigsaw-btn jigsaw-btn-primary" href={`${productPath(item.slug)}/connect`} aria-label={`${connectLabel(item, connections)} ${item.name}`}>{connectLabel(item, connections)}</Link>}
    </section>)}</div>
  </div>;
}

// Systems behind the six boxes. Messages and Email have boxes of their own, so they are not repeated here.
const LIVE_SYSTEMS = [
  { layer: 'ats', name: 'CRM / ATS', icon: Database, tint: 'blue', page: 'ats' },
  { layer: 'timesheets', name: 'Timesheets', icon: Clock3, tint: 'red', page: 'timesheets' },
  { layer: 'xero', name: 'Accounts', icon: BarChart3, tint: 'mint', page: 'xero' },
  { layer: 'calendar', name: 'Calendar', icon: CalendarDays, tint: 'amber', page: 'calendar' },
];
const WORKING_PAGE: Record<string, string> = { voip: `${ROOT}/workspace/phone`, 'ai-calls': '/dashboard/ai-call-flow-options', automations: `${ROOT}/automations`, whatsapp: `${ROOT}/workspace/messages`, microsoft365: `${ROOT}/microsoft365` };

/** The clean home page once a business is connected. Figures and charts are one click away in Activity. */
export function JigsawHome({ overview }: { overview: Overview }) {
  const connections = useConnections(), products = overview.products;
  const on = (key: string) => (!products || products.includes(key)) && overview.layers.some((layer) => layer.key === key && layer.enabled && layer.status === 'connected');
  const live = (key: string) => key === 'automations' ? (!products || products.includes(key)) && ['ats', 'whatsapp', 'microsoft365'].some(on) : on(key);
  const systems = LIVE_SYSTEMS.filter((item) => on(item.layer));
  const extra = [...new Set(connections.filter((item) => item.status === 'connected').map((item) => item.name))];
  return <div className="jigsaw-overview">
    <header className="jigsaw-heading"><h1>Your Dashboard</h1><div className="jigsaw-header-actions"><Link className="jigsaw-btn" href={`${ROOT}/activity`}>View activity</Link><Link className="jigsaw-btn jigsaw-btn-primary" href={`${ROOT}/workspace/calls`}>Open workspace</Link></div></header>
    <div className="jigsaw-products compact">{PRODUCTS.map((item) => { const isLive = !item.soon && live(item.key);
      return <section key={item.key} className={`jigsaw-card ${item.tint}`} aria-label={item.name}>
        <Link className="jigsaw-product-open" href={isLive ? WORKING_PAGE[item.key] : productPath(item.slug)} aria-label={`Open ${item.name}`} />
        <span className="jigsaw-product-top"><ProductIcon product={item} />{isLive ? <span className="jigsaw-pill live"><i aria-hidden="true" />Live</span> : <ProductStatus product={item} products={products || []} connections={connections} />}</span>
        <strong>{item.name}</strong><span>{item.line}</span>
        {item.soon ? <Link className="jigsaw-btn" href={productPath(item.slug)} aria-label={`View ${item.name}`}>View</Link> : <Link className="jigsaw-btn jigsaw-btn-primary" href={isLive ? WORKING_PAGE[item.key] : `${productPath(item.slug)}/connect`} aria-label={`${isLive ? 'Use' : 'Connect'} ${item.name}`}>{isLive ? 'Open' : 'Connect'}</Link>}
      </section>; })}</div>
    <section className="jigsaw-connected-systems" aria-label="Connected systems">
      <header><h2>Connected Systems</h2><Link className="jigsaw-btn" href={`${productPath('automation')}/connect`}>Connect to</Link></header>
      <div>{systems.map((item) => <Link key={item.name} className="jigsaw-card" href={`${ROOT}/${item.page}`} aria-label={`${item.name}: Live`}><span className={`jigsaw-product-icon ${item.tint}`} aria-hidden="true"><item.icon size={20} /></span><strong>{item.name}</strong><i aria-hidden="true" /></Link>)}
        {extra.map((name) => <span key={name} className="jigsaw-card"><span className="jigsaw-product-icon blue" aria-hidden="true"><Plug size={20} /></span><strong>{name}</strong><i aria-hidden="true" /></span>)}
        <Link className="jigsaw-card" href={`${productPath('messages')}/connect`} aria-label="Connect Social Media"><span className="jigsaw-product-icon amber" aria-hidden="true"><Share2 size={20} /></span><strong>Social Media</strong><Plus className="jigsaw-add" size={20} aria-hidden="true" /></Link></div>
    </section>
  </div>;
}

/** A short looping picture of the product working. The names are made up. */
function ProductDemo({ product }: { product: Product }) {
  const [round, setRound] = useState(0);
  useEffect(() => { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; const timer = window.setInterval(() => setRound((value) => value + 1), 6500); return () => window.clearInterval(timer); }, []);
  const head = (title: string, detail: string) => <header><ProductIcon product={product} size={22} /><div><strong>{title}</strong><span>{detail}</span></div></header>;
  const foot = (tone: string, text: string) => <footer><span className={`jigsaw-pill ${tone}`}><i />{text}</span></footer>;
  const rows = (items: [string, string][]) => <ul>{items.map(([text, answer]) => <li key={text}>{text}<b><Check size={14} />{answer}</b></li>)}</ul>;
  return <div className={`jigsaw-demo ${product.tint}`} key={round} aria-hidden="true">
    {product.key === 'ai-calls' && <>{head('Priya Shah', 'Forklift Driver')}{rows([['Right to work?', 'Yes'], ['Forklift licence?', 'Yes'], ['Able to travel to site?', 'Yes']])}{foot('soon', 'Documents Requested')}</>}
    {product.key === 'chatbot' && <>{head('Aaron Blake', 'WhatsApp')}<div className="jigsaw-demo-chat"><p>Hi Aaron, do you have a forklift licence?</p><p className="mine">Yes</p><p>Please reply with a photo of it.</p><p className="mine">Photo sent</p></div>{foot('live', 'Documents Received')}</>}
    {product.key === 'voip' && <>{head('Harbour Joinery', 'Live call 0:42')}<div className="jigsaw-demo-voice"><span>{Array.from({ length: 32 }, (_, bar) => <i key={bar} style={{ animationDelay: `${-((bar * 7) % 11) / 10}s` }} />)}</span><p>{'\u201cI\u2019ll send you our '}<mark>terms</mark>{' and a '}<mark>credit account form</mark>{'\u201d'}</p></div>{rows([['Terms of Business', 'Sent'], ['Credit account form', 'Sent'], ['CRM / ATS record', 'Updated']])}{foot('live', 'Done From This Call')}</>}
    {product.key === 'whatsapp' && <>{head('Megan Cole', 'WhatsApp and SMS')}<div className="jigsaw-demo-chat"><p>Are you free for a shift tomorrow?</p><p className="mine">Yes, what time?</p><p>7am at the main site.</p><p className="mine">See you there</p></div>{foot('live', 'Saved To Record')}</>}
    {product.key === 'microsoft365' && <>{head('Bright Path Foods', 'New email')}{rows([['Client order', 'Flagged'], ['Attachment', 'Filed'], ['Timesheet', 'Sent']])}{foot('live', 'Inbox Sorted')}</>}
    {product.key === 'automations' && <>{head('Aaron Blake', 'WhatsApp, SMS and email')}{rows([['WhatsApp message', 'Saved'], ['Email attachment', 'Filed'], ['CRM / ATS record', 'Updated']])}{foot('live', 'Record Updated')}</>}
  </div>;
}

export function ProductScreen({ slug, connect }: { slug: string; connect?: boolean }) {
  const product = PRODUCTS.find((item) => item.slug === slug), products = useProducts() || [], connections = useConnections();
  if (!product) return <div className="jigsaw-empty"><strong>This page could not be found</strong><Link className="jigsaw-link" href={ROOT}>Return to the overview</Link></div>;
  const live = liveConnections(product, connections);
  if (connect && !product.soon) return <ConnectScreen product={product} />;
  return <div className="jigsaw-full">
    <div className="jigsaw-full-top"><Link className="jigsaw-btn" href={`${ROOT}/products`}><ArrowLeft size={16} aria-hidden="true" />Back</Link><ProductStatus product={product} products={products} connections={connections} /></div>
    <div className="jigsaw-full-grid">
      <div className="jigsaw-full-copy">
        <ProductIcon product={product} size={32} />
        <h1>{product.name}</h1><p>{product.line}</p>
        <ul>{product.points.map((point) => <li key={point}><Check size={20} aria-hidden="true" />{point}</li>)}</ul>
        {!!live.length && <div className="jigsaw-live-list" aria-label="Connected systems">{live.map((item) => <span key={item.uid}><Check size={16} aria-hidden="true" />{item.name}</span>)}</div>}
        {product.soon ? <button type="button" className="jigsaw-btn jigsaw-btn-large" disabled>Connect</button> : <Link className="jigsaw-btn jigsaw-btn-primary jigsaw-btn-large" href={`${productPath(product.slug)}/connect`}>{connectLabel(product, connections)}</Link>}
      </div>
      <ProductDemo product={product} />
    </div>
  </div>;
}

// Examples to search. Those marked ready use the existing connection page; the rest use the API form.
export const SYSTEMS = [
  { group: 'CRM / ATS', tint: 'blue', icon: Database, names: ['JobAdder', 'Greenhouse', 'Ashby', 'RecruitCRM', 'Bullhorn', 'Zoho Recruit', 'Salesforce', 'HubSpot', 'Workable'] },
  { group: 'Email And Calendar', tint: 'amber', icon: Mail, names: ['Microsoft 365', 'Gmail', 'Google Calendar'] },
  { group: 'Messages', tint: 'mint', icon: MessageCircle, names: ['WhatsApp', 'Microsoft Teams', 'Slack'] },
  { group: 'Social Media', tint: 'red', icon: Share2, names: ['Facebook', 'Instagram', 'LinkedIn', 'TikTok', 'X', 'YouTube'] },
  { group: 'Accounts And Timesheets', tint: 'red', icon: BarChart3, names: ['Xero', 'Sage', 'QuickBooks', 'Timesheet Portal', 'Deputy', 'BrightHR'] },
];
const READY = ['JobAdder', 'Greenhouse', 'Ashby', 'RecruitCRM'];
export function findSystems(query: string) {
  const words = query.trim().toLowerCase();
  return SYSTEMS.map((group) => ({ ...group, names: group.names.filter((name) => !words || name.toLowerCase().includes(words) || group.group.toLowerCase().includes(words)) })).filter((group) => group.names.length);
}
const SIGN_IN = { api_key: 'API Key', basic: 'Username And Password', oauth2: 'Client ID And Secret' };
type SignIn = keyof typeof SIGN_IN;
const FIELDS = [['name', 'Name'], ['phone', 'Phone'], ['email', 'Email'], ['job', 'Job'], ['status', 'Status']];
/** Suggest the closest field name from the connected system; the client confirms it. */
export function suggestField(key: string, fields: string[]): string {
  const words: Record<string, string[]> = { name: ['full_name', 'name'], phone: ['mobile', 'phone', 'tel'], email: ['email', 'mail'], job: ['job', 'position', 'role'], status: ['status', 'stage'] };
  return (words[key] || []).map((word) => fields.find((field) => field.toLowerCase().includes(word))).find(Boolean) || '';
}

function ConnectScreen({ product }: { product: Product }) {
  const [query, setQuery] = useState('');
  const matches = (group: string) => Number(product.key === 'whatsapp' && ['Messages', 'Social Media'].includes(group));
  const choose = (system: string) => { setName(system); setStep(1); };
  const [step, setStep] = useState(0), [busy, setBusy] = useState(false), [failure, setFailure] = useState('');
  const [name, setName] = useState(''), [address, setAddress] = useState(''), [signIn, setSignIn] = useState<SignIn>('api_key'), [first, setFirst] = useState(''), [second, setSecond] = useState('');
  const [fields, setFields] = useState<string[]>([]), [mapping, setMapping] = useState<Record<string, string>>({});
  const credentials = signIn === 'api_key' ? { api_key: first } : signIn === 'basic' ? { username: first, password: second } : { client_id: first, client_secret: second };
  const connection = { product: product.key, name: name.trim(), base_url: address.trim(), auth_type: signIn, credentials };
  const run = async (work: () => Promise<void>) => { setBusy(true); setFailure(''); try { await work(); } catch (error) { setFailure((error as Error).message || 'Unable to connect. Check the details and try again.'); } finally { setBusy(false); } };
  const test = (event: FormEvent) => { event.preventDefault(); void run(async () => {
    const response = await jigsaw<{ ok: boolean; detail?: string; fields?: string[] }>('integrations/custom/test/', 'POST', connection);
    if (!response.ok) throw new Error(response.detail || 'The system did not accept these details.');
    const found = response.fields || [];
    setFields(found); setMapping(Object.fromEntries(FIELDS.map(([key]) => [key, suggestField(key, found)]))); setStep(2);
  }); };
  const finish = (event: FormEvent) => { event.preventDefault(); void run(async () => { await jigsaw('integrations/custom/', 'POST', { ...connection, mapping }); setFirst(''); setSecond(''); setStep(3); }); };
  const steps = ['Choose System', 'Sign In', 'Match Fields'];
  return <div className="jigsaw-full narrow">
    {step < 3 && (step ? <button type="button" className="jigsaw-btn" disabled={busy} onClick={() => { setFailure(''); setStep(step - 1); }}><ArrowLeft size={16} aria-hidden="true" />Back</button> : <Link className="jigsaw-btn" href={productPath(product.slug)}><ArrowLeft size={16} aria-hidden="true" />Back</Link>)}
    {step < 3 && <><h1>Connect {product.name} To</h1><ol className="jigsaw-steps">{steps.map((item, index) => <li key={item} aria-current={index === step ? 'step' : undefined} className={index < step ? 'done' : ''}><b>{index < step ? <Check size={15} /> : index + 1}</b>{item}</li>)}</ol></>}
    {failure && <div className="jigsaw-notice error" role="alert">{failure}</div>}
    {step === 0 && <>
      <form className="jigsaw-system-search" role="search" onSubmit={(event) => { event.preventDefault(); const found = findSystems(query).flatMap((group) => group.names); if (query.trim() && !found.length) choose(query.trim()); }}>
        <label className="jigsaw-search"><Search size={20} aria-hidden="true" /><input id="system-search" type="search" placeholder="Search any system" aria-label="Search any system" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <button className="jigsaw-btn jigsaw-btn-primary">Search</button>
      </form>
      {[...findSystems(query)].sort((a, b) => matches(b.group) - matches(a.group)).map((group) => <section className="jigsaw-system-group" key={group.group} aria-label={group.group}><h2>{group.group}</h2><div className="jigsaw-systems">{group.names.map((system) => {
        const Icon = group.icon, inside = <><span className={`jigsaw-product-icon ${group.tint}`} aria-hidden="true"><Icon size={18} /></span>{system}<ChevronRight size={18} aria-hidden="true" /></>;
        return READY.includes(system) ? <Link key={system} className="jigsaw-card" href="/dashboard/connect-ats">{inside}</Link> : <button key={system} type="button" className="jigsaw-card" onClick={() => choose(system)}>{inside}</button>;
      })}</div></section>)}
      <button type="button" className="jigsaw-system-any" onClick={() => choose(findSystems(query).length ? '' : query.trim())}><Plug size={20} aria-hidden="true" />{query.trim() && !findSystems(query).length ? `Connect ${query.trim()}` : 'Connect any other API'}<ChevronRight size={18} aria-hidden="true" /></button>
    </>}
    {step === 1 && <form className="jigsaw-card jigsaw-card-pad jigsaw-form" onSubmit={test}>
      <label className="jigsaw-field">System name<input id="connect-name" className="jigsaw-input" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label className="jigsaw-field">API address<input id="connect-address" className="jigsaw-input" type="url" required pattern="https://.*" title="Start with https://" placeholder="https://" value={address} onChange={(event) => setAddress(event.target.value)} /></label>
      <label className="jigsaw-field">Sign-in type<select id="connect-type" className="jigsaw-input" value={signIn} onChange={(event) => { setSignIn(event.target.value as SignIn); setFirst(''); setSecond(''); }}>{Object.entries(SIGN_IN).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label className="jigsaw-field">{signIn === 'api_key' ? 'API key' : signIn === 'basic' ? 'Username' : 'Client ID'}<input id="connect-first" className="jigsaw-input" type={signIn === 'api_key' ? 'password' : 'text'} autoComplete="off" required value={first} onChange={(event) => setFirst(event.target.value)} /></label>
      {signIn !== 'api_key' && <label className="jigsaw-field">{signIn === 'basic' ? 'Password' : 'Client secret'}<input id="connect-second" className="jigsaw-input" type="password" autoComplete="new-password" required value={second} onChange={(event) => setSecond(event.target.value)} /></label>}
      <button className="jigsaw-btn jigsaw-btn-primary jigsaw-btn-large" disabled={busy}>{busy ? 'Testing' : 'Test connection'}</button>
    </form>}
    {step === 2 && <form className="jigsaw-card jigsaw-card-pad jigsaw-form" onSubmit={finish}>
      {FIELDS.map(([key, label]) => <label className="jigsaw-match" key={key}><span>{label}</span><select id={`match-${key}`} className="jigsaw-input" required={key === 'name' || key === 'phone'} value={mapping[key] || ''} onChange={(event) => setMapping((current) => ({ ...current, [key]: event.target.value }))}><option value="">Not used</option>{fields.map((field) => <option key={field}>{field}</option>)}</select></label>)}
      <button className="jigsaw-btn jigsaw-btn-primary jigsaw-btn-large" disabled={busy}>{busy ? 'Connecting' : 'Connect'}</button>
    </form>}
    {step === 3 && <div className="jigsaw-connected" role="status"><span><i aria-hidden="true" /><Check size={48} aria-hidden="true" /></span><h1>Connected</h1><p>{product.name} and {name.trim()}</p><Link className="jigsaw-btn jigsaw-btn-primary jigsaw-btn-large" href={`${ROOT}/products`}>Finish</Link></div>}
  </div>;
}

export function NotInPlan() {
  return <div className="jigsaw-empty"><strong>Not In Your Plan</strong><Link className="jigsaw-btn jigsaw-btn-primary" href={`${ROOT}/products`}>Add products</Link></div>;
}
