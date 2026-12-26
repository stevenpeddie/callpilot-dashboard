'use client';

import Link from 'next/link';
import { createContext, useContext, useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowLeft, BarChart3, Check, ChevronDown, ChevronRight, Clock3, Database, Mail, MessageCircle, MessagesSquare, MessageSquareText, Mic, Phone, Plug, Plus, Search, Share2, Sparkles, TrendingUp, Voicemail, Zap } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { BrandIcon, hasBrandIcon } from './brand-icons';
import { TelnyxStatus } from './telnyx-status';
import { apiRequest, jigsaw, results, type Overview } from '@/services/jigsaw-service';
import { profileService } from '@/services/profile-service';

const ROOT = '/dashboard/ai-jigsaw';

/** Connection keys this business may use. Undefined means no plan filter, so everything shows. */
export const ProductsContext = createContext<string[] | undefined>(undefined);
export const useProducts = () => useContext(ProductsContext);

/** Which plan key opens a page. This only tidies the screen; the server enforces access. */
export function pageInPlan(products: string[] | undefined, page: string): boolean {
  if (!products || ['overview', 'products'].includes(page)) return true;
  if (page === 'sales') return products.includes('sales') || products.includes('sales-lane');
  if (page === 'timesheet-lane') return products.includes('timesheets') || products.includes(page);
  if (page === 'setup' || page === 'activity' || page === 'workspace' || page === 'mobile') return products.length > 0;
  return products.includes(({ cleanup: 'ats', availability: 'sales-lane', 'availability-agent': 'sales-lane', 'reference-checks': 'automations' } as Record<string, string>)[page] || page);
}

/** Clients see the name of the product they bought. */
export const clientName = (products: string[] | undefined, key: string, name: string) => products && key === 'ai-calls' ? 'AI Applicant Screening Call' : name;

/** The six boxes every client sees, in two rows of three. No prices are shown here. */
export const PRODUCTS: { key: string; slug: string; name: string; inside?: string; marks?: string[]; icon: typeof Phone; tint: string; soon?: boolean; line: string; points: string[] }[] = [
  { key: 'voip', slug: 'voip', name: 'VoIP', icon: Phone, tint: 'mint', line: 'Voice recognition automation', points: ['Say it and documents are sent', 'Call from your CRM / ATS', 'Every call saved to the record'] },
  { key: 'ai-calls', slug: 'screening', name: 'AI Call Agent', inside: 'AI Applicant Screening Call', icon: Mic, tint: 'blue', line: 'Pre-qualifies applicants 24/7', points: ['Asks your job questions', 'Collects their documents', 'Updates your CRM / ATS'] },
  { key: 'chatbot', slug: 'chatbot', name: 'Chatbot Agent', inside: 'Recruiter Chatbot', icon: MessageCircle, tint: 'red', soon: true, line: 'Screens applicants by WhatsApp', points: ['Asks your job questions', 'Collects their documents', 'Updates your CRM / ATS'] },
  { key: 'automations', slug: 'automation', name: 'Automation', icon: Zap, tint: 'amber', line: 'WhatsApp, SMS, Email to ATS / CRM', points: ['Messages saved to the record', 'Attachments filed for you', 'Missed calls followed up'] },
  { key: 'whatsapp', slug: 'messages', name: 'Messages', marks: ['WhatsApp', 'SMS'], icon: MessageSquareText, tint: 'mint', line: 'WhatsApp and SMS in one inbox', points: ['One chat for each contact', 'SMS if WhatsApp fails', 'Saved to your CRM / ATS'] },
  { key: 'microsoft365', slug: 'email', name: 'Email', marks: ['Microsoft', 'Google'], icon: Mail, tint: 'blue', line: 'Google and Microsoft mailboxes', points: ['New client orders flagged', 'Attachments filed for you', 'Timesheets sent to payroll'] },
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
function ProductIcon({ product, size = 28, single }: { product: Product; size?: number; single?: boolean }) {
  const Icon = product.icon, marks = product.marks || [];
  if (!marks.length) return <span className={`jigsaw-product-icon ${product.tint}`} aria-hidden="true"><i /><Icon size={size} /></span>;
  return <span className="jigsaw-product-icons" aria-hidden="true">{marks.slice(0, single ? 1 : 2).map((name, index) => <span key={name} className={`jigsaw-product-icon ${index ? (name === 'SMS' ? 'blue' : 'amber') : product.tint}`}><i /><BrandIcon name={name} size={size} /></span>)}</span>;
}
/** The provider's own mark where there is one, otherwise a plain icon. */
const MARK_NAMES: Record<string, string> = { 'Microsoft 365': 'Microsoft', 'Microsoft Teams': 'Microsoft', 'Google Reviews': 'Google' };
function SystemIcon({ name, icon: Icon, tint, size = 20 }: { name: string; icon: typeof Phone; tint: string; size?: number }) {
  const mark = MARK_NAMES[name] || name;
  return <span className={`jigsaw-product-icon ${tint}`} aria-hidden="true">{hasBrandIcon(mark) ? <BrandIcon name={mark} size={size} /> : <Icon size={size} />}</span>;
}

/** Every box around CallPilot opens the same dropdown: one line for each part, with its real status. A line without an href is shown but not linked. */
interface DropPage { name: string; href?: string; status?: 'Live' | 'Coming Soon' | 'Connect'; icon?: typeof Phone }
const LINE_TINTS = ['blue', 'red', 'amber', 'mint'];
/** The same colour on the box and in its dropdown. */
const MARK_TINTS: Record<string, string> = { WhatsApp: 'mint', SMS: 'blue', Microsoft: 'blue', Google: 'amber', Claude: 'amber', ChatGPT: 'mint', Grok: 'red' };
function DropTile({ name, icon, tint, marks, soon, live, pages, className = '', style }: { name: string; icon: typeof Phone; tint: string; marks?: string[][]; soon?: boolean; live?: boolean; pages: DropPage[]; className?: string; style?: CSSProperties }) {
  return <details className={`jigsaw-drop ${className}`} style={style}>
    <summary className="jigsaw-card jigsaw-system-tile" aria-label={live ? `${name}: Live` : soon ? `${name}: Coming Soon` : name}>{marks ? <span className="jigsaw-assistants" aria-hidden="true">{marks.map(([mark, color]) => <SystemIcon key={mark} name={mark} icon={icon} tint={color} />)}</span> : <SystemIcon name={name} icon={icon} tint={tint} />}<strong>{name}</strong>{soon && <span className="jigsaw-pill soon">Coming Soon</span>}{live && <i aria-hidden="true" />}<ChevronDown size={18} aria-hidden="true" /></summary>
    <DropPages pages={pages} icon={icon} />
  </details>;
}
function DropPages({ pages, icon }: { pages: DropPage[]; icon: typeof Phone }) {
  return <div>{pages.map((item, index) => { const inside = <><SystemIcon name={item.name} icon={item.icon || icon} tint={MARK_TINTS[item.name] || LINE_TINTS[index % 4]} size={14} /><span className="jigsaw-drop-name">{item.name}</span>{item.status && <span className={`jigsaw-pill ${item.status === 'Live' ? 'live' : item.status === 'Connect' ? 'ready' : 'soon'}`}>{item.status}</span>}</>;
      return item.href ? <Link key={item.name} href={item.href}>{inside}<ChevronRight size={16} aria-hidden="true" /></Link> : <p key={item.name}>{inside}</p>; })}</div>;
}
/** Everything for AI calls, opened from the AI Call Agent box. Give the conversational call an href when its page exists. */
export const AI_CALL_PAGES: DropPage[] = [
  { name: 'Applicant Screening Call', status: 'Live', href: `${ROOT}/products/screening` },
  { name: 'Conversational Screening Call', status: 'Coming Soon' },
  { name: 'AI Call Builder', href: '/dashboard/phone-call-flows' },
  { name: 'AI Call Flow Options', href: '/dashboard/ai-call-flow-options' },
  { name: 'Buy A Number', href: '/dashboard/phone-number-buy' },
  { name: 'Business Phone Numbers', href: '/dashboard/phone-numbers' },
  { name: 'AI Voices', href: '/dashboard/voices' },
  { name: 'Testing Screening', href: '/dashboard/testing-screening' },
  { name: 'Call Activity', href: '/dashboard/call-logs' },
];
/** Everything opened from the Automation box. Give CV Formatter an href when its page exists. */
export const AUTOMATION_PAGES: DropPage[] = [
  { name: 'Onboarding', status: 'Live', href: `${ROOT}/automations?open=Onboarding` },
  { name: 'Documents Request', status: 'Live', href: `${ROOT}/automations?open=Documents` },
  { name: 'Reference Checks', status: 'Coming Soon', href: `${ROOT}/reference-checks` },
  { name: 'CV Formatter', status: 'Coming Soon' },
];
/** Every chatbot, opened from the Chatbot Agent box. Add each new one here. */
export const CHATBOT_PAGES: DropPage[] = [
  { name: 'Recruiter Chatbot', status: 'Coming Soon', href: `${ROOT}/products/chatbot` },
];
/** Which systems this business has joined. Undefined until the server has answered, so nothing is called Live on a guess. */
type Joined = Record<string, boolean> | undefined;
function useJoined() {
  const [ats, setAts] = useState<Joined>(), [providers, setProviders] = useState<Joined>();
  useEffect(() => {
    let active = true;
    apiRequest<{ results?: { name: string; is_connected: boolean }[] }>('/organizations/platform/').then((data) => { if (active) setAts(Object.fromEntries((data.results || []).map((item) => [item.name, item.is_connected]))); }).catch(() => undefined);
    jigsaw<{ results?: { provider: string; enabled: boolean; status: string }[] }>('integrations/connections/').then((data) => { if (active) setProviders(Object.fromEntries((data.results || []).map((item) => [item.provider, item.enabled && item.status === 'connected']))); }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  return { ats, providers };
}
const joinedStatus = (joined: Joined, key: string): DropPage['status'] => joined && (joined[key] ? 'Live' : 'Connect');
/** The CRM / ATS systems CallPilot connects to, joined ones first. Add each new one here. */
const ATS_NAMES = ['JobAdder', 'Greenhouse', 'Ashby', 'RecruitCRM'];
export const atsPages = (joined: Joined): DropPage[] => [...ATS_NAMES].sort((a, b) => Number(!!joined?.[b]) - Number(!!joined?.[a])).map((name) => ({ name, status: joinedStatus(joined, name), href: joined?.[name] ? `${ROOT}/ats` : '/dashboard/connect-ats' }));
export const voipPages = (live: boolean): DropPage[] => live ? [
  { name: 'Phone', href: `${ROOT}/workspace/phone` },
  { name: 'Calls', icon: Clock3, href: `${ROOT}/workspace/calls` },
  { name: 'Voicemail', icon: Voicemail, href: `${ROOT}/workspace/voicemail` },
] : [{ name: 'Phone', status: 'Connect', href: productPath('voip') }];
export const messagePages = (live: boolean): DropPage[] => ['WhatsApp', 'SMS'].map((name) => ({ name, status: live ? 'Live' : 'Connect', href: live ? `${ROOT}/workspace/messages` : productPath('messages') }));
/** Google has no sign-in on the server yet. */
export const emailPages = (live: boolean): DropPage[] => [
  { name: 'Microsoft', status: live ? 'Live' : 'Connect', href: live ? `${ROOT}/microsoft365` : productPath('email') },
  { name: 'Google', status: 'Coming Soon' },
];
type DropProps = { plan?: string[]; className?: string; style?: CSSProperties };
const inPlan = (plan: string[] | undefined, key: string) => !plan || plan.includes(key);
/** Sales: marked Coming Soon. Its dropdown opens the pages this business already has. */
export function SalesAgentsBox({ plan, ...rest }: DropProps) {
  return <DropTile name="Sales" icon={TrendingUp} tint="amber" soon pages={[['sales-lane', 'Sales Lane'], ['availability', 'Availability Agent', 'sales-lane'], ['tender-lane', 'Tender Lane']].map(([page, name, key = page]) => ({ name, href: inPlan(plan, key) ? `${ROOT}/${page}` : undefined }))} {...rest} />;
}
/** Timesheets: the connected Timesheet Portal, and Timesheet Lane while it is marked Coming Soon. */
export function TimesheetsBox({ plan, live, ...rest }: DropProps & { live: boolean }) {
  return <DropTile name="Timesheets" icon={Clock3} tint="red" live={live} pages={[
    { name: 'Timesheet Portal', status: live ? 'Live' : 'Connect', href: inPlan(plan, 'timesheets') ? `${ROOT}/timesheets` : productPath('automation/connect') },
    { name: 'Timesheet Lane', status: 'Coming Soon', href: inPlan(plan, 'timesheets') ? `${ROOT}/timesheet-lane` : undefined },
  ]} {...rest} />;
}

/** Businesses the Accounts Agent runs for. It is Coming Soon for everyone else. */
const ACCOUNTS_AGENT_BUSINESSES = ['8ff52102-fcc8-4e9c-bfee-09190cf9b899'];
/** Financials: the connected Xero, and the Accounts Agent. */
export function FinancialsBox({ plan, business = '', live, ...rest }: DropProps & { business?: string; live: boolean }) {
  return <DropTile name="Financials" icon={BarChart3} tint="mint" live={live} pages={[
    { name: 'Xero', status: live ? 'Live' : 'Connect', href: inPlan(plan, 'xero') ? `${ROOT}/xero` : productPath('automation/connect') },
    live && ACCOUNTS_AGENT_BUSINESSES.includes(business) ? { name: 'Accounts Agent', status: 'Live', href: `${ROOT}/xero` } : { name: 'Accounts Agent', status: 'Coming Soon' },
  ]} {...rest} />;
}

/** AI Assistant: each one shows its own connection. Grok has no connection on the server yet. */
const ASSISTANTS = [['Claude', 'amber'], ['ChatGPT', 'mint'], ['Grok', 'red']];
export const assistantPages = (joined: Joined): DropPage[] => [
  { name: 'Claude', status: joinedStatus(joined, 'anthropic'), href: `${ROOT}/ai` },
  { name: 'ChatGPT', status: joinedStatus(joined, 'openai'), href: `${ROOT}/ai` },
  { name: 'Grok', status: 'Coming Soon' },
];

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
    <SalesAgentsBox plan={products} />
  </div>;
}

// Systems behind the six boxes. Messages and Email have boxes of their own, so they are not repeated here.
type SystemTile = { name: string; layer?: string; icon: typeof Phone; tint: string };
const AI_TILES: SystemTile[] = [
  { name: 'AI Assistant', layer: 'ai', icon: Sparkles, tint: 'mint' },
  { name: 'Any API', icon: Plug, tint: 'blue' },
];
const SYSTEM_TILES: SystemTile[] = [
  { name: 'CRM / ATS', layer: 'ats', icon: Database, tint: 'blue' },
  { name: 'Timesheets', layer: 'timesheets', icon: Clock3, tint: 'red' },
  { name: 'Financials', layer: 'xero', icon: BarChart3, tint: 'mint' },
  { name: 'Sales', icon: TrendingUp, tint: 'amber' },
];
const WORKING_PAGE: Record<string, string> = { voip: `${ROOT}/workspace/phone`, 'ai-calls': productPath('screening'), automations: `${ROOT}/automations`, whatsapp: `${ROOT}/workspace/messages`, microsoft365: `${ROOT}/microsoft365` };

/** Place a card on the 1144 by 640 map, in percentages so it scales with the page. */
const spot = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: `${x / 11.44}%`, top: `${y / 6.4}%`, width: `${w / 11.44}%`, height: `${h / 6.4}%` });
/** Branches from CallPilot to each card. Solid and moving means live, dashed means ready to connect. */
function MapLines({ live, products }: { live: boolean[]; products: boolean[] }) {
  const row = (index: number) => {
    const x = 137 + 290 * index, left = index < 2, outer = index === 0 || index === 3, start = 572 + (left ? -1 : 1) * (outer ? 21 : 7), turn = left ? -12 : 12;
    const y = (value: number) => 640 - value, lane = outer ? 104 : 86;
    return `M${start} ${y(320)}V${y(lane + 12)}Q${start} ${y(lane)} ${start + turn} ${y(lane)}H${x - turn}Q${x} ${y(lane)} ${x} ${y(lane - 12)}V${y(70)}`;
  };
  const side = (index: number) => {
    const right = index > 2, place = index % 3, x = (value: number) => right ? 1144 - value : value, y = 172 + place * 148, start = 320 + (place - 1) * 14, turn = place === 0 ? 12 : -12;
    return place === 1 ? `M572 320H${x(306)}` : `M572 ${start}H${x(406)}Q${x(394)} ${start} ${x(394)} ${start - turn}V${y + turn}Q${x(394)} ${y} ${x(382)} ${y}H${x(306)}`;
  };
  // Two wide boxes along the top, one line up to the middle of each.
  const top = (index: number) => { const x = index ? 862 : 282, start = index ? 583 : 561, turn = index ? 12 : -12; return `M${start} 320V107Q${start} 95 ${start + turn} 95H${x - turn}Q${x} 95 ${x} 83V70`; };
  const lines = [...AI_TILES.map((item, index) => ({ path: top(index), tint: item.tint, live: live[index] })), ...PRODUCTS.map((item, index) => ({ path: side(index), tint: item.tint, live: products[index] })), ...SYSTEM_TILES.map((item, index) => ({ path: row(index), tint: item.tint, live: live[index + AI_TILES.length] }))];
  return <svg className="jigsaw-map-lines" viewBox="0 0 1144 640" aria-hidden="true">
    <defs>{['blue', 'red', 'mint', 'amber'].map((tint) => <marker key={tint} id={`map-arrow-${tint}`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.6" markerHeight="3.6" orient="auto"><path d="M0 0L10 5L0 10z" style={{ fill: `var(--${tint})`, strokeDasharray: 'none' }} /></marker>)}</defs>
    {lines.map((line, index) => <g key={index} stroke={`var(--${line.tint})`} className={line.live ? 'live' : undefined}><path d={line.path} markerEnd={`url(#map-arrow-${line.tint})`} />{line.live && <path className="pulse" d={line.path} style={{ animationDelay: `${-index * 0.23}s` }} />}</g>)}
  </svg>;
}

/** The clean home page once a business is connected. Figures and charts are one click away in Activity. */
export function JigsawHome({ overview }: { overview: Overview }) {
  const connections = useConnections(), products = overview.products;
  const [conversationalScreening, setConversationalScreening] = useState(false);
  useEffect(() => {
    let active = true;
    profileService.getOrganization().then(({ data }) => {
      if (active) setConversationalScreening(data?.conversational_screening_enabled === true);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  const callPages = AI_CALL_PAGES.map((page): DropPage =>
    conversationalScreening && page.name === 'Conversational Screening Call'
      ? { ...page, href: '/dashboard/conversational-screening' } // opens for testing; stays Coming Soon until Steven says it is live
      : page,
  );
  const on = (key: string) => (!products || products.includes(key)) && overview.layers.some((layer) => layer.key === key && layer.enabled && layer.status === 'connected');
  const live = (key: string) => key === 'automations' ? (!products || products.includes(key)) && ['ats', 'whatsapp', 'microsoft365'].some(on) : on(key);
  const joined = useJoined();
  const pagesFor = (key: string): DropPage[] => ({ voip: () => voipPages(live('voip')), 'ai-calls': () => live('ai-calls') ? callPages : [{ name: 'Applicant Screening Call', status: 'Connect' as const, href: productPath('screening') }], chatbot: () => CHATBOT_PAGES, automations: () => live('automations') ? AUTOMATION_PAGES : [{ name: 'Automation', status: 'Connect' as const, href: productPath('automation') }], whatsapp: () => messagePages(live('whatsapp')), microsoft365: () => emailPages(live('microsoft365')) } as Record<string, () => DropPage[]>)[key]();
  // One dropdown open at a time. Pressing anywhere else, or Escape, closes it.
  useEffect(() => {
    const close = (event: Event) => { if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
      document.querySelectorAll<HTMLDetailsElement>('.jigsaw-overview .jigsaw-drop[open]').forEach((item) => { if (event instanceof KeyboardEvent || !item.contains(event.target as Node)) item.open = false; }); };
    document.addEventListener('click', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', close); };
  }, []);
  // Open on the branches once enough is connected to fill them; a newer account opens on the boxes.
  const liveCount = PRODUCTS.filter((item) => !item.soon && live(item.key)).length;
  const [chosen, setView] = useState<'boxes' | 'connected'>(), view = chosen || (liveCount > 3 ? 'connected' : 'boxes');
  const extra = [...new Set(connections.filter((item) => item.status === 'connected').map((item) => item.name))];
  const tile = (item: SystemTile, className = '', style?: CSSProperties) => { if (item.name === 'Sales') return <SalesAgentsBox key={item.name} plan={products} className={className} style={style} />;
    if (item.name === 'Timesheets') return <TimesheetsBox key={item.name} plan={products} live={on('timesheets')} className={className} style={style} />;
    if (item.name === 'Financials') return <FinancialsBox key={item.name} plan={products} business={overview.organization?.uid} live={on('xero')} className={className} style={style} />;
    if (item.name === 'CRM / ATS') return <DropTile key={item.name} name={item.name} icon={item.icon} tint={item.tint} live={on('ats')} pages={atsPages(joined.ats)} className={className} style={style} />;
    if (item.name === 'AI Assistant') return <DropTile key={item.name} name={item.name} icon={item.icon} tint={item.tint} marks={ASSISTANTS} live={on('ai')} pages={assistantPages(joined.providers)} className={`jigsaw-drop-down jigsaw-tile-wide ${className}`} style={style} />;
    return <DropTile key={item.name} name={item.name} icon={item.icon} tint={item.tint} live={extra.length > 0} pages={[...extra.map((name): DropPage => ({ name, status: 'Live' })), { name: 'Connect Any System', status: 'Coming Soon' }]} className={`jigsaw-drop-down jigsaw-tile-wide ${className}`} style={style} />; };
  return <div className="jigsaw-overview">
    <header className="jigsaw-heading"><h1>Your Dashboard</h1><div className="jigsaw-header-actions"><div className="jigsaw-view" role="group" aria-label="Dashboard view">{([['boxes', 'Boxes'], ['connected', 'Connected']] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}>{label}</button>)}</div><Link className="jigsaw-btn" href={`${ROOT}/activity`}>View activity</Link><Link className="jigsaw-btn jigsaw-btn-primary" href={`${ROOT}/workspace/calls`}>Open workspace</Link></div></header>
    {view === 'connected' && <div className="jigsaw-map" role="group" aria-label="Everything connected to CallPilot">
      <MapLines live={[...AI_TILES, ...SYSTEM_TILES].map((item) => !!item.layer && on(item.layer))} products={PRODUCTS.map((item) => !item.soon && live(item.key))} />
      <div className="jigsaw-map-hub"><img src="/callpilot-mark.png" alt="" /><strong>CallPilot</strong></div>
      {AI_TILES.map((item, index) => tile(item, 'jigsaw-map-node', spot(580 * index, 0, 564, 64)))}
      {PRODUCTS.map((item, index) => { const isLive = !item.soon && live(item.key);
        return <details key={item.key} className={`jigsaw-drop jigsaw-map-node jigsaw-drop-down${index < 3 ? '' : ' jigsaw-map-right'}`} style={spot(index < 3 ? 0 : 844, 120 + (index % 3) * 148, 300, 104)}><summary className="jigsaw-card jigsaw-map-product" aria-label={`${item.name}: ${isLive ? 'Live' : item.soon ? 'Coming Soon' : 'Connect'}`}><ProductIcon product={item} size={24} /><span><strong>{item.name}</strong>{isLive ? <span className="jigsaw-pill live"><i aria-hidden="true" />Live</span> : <span className="jigsaw-pill soon">{item.soon ? 'Coming Soon' : 'Connect'}</span>}</span><ChevronDown size={18} aria-hidden="true" /></summary><DropPages pages={pagesFor(item.key)} icon={item.icon} /></details>; })}
      {SYSTEM_TILES.map((item, index) => tile(item, 'jigsaw-map-node', spot(290 * index, 576, 274, 64)))}
    </div>}
    <div className={view === 'connected' ? 'jigsaw-boxes-view alternate' : 'jigsaw-boxes-view'}><div className="jigsaw-products compact">{PRODUCTS.map((item) => { const isLive = !item.soon && live(item.key);
      return <section key={item.key} className={`jigsaw-card ${item.tint} jigsaw-has-drop`} aria-label={item.name}>
        <Link className="jigsaw-product-open" href={isLive ? WORKING_PAGE[item.key] : productPath(item.slug)} aria-label={`Open ${item.name}`} />
        <span className="jigsaw-product-top"><ProductIcon product={item} />{isLive && item.key === 'voip' ? <TelnyxStatus /> : isLive ? <span className="jigsaw-pill live"><i aria-hidden="true" />Live</span> : <ProductStatus product={item} products={products || []} connections={connections} />}</span>
        <strong>{item.name}</strong><span>{item.line}</span>
        <details className="jigsaw-drop jigsaw-drop-down"><summary className={`jigsaw-btn${item.soon ? '' : ' jigsaw-btn-primary'}`} aria-label={`${isLive ? 'Open' : item.soon ? 'View' : 'Connect'} ${item.name}`}>{isLive ? 'Open' : item.soon ? 'View' : 'Connect'}<ChevronDown size={16} aria-hidden="true" /></summary><DropPages pages={pagesFor(item.key)} icon={item.icon} /></details>
      </section>; })}</div>
    <section className="jigsaw-connected-systems" aria-label="Connected systems">
      <header><h2>Connected Systems</h2><Link className="jigsaw-btn" href={`${productPath('automation')}/connect`}>Connect to</Link></header>
      <div>{[...SYSTEM_TILES, ...AI_TILES].map((item) => tile(item))}
        {extra.map((name) => <span key={name} className="jigsaw-card jigsaw-system-tile"><span className="jigsaw-product-icon blue" aria-hidden="true"><Plug size={20} /></span><strong>{name}</strong><i aria-hidden="true" /></span>)}</div>
    </section></div>
  </div>;
}

/** Ten recruiter questions at speed: ticked answers on a call, or a WhatsApp chat. The names are made up. */
const QUESTIONS: [string, string][] = [
  ['Right to work in the UK?', 'Yes'], ['Forklift licence?', 'Counterbalance'], ['Years of experience?', '5 years'], ['Available to start?', 'Monday'], ['Night shifts?', 'Yes'],
  ['Weekends?', 'Yes'], ['Own transport?', 'Yes'], ['Pay expected?', '\u00a315 an hour'], ['Two references?', 'Yes'],
];
const LAST_QUESTION: Record<string, [string, string]> = { 'ai-calls': ['WhatsApp for your documents?', 'Yes'], chatbot: ['Photo of your licence?', 'Sent'] };
function AgentDemo({ product }: { product: Product }) {
  const chat = product.key === 'chatbot', questions = [...QUESTIONS, LAST_QUESTION[product.key]], total = questions.length, last = chat ? total * 2 : total;
  const [step, setStep] = useState(last);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setStep(0);
    // Hold the finished result for a moment, then start again.
    const timer = window.setInterval(() => setStep((value) => value >= last + (chat ? 14 : 8) ? 0 : value + 1), chat ? 190 : 330);
    return () => window.clearInterval(timer);
  }, [chat, last]);
  const shown = Math.min(step, last), answered = chat ? Math.floor(shown / 2) : shown, done = shown === last;
  return <div className={`jigsaw-demo jigsaw-agent-demo ${product.tint}`} aria-hidden="true">
    <header><ProductIcon product={product} size={22} single /><div><strong>{chat ? 'Aaron Blake' : 'Priya Shah'}</strong><span>{chat ? 'WhatsApp' : 'Forklift Driver'}</span></div>
      <span className="jigsaw-agent-count"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="26" /><circle cx="30" cy="30" r="26" pathLength={total} strokeDasharray={`${answered} ${total}`} /></svg><b>{answered}</b></span></header>
    {chat ? <div className="jigsaw-agent-window"><div className="jigsaw-demo-chat">{questions.flat().slice(0, shown).map((text, index) => <p key={index} className={index % 2 ? 'mine' : undefined}>{text}</p>)}</div></div>
      : <div className="jigsaw-agent-window"><ul>{questions.slice(0, shown).map(([text, answer]) => <li key={text}>{text}<b><Check size={14} />{answer}</b></li>)}</ul></div>}
    <footer className={done ? 'done' : undefined}><span className={`jigsaw-pill ${chat ? 'live' : 'soon'}`}><i />{chat ? 'Documents Received' : 'Documents Requested'}</span></footer>
  </div>;
}

/** A short looping picture of the product working. The names are made up. */
function ProductDemo({ product }: { product: Product }) {
  const [round, setRound] = useState(0);
  useEffect(() => { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; const timer = window.setInterval(() => setRound((value) => value + 1), 6500); return () => window.clearInterval(timer); }, []);
  const head = (title: string, detail: string) => <header><ProductIcon product={product} size={22} single /><div><strong>{title}</strong><span>{detail}</span></div></header>;
  const foot = (tone: string, text: string) => <footer><span className={`jigsaw-pill ${tone}`}><i />{text}</span></footer>;
  const rows = (items: [string, string][]) => <ul>{items.map(([text, answer]) => <li key={text}>{text}<b><Check size={14} />{answer}</b></li>)}</ul>;
  return <div className={`jigsaw-demo ${product.tint}`} key={round} aria-hidden="true">
    {product.key === 'voip' && <>{head('Harbour Joinery', 'Live call 0:42')}<div className="jigsaw-demo-voice"><span>{Array.from({ length: 32 }, (_, bar) => <i key={bar} style={{ animationDelay: `${-((bar * 7) % 11) / 10}s` }} />)}</span><p>{'\u201cI\u2019ll send you our '}<mark>terms</mark>{' and a '}<mark>credit account form</mark>{'\u201d'}</p></div>{rows([['Terms of Business', 'Sent'], ['Credit account form', 'Sent'], ['CRM / ATS record', 'Updated']])}{foot('live', 'Done From This Call')}</>}
    {product.key === 'whatsapp' && <>{head('Megan Cole', 'WhatsApp and SMS')}<div className="jigsaw-demo-chat"><p>Are you free for a shift tomorrow?</p><p className="mine">Yes, what time?</p><p>7am at the main site.</p><p className="mine">See you there</p></div>{foot('live', 'Saved To Record')}</>}
    {product.key === 'microsoft365' && <>{head('Bright Path Foods', 'New email')}{rows([['Client order', 'Flagged'], ['Attachment', 'Filed'], ['Timesheet', 'Sent']])}{foot('live', 'Inbox Sorted')}</>}
    {product.key === 'automations' && <>{head('Aaron Blake', 'WhatsApp, SMS and email')}{rows([['WhatsApp message', 'Saved'], ['Email attachment', 'Filed'], ['CRM / ATS record', 'Updated']])}{foot('live', 'Record Updated')}</>}
  </div>;
}

export function ProductScreen({ slug, connect }: { slug: string; connect?: boolean }) {
  const product = PRODUCTS.find((item) => item.slug === slug), plan = useProducts(), products = plan || [], connections = useConnections();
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
        {product.inside && <Link className="jigsaw-card jigsaw-agent-link" href={!product.soon && (!plan || plan.includes(product.key)) ? '/dashboard/phone-call-flows' : `${productPath(product.slug)}${product.soon ? '' : '/connect'}`} aria-disabled={product.soon || undefined}><strong>{product.inside}</strong>{product.soon ? <span className="jigsaw-pill soon"><i aria-hidden="true" />Coming Soon</span> : <ChevronRight size={20} aria-hidden="true" />}</Link>}
        {product.key === 'ai-calls' && <>{(!plan || plan.includes(product.key)) && <Link className="jigsaw-card jigsaw-agent-link" href="/dashboard/testing-screening"><strong>Testing Screening</strong><ChevronRight size={20} aria-hidden="true" /></Link>}
          <span className="jigsaw-card jigsaw-agent-link"><strong>Conversational Screening Call</strong><span className="jigsaw-pill soon"><i aria-hidden="true" />Coming Soon</span></span></>}
        {!!live.length && <div className="jigsaw-live-list" aria-label="Connected systems">{live.map((item) => <span key={item.uid}><Check size={16} aria-hidden="true" />{item.name}</span>)}</div>}
        {product.soon ? <button type="button" className="jigsaw-btn jigsaw-btn-large" disabled>Connect</button> : <Link className="jigsaw-btn jigsaw-btn-primary jigsaw-btn-large" href={`${productPath(product.slug)}/connect`}>{connectLabel(product, connections)}</Link>}
      </div>
      {product.inside ? <AgentDemo product={product} /> : <ProductDemo product={product} />}
    </div>
    {product.key === 'voip' && <ChannelGrid slug={product.slug} />}
  </div>;
}

/** Channels that use the provider's own sign-in, not an API key. */
const CHANNELS = [
  { name: 'Facebook', tint: 'blue' }, { name: 'Instagram', tint: 'red' }, { name: 'LinkedIn', tint: 'blue' }, { name: 'TikTok', tint: 'mint' }, { name: 'X', tint: 'amber' }, { name: 'YouTube', tint: 'red' },
  { name: 'Gmail', tint: 'red' }, { name: 'Telegram', tint: 'blue' }, { name: 'Live Chat', tint: 'mint' }, { name: 'Google Reviews', tint: 'amber' }, { name: 'Slack', tint: 'red' }, { name: 'Google Calendar', tint: 'mint' },
];
const ChannelIcon = ({ channel, size }: { channel: typeof CHANNELS[number]; size?: number }) => <SystemIcon name={channel.name} icon={MessagesSquare} tint={channel.tint} size={size} />;
function ChannelGrid({ slug }: { slug: string }) {
  return <section className="jigsaw-channels" aria-label="Connect 12+ channels"><h2>Connect 12+ Channels</h2><div>{CHANNELS.map((item) => <Link key={item.name} className="jigsaw-card" href={`${productPath(slug)}/connect?system=${encodeURIComponent(item.name)}`} aria-label={`Connect ${item.name}`}><ChannelIcon channel={item} /><strong>{item.name}</strong><Plus className="jigsaw-add" size={20} aria-hidden="true" /></Link>)}</div></section>;
}

// Examples to search. Those marked ready use the existing connection page; the rest use the API form.
export const SYSTEMS = [
  { group: 'CRM / ATS', tint: 'blue', icon: Database, names: ['JobAdder', 'Greenhouse', 'Ashby', 'RecruitCRM', 'Bullhorn', 'Zoho Recruit', 'Salesforce', 'HubSpot', 'Workable'] },
  { group: 'Email And Calendar', tint: 'amber', icon: Mail, names: ['Microsoft 365', 'Gmail', 'Google Calendar'] },
  { group: 'Messages', tint: 'mint', icon: MessageCircle, names: ['WhatsApp', 'Microsoft Teams', 'Slack', 'Telegram', 'Live Chat', 'Google Reviews'] },
  { group: 'Social Media', tint: 'red', icon: Share2, names: ['Facebook', 'Instagram', 'LinkedIn', 'TikTok', 'X', 'YouTube'] },
  { group: 'AI Assistants', tint: 'blue', icon: Sparkles, names: ['ChatGPT', 'Claude', 'Grok'] },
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
  const [channel, setChannel] = useState<typeof CHANNELS[number]>(), [requested, setRequested] = useState(false);
  const choose = (system: string) => { const found = CHANNELS.find((item) => item.name === system); if (found) { setRequested(false); setChannel(found); return; } setName(system); setStep(1); };
  const wanted = useSearchParams()?.get('system');
  useEffect(() => { if (wanted) choose(wanted); }, [wanted]);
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
  if (channel) return <div className="jigsaw-full narrow">
    <button type="button" className="jigsaw-btn" disabled={busy} onClick={() => { setFailure(''); setChannel(undefined); }}><ArrowLeft size={16} aria-hidden="true" />Back</button>
    {failure && <div className="jigsaw-notice error" role="alert">{failure}</div>}
    <section className="jigsaw-card jigsaw-channel-sign-in"><ChannelIcon channel={channel} size={34} /><h1>Connect {channel.name}</h1>{requested ? <span className="jigsaw-pill soon" role="status"><i aria-hidden="true" />Requested</span> : <button type="button" className="jigsaw-btn jigsaw-btn-primary jigsaw-btn-large" disabled={busy} onClick={() => void run(async () => { const response = await jigsaw<{ url?: string }>('integrations/custom/authorise/', 'POST', { product: product.key, name: channel.name }); if (response.url) window.location.assign(response.url); else setRequested(true); })}>Sign in</button>}</section>
  </div>;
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
        const Icon = group.icon, inside = <><SystemIcon name={system} icon={Icon} tint={group.tint} size={18} />{system}<ChevronRight size={18} aria-hidden="true" /></>;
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
