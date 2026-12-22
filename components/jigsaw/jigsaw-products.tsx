'use client';

import Link from 'next/link';
import { createContext, useContext } from 'react';
import { Check, Mic, Phone, Zap } from 'lucide-react';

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

// Only what clients can buy today. Prices stay out until they are confirmed.
export const PRODUCTS = [
  { key: 'ai-calls', name: 'Applicant Screening Call', icon: Mic, tint: 'blue', points: ['Calls applicants 24/7', 'Asks your job questions', 'Collects documents by SMS or WhatsApp', 'Updates your CRM / ATS'] },
  { key: 'voip', name: 'VoIP', icon: Phone, tint: 'mint', points: ['Business phone lines', 'Hold, mute and transfer', 'Voicemail', 'Call recording'] },
  { key: 'automations', name: 'Automation', icon: Zap, tint: 'amber', points: ['Call from your CRM / ATS', 'Calls saved to the record', 'Voice commands send documents', 'WhatsApp and SMS on one record'] },
];

export function JigsawProducts({ products = [] }: { products?: string[] }) {
  return <div className="jigsaw-overview">
    <header className="jigsaw-heading"><h1>{products.length ? 'Add Products' : 'Choose Your Products'}</h1></header>
    <div className="jigsaw-products">{PRODUCTS.map((item) => {
      const owned = products.includes(item.key), Icon = item.icon;
      return <section key={item.key} className="jigsaw-card" aria-label={item.name}>
        <span className={`jigsaw-product-icon ${item.tint}`} aria-hidden="true"><i /><Icon size={26} /></span>
        <h2>{item.name}</h2>
        <ul>{item.points.map((point) => <li key={point}><Check size={16} aria-hidden="true" />{point}</li>)}</ul>
        {owned ? <span className="jigsaw-pill connected"><i aria-hidden="true" />Active</span> : <Link className="jigsaw-btn jigsaw-btn-primary" href="/dashboard/billing" aria-label={`View plans for ${item.name}`}>View plans</Link>}
      </section>;
    })}</div>
  </div>;
}

export function NotInPlan() {
  return <div className="jigsaw-empty"><strong>Not In Your Plan</strong><Link className="jigsaw-btn jigsaw-btn-primary" href="/dashboard/ai-jigsaw/products">Add products</Link></div>;
}
