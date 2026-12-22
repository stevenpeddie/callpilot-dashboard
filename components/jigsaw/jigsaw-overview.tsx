'use client';

import Link from 'next/link';
import { BarChart3, Bot, CalendarDays, Clock3, Database, FileText, Mail, MessageCircle, Mic, Phone, RefreshCw, Sparkles, TrendingUp, Zap, ChevronRight, Plus, type LucideIcon } from 'lucide-react';
import type { Overview } from '@/services/jigsaw-service';
import { JIGSAW_SECTIONS } from './jigsaw-presentation';
import { clientName, JigsawProducts } from './jigsaw-products';
import { MarketChart, MarketDial, MarketTicker, type MarketCall } from './jigsaw-market';

const ROOT = '/dashboard/ai-jigsaw';
const ICONS: Record<string, LucideIcon> = {
  'ai-calls': Mic, agents: Bot, sales: Sparkles, 'sales-lane': TrendingUp, 'tender-lane': FileText, ai: Sparkles, voip: Phone,
  whatsapp: MessageCircle, microsoft365: Mail, calendar: CalendarDays,
  ats: Database, timesheets: Clock3, xero: BarChart3, automations: Zap,
};

// Connection states always come from the business API.
export const OVERVIEW_LAYERS = JIGSAW_SECTIONS.map((section) => ({
  ...section,
  ...(section.key === 'ai' ? { name: 'AI Providers', description: 'Connect OpenAI and Claude.' } : {}),
  href: section.key === 'agents' ? `${ROOT}/agents` : section.href || `${ROOT}/${section.key}`,
}));

// Sales Lane and Tender Lane are apps, not connections: they are always ready to open.
export const isLane = (key: string) => !!JIGSAW_SECTIONS.find((item) => item.key === key)?.lane;

export function isOverviewLayerConnected(overview: Overview, key: string): boolean {
  return overview.layers.some((layer) => layer.key === key && layer.enabled && layer.status === 'connected');
}

// Grouped rows, as in the CallPilot app's Settings screen.
const GROUPS = [
  { name: 'Communication', keys: ['ai-calls', 'voip', 'whatsapp', 'microsoft365'] },
  { name: 'Business Systems', keys: ['ats', 'calendar', 'timesheets', 'xero'] },
  { name: 'AI And Sales', keys: ['agents', 'ai', 'sales-lane', 'tender-lane'] },
];
export function JigsawOverview({ overview, onRefresh, calls = [] }: { overview: Overview; onRefresh?: () => void; calls?: MarketCall[] }) {
  // Clients see what is in their plan, connected or not. Access itself is enforced by the server.
  const inPlan = (key: string) => !overview.products || overview.products.includes(key);
  const layers = OVERVIEW_LAYERS.filter((item) => !item.lane && inPlan(item.key)).map((item) => ({ ...item, name: clientName(overview.products, item.key, item.name) }));
  const groups = GROUPS.map((group) => ({ ...group, keys: group.keys.filter(inPlan) })).filter((group) => group.keys.length);
  const dialGroups = groups.map((group) => ({ name: group.name, items: layers.filter((item) => group.keys.includes(item.key)) })).filter((group) => group.items.length);
  const on = (item: { key: string }) => isOverviewLayerConnected(overview, item.key);
  const share = (items: typeof layers) => items.length ? Math.round((items.filter(on).length / items.length) * 100) : 0;
  const metrics = overview.metrics;
  if (overview.products && !overview.products.length) return <JigsawProducts />;
  return <div className="jigsaw-overview">
    <MarketTicker items={[{ name: 'Contacts', value: metrics?.contacts ?? 0 }, { name: 'Messages', value: metrics?.messages ?? 0 }, { name: 'Unread Alerts', value: metrics?.unread_alerts ?? 0 }, { name: 'Awaiting Review', value: metrics?.pending_actions ?? 0 }, ...layers.map((item) => ({ name: item.name, up: on(item) }))]} />
    <header className="jigsaw-heading">
      <h1>AI Jigsaw</h1>
      <div className="jigsaw-header-actions">
        {onRefresh && <button type="button" className="jigsaw-btn" onClick={onRefresh} aria-label="Refresh connections"><RefreshCw size={15} aria-hidden="true" />Refresh</button>}
        <Link className="jigsaw-btn" href={`${ROOT}/setup`}>Setup</Link>
        <Link className="jigsaw-btn jigsaw-btn-primary" href={`${ROOT}/workspace/calls`}>Open workspace</Link>
      </div>
    </header>
    <section className="jigsaw-card jigsaw-dials" aria-label="Connected by area">
      <MarketDial name="Connected" percent={share(layers)} />
      {dialGroups.length > 1 && dialGroups.map((group) => <MarketDial key={group.name} name={group.name} percent={share(group.items)} />)}
    </section>
    <MarketChart calls={calls} />
    <div className="jigsaw-groups">
      {groups.map((group) => <section key={group.name} aria-label={group.name}>
        <h2>{group.name}</h2>
        <div className="jigsaw-rows">{group.keys.map((key) => {
          const item = OVERVIEW_LAYERS.find((layer) => layer.key === key)!;
          const lane = !!item.lane, on = lane || isOverviewLayerConnected(overview, key), Icon = ICONS[key], name = clientName(overview.products, key, item.name);
          const status = lane ? 'Ready' : on ? 'Connected' : 'Not Connected';
          const action = lane ? 'Open' : on ? 'Manage' : 'Connect';
          return <Link key={key} id={`layer-${key}`} href={item.href} className="jigsaw-row" aria-label={`${action} ${name}: ${status}`}>
            <Icon size={20} aria-hidden="true" /><strong>{name}</strong>
            <span className={`jigsaw-pill ${lane ? 'ready' : on ? 'connected' : 'disconnected'}`}><i aria-hidden="true" />{status}</span><ChevronRight size={18} aria-hidden="true" />
          </Link>;
        })}</div>
      </section>)}
    </div>
    <div className="jigsaw-rows">
      {inPlan('automations') && <Link href={`${ROOT}/automations`} className="jigsaw-row" aria-label="Open Automations"><Zap size={20} aria-hidden="true" /><strong>Automations</strong><ChevronRight size={18} aria-hidden="true" /></Link>}
      {overview.products && <Link href={`${ROOT}/products`} className="jigsaw-row"><Plus size={20} aria-hidden="true" /><strong>Add Products</strong><ChevronRight size={18} aria-hidden="true" /></Link>}
    </div>
  </div>;
}
