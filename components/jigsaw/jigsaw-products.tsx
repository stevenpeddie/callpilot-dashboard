'use client';

import Link from 'next/link';
import { createContext, useContext, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRightLeft, Check, ChevronRight, MessageCircle, Mic, MicOff, Pause, Phone, Plug, Zap } from 'lucide-react';
import { jigsaw, results } from '@/services/jigsaw-service';

const ROOT = '/dashboard/ai-jigsaw';

/** Connection keys this business may use. Undefined means no plan filter, so everything shows. */
export const ProductsContext = createContext<string[] | undefined>(undefined);
export const useProducts = () => useContext(ProductsContext);

/** Which plan key opens a page. This only tidies the screen; the server enforces access. */
export function pageInPlan(products: string[] | undefined, page: string): boolean {
  if (!products || ['overview', 'products'].includes(page)) return true;
  if (page === 'setup' || page === 'workspace' || page === 'mobile') return products.length > 0;
  return products.includes(page === 'cleanup' ? 'ats' : page);
}

/** Clients see the name of the product they bought. */
export const clientName = (products: string[] | undefined, key: string, name: string) => products && key === 'ai-calls' ? 'Applicant Screening Call' : name;

/** The four products a new client sees. No prices are shown here. */
export const PRODUCTS = [
  { key: 'voip', slug: 'voip', name: 'VoIP', icon: Phone, tint: 'mint', line: 'Business calls on your own number', points: ['Hold, mute and transfer', 'Voicemail', 'Call recording'] },
  { key: 'ai-calls', slug: 'screening', name: 'Applicant Screening Call', icon: Mic, tint: 'blue', line: 'Calls and qualifies applicants 24/7', points: ['Asks your job questions', 'Collects documents by SMS or WhatsApp', 'Updates your CRM / ATS'] },
  { key: 'automations', slug: 'automation', name: 'Automation', icon: Zap, tint: 'amber', line: 'Your calls and messages do the admin', points: ['Call from your CRM / ATS', 'Voice commands send documents', 'Calls, WhatsApp and SMS saved to the record'] },
  { key: 'chatbot', slug: 'chatbot', name: 'Recruiter Chatbot', icon: MessageCircle, tint: 'red', soon: true, line: 'Qualifies applicants by WhatsApp and SMS', points: ['Asks your job questions', 'Collects documents in the chat', 'Updates your CRM / ATS'] },
];
type Product = typeof PRODUCTS[number];
export const productPath = (slug: string) => `${ROOT}/products/${slug}`;

interface CustomConnection { uid: string; product: string; name: string; status: string }
function useConnections() {
  const [items, setItems] = useState<CustomConnection[]>([]);
  useEffect(() => { let active = true; jigsaw('integrations/custom/').then((data) => { if (active) setItems(results<CustomConnection>(data)); }).catch(() => undefined); return () => { active = false; }; }, []);
  return items;
}
function ProductStatus({ product, products, connections }: { product: Product; products: string[]; connections: CustomConnection[] }) {
  if (product.soon) return <span className="jigsaw-pill soon"><i aria-hidden="true" />Coming Soon</span>;
  if (connections.some((item) => item.product === product.key && item.status === 'connected')) return <span className="jigsaw-pill connected"><i aria-hidden="true" />Connected</span>;
  return products.includes(product.key) ? <span className="jigsaw-pill ready"><i aria-hidden="true" />Active</span> : null;
}
function ProductIcon({ product, size = 28 }: { product: Product; size?: number }) {
  const Icon = product.icon;
  return <span className={`jigsaw-product-icon ${product.tint}`} aria-hidden="true"><i /><Icon size={size} /></span>;
}

/** Four boxes. Each one opens full screen. */
export function JigsawProducts({ products = [] }: { products?: string[] }) {
  const connections = useConnections();
  return <div className="jigsaw-overview">
    <header className="jigsaw-heading"><h1>{products.length ? 'Add Products' : 'Choose Your Products'}</h1></header>
    <div className="jigsaw-products">{PRODUCTS.map((item) => <section key={item.key} className="jigsaw-card" aria-label={item.name}>
      <Link className="jigsaw-product-open" href={productPath(item.slug)} aria-label={`Open ${item.name}`} />
      <span className="jigsaw-product-top"><ProductIcon product={item} /><ProductStatus product={item} products={products} connections={connections} /></span>
      <strong>{item.name}</strong><span>{item.line}</span>
      {!item.soon && <Link className="jigsaw-btn jigsaw-btn-primary" href={`${productPath(item.slug)}/connect`} aria-label={`Connect ${item.name}`}>Connect</Link>}
    </section>)}</div>
  </div>;
}

/** A short looping picture of the product working. The names are made up. */
function ProductDemo({ product }: { product: Product }) {
  const [round, setRound] = useState(0);
  useEffect(() => { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; const timer = window.setInterval(() => setRound((value) => value + 1), 6500); return () => window.clearInterval(timer); }, []);
  const head = (title: string, detail: string) => <header><ProductIcon product={product} size={22} /><div><strong>{title}</strong><span>{detail}</span></div></header>;
  const rows = (items: [string, string][]) => <ul>{items.map(([text, answer]) => <li key={text}>{text}<b><Check size={14} />{answer}</b></li>)}</ul>;
  return <div className={`jigsaw-demo ${product.tint}`} key={round} aria-hidden="true">
    {product.key === 'ai-calls' && <>{head('Priya Shah', 'Forklift Driver')}{rows([['Right to work?', 'Yes'], ['Forklift licence?', 'Yes'], ['Able to travel to site?', 'Yes']])}<footer><span className="jigsaw-pill soon"><i />Documents Requested</span></footer></>}
    {product.key === 'chatbot' && <>{head('Aaron Blake', 'WhatsApp')}<div className="jigsaw-demo-chat"><p>Hi Aaron, do you have a forklift licence?</p><p className="mine">Yes</p><p>Please reply with a photo of it.</p><p className="mine">Photo sent</p></div></>}
    {product.key === 'voip' && <>{head('Harbour Joinery', 'Connected 0:42')}<div className="jigsaw-demo-keys">{[[Pause, 'Hold'], [MicOff, 'Mute'], [ArrowRightLeft, 'Transfer']].map(([Icon, name]) => { const Key = Icon as typeof Phone; return <span key={name as string}><Key size={22} />{name as string}</span>; })}</div><footer><span className="jigsaw-demo-end"><Phone size={22} /></span></footer></>}
    {product.key === 'automations' && <>{head('You Say On The Call', '\u201cI\u2019ll send you our terms\u201d')}{rows([['Terms of Business', 'Sent'], ['CRM / ATS record', 'Updated'], ['Call recording', 'Saved']])}</>}
  </div>;
}

export function ProductScreen({ slug, connect }: { slug: string; connect?: boolean }) {
  const product = PRODUCTS.find((item) => item.slug === slug), products = useProducts() || [], connections = useConnections();
  if (!product) return <div className="jigsaw-empty"><strong>This page could not be found</strong><Link className="jigsaw-link" href={ROOT}>Return to the overview</Link></div>;
  if (connect && !product.soon) return <ConnectScreen product={product} />;
  return <div className="jigsaw-full">
    <Link className="jigsaw-btn" href={`${ROOT}/products`}><ArrowLeft size={16} aria-hidden="true" />Back</Link>
    <div className="jigsaw-full-grid">
      <div className="jigsaw-full-copy">
        <span className="jigsaw-inline"><ProductIcon product={product} size={32} /><ProductStatus product={product} products={products} connections={connections} /></span>
        <h1>{product.name}</h1><p>{product.line}</p>
        <ul>{product.points.map((point) => <li key={point}><Check size={20} aria-hidden="true" />{point}</li>)}</ul>
        {!product.soon && <Link className="jigsaw-btn jigsaw-btn-primary jigsaw-btn-large" href={`${productPath(product.slug)}/connect`}>Connect</Link>}
      </div>
      <ProductDemo product={product} />
    </div>
  </div>;
}

// Systems with a ready-made sign-in keep using the existing connection page.
const READY = ['JobAdder', 'Greenhouse', 'Ashby', 'RecruitCRM'];
const SIGN_IN = { api_key: 'API Key', basic: 'Username And Password', oauth2: 'Client ID And Secret' };
type SignIn = keyof typeof SIGN_IN;
const FIELDS = [['name', 'Name'], ['phone', 'Phone'], ['email', 'Email'], ['job', 'Job'], ['status', 'Status']];
/** Suggest the closest field name from the connected system; the client confirms it. */
export function suggestField(key: string, fields: string[]): string {
  const words: Record<string, string[]> = { name: ['full_name', 'name'], phone: ['mobile', 'phone', 'tel'], email: ['email', 'mail'], job: ['job', 'position', 'role'], status: ['status', 'stage'] };
  return (words[key] || []).map((word) => fields.find((field) => field.toLowerCase().includes(word))).find(Boolean) || '';
}

function ConnectScreen({ product }: { product: Product }) {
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
    {step < 3 && <><h1>Connect {product.name}</h1><ol className="jigsaw-steps">{steps.map((item, index) => <li key={item} aria-current={index === step ? 'step' : undefined} className={index < step ? 'done' : ''}><b>{index < step ? <Check size={15} /> : index + 1}</b>{item}</li>)}</ol></>}
    {failure && <div className="jigsaw-notice error" role="alert">{failure}</div>}
    {step === 0 && <div className="jigsaw-systems">{READY.map((item) => <Link key={item} className="jigsaw-card" href="/dashboard/connect-ats">{item}<ChevronRight size={18} aria-hidden="true" /></Link>)}<button type="button" className="jigsaw-card any" onClick={() => setStep(1)}><Plug size={20} aria-hidden="true" />Any Other System<ChevronRight size={18} aria-hidden="true" /></button></div>}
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
