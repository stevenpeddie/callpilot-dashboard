'use client';

import type { CSSProperties } from 'react';
import Link from 'next/link';
import { BarChart3, Bot, FileText, TrendingUp, CalendarDays, Clock3, Database, Mail, MessageCircle, Mic, Phone, RefreshCw, Sparkles, Zap, type LucideIcon } from 'lucide-react';
import type { Overview } from '@/services/jigsaw-service';
import { JIGSAW_AUTOMATIONS, JIGSAW_HEADLINE, JIGSAW_SECTIONS } from './jigsaw-presentation';

const ROOT = '/dashboard/ai-jigsaw';
const LANE_KEYS = ['sales-lane', 'tender-lane'];
const ICONS: Record<string, LucideIcon> = {
  'ai-calls': Mic, agents: Bot, 'sales-lane': TrendingUp, 'tender-lane': FileText, ai: Sparkles, voip: Phone,
  whatsapp: MessageCircle, microsoft365: Mail, calendar: CalendarDays,
  ats: Database, timesheets: Clock3, xero: BarChart3, automations: Zap,
};

// The handover is a visual reference; connection states always come from the business API.
export const OVERVIEW_LAYERS = JIGSAW_SECTIONS.map((section) => ({
  ...section,
  ...(section.key === 'ai' ? { name: 'AI Providers', description: 'Connect OpenAI and Claude.' } : {}),
  href: section.key === 'agents' ? `${ROOT}/agents` : section.href || `${ROOT}/${section.key}`,
}));

export function isOverviewLayerConnected(overview: Overview, key: string): boolean {
  return overview.layers.some((layer) => layer.key === key && layer.enabled && layer.status === 'connected');
}

export function JigsawOverview({ overview, onRefresh }: { overview: Overview; onRefresh?: () => void }) {
  return <div className="jigsaw-overview">
    <header className="jigsaw-overview-hero">
      <h1 className="jigsaw-overview-headline">{JIGSAW_HEADLINE}</h1>
      <div className="jigsaw-overview-actions">
        {onRefresh && <button type="button" className="jigsaw-overview-button" onClick={onRefresh} aria-label="Refresh connections"><RefreshCw size={16} aria-hidden="true" /> Refresh</button>}
        <Link className="jigsaw-overview-button" href={`${ROOT}/setup`}>Setup</Link>
        <Link className="jigsaw-overview-button primary" href={`${ROOT}/workspace/calls`}>Open workspace</Link>
      </div>
    </header>
    <section className="jigsaw-overview-layers" aria-labelledby="jigsaw-connected-layers">
      <h2 id="jigsaw-connected-layers">Connections</h2>
      <div className="jigsaw-overview-grid">
        {OVERVIEW_LAYERS.map((item, index) => {
          const lane = LANE_KEYS.includes(item.key);
          const connected = lane || isOverviewLayerConnected(overview, item.key);
          const Icon = ICONS[item.key];
          const status = lane ? 'Ready' : connected ? 'Connected' : 'Not Connected';
          const action = lane ? 'Open' : connected ? 'Manage' : 'Connect';
          return <article key={item.key} id={`layer-${item.key}`} className={`jigsaw-overview-tile ${connected ? 'connected' : 'disconnected'}`} style={{ '--tile-delay': `${index * .05}s` } as CSSProperties}>
            <div className="jigsaw-overview-tile-top">
              <span className="jigsaw-overview-icon"><Icon size={22} aria-hidden="true" /></span>
              <span className="jigsaw-overview-status"><i aria-hidden="true" />{status}</span>
            </div>
            <div className="jigsaw-overview-tile-copy">
              <h3>{item.name}</h3>
              <p>{item.description}</p>
            </div>
            <Link className="jigsaw-overview-button" href={item.href} aria-label={`${action} ${item.name}`}>{action}</Link>
          </article>;
        })}
        <article className="jigsaw-overview-tile workflow" style={{ '--tile-delay': '.55s' } as CSSProperties}>
          <div className="jigsaw-overview-tile-top">
            <span className="jigsaw-overview-icon"><Zap size={22} aria-hidden="true" /></span>
            <span className="jigsaw-overview-status"><i aria-hidden="true" />Your Workflow</span>
          </div>
          <div className="jigsaw-overview-tile-copy">
            <h3>Automations</h3>
            <p>{JIGSAW_AUTOMATIONS}</p>
          </div>
          <Link className="jigsaw-overview-button" href={`${ROOT}/automations`}>Open</Link>
        </article>
      </div>
    </section>
  </div>;
}
