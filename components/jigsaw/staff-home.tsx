'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BarChart3, Calendar, ChevronRight, ClipboardCheck, Clock3, Database, FileText, Mail, MessageSquareText, Mic, Phone, TrendingUp, Zap } from 'lucide-react';
import type { MemberAccess } from '@/services/member-access';

const ROOT = '/dashboard/ai-jigsaw';
export const STAFF_TILES: { key: string; name: string; icon: typeof Phone; tint: string; href: string }[] = [
  { key: 'voip', name: 'VoIP', icon: Phone, tint: 'mint', href: `${ROOT}/workspace/phone` },
  { key: 'whatsapp', name: 'Messages', icon: MessageSquareText, tint: 'blue', href: `${ROOT}/workspace/messages` },
  { key: 'microsoft365', name: 'Email', icon: Mail, tint: 'amber', href: `${ROOT}/microsoft365` },
  { key: 'ats', name: 'Contacts', icon: Database, tint: 'red', href: `${ROOT}/workspace/contacts` },
  { key: 'ai-calls', name: 'AI Calls', icon: Mic, tint: 'blue', href: '/dashboard/phone-call-flows' },
  { key: 'ai-calls', name: 'Testing Screening', icon: ClipboardCheck, tint: 'red', href: '/dashboard/testing-screening' },
  { key: 'automations', name: 'Automations', icon: Zap, tint: 'amber', href: `${ROOT}/automations` },
  { key: 'automations', name: 'Reference Checks', icon: ClipboardCheck, tint: 'mint', href: `${ROOT}/reference-checks` },
  { key: 'calendar', name: 'Calendar', icon: Calendar, tint: 'mint', href: `${ROOT}/calendar` },
  { key: 'timesheets', name: 'Timesheets', icon: Clock3, tint: 'red', href: `${ROOT}/timesheets` },
  { key: 'timesheet-lane', name: 'Timesheet Lane', icon: Clock3, tint: 'blue', href: `${ROOT}/timesheet-lane` },
  { key: 'xero', name: 'Financials', icon: BarChart3, tint: 'mint', href: `${ROOT}/xero` },
  { key: 'sales-lane', name: 'Sales Lane', icon: TrendingUp, tint: 'blue', href: `${ROOT}/sales-lane` },
  { key: 'tender-lane', name: 'Tender Lane', icon: FileText, tint: 'amber', href: `${ROOT}/tender-lane` },
];
/** One box for each thing assigned. Messages and contacts that come with VoIP are tabs inside the phone. */
export function staffTiles(areas: string[]) {
  return STAFF_TILES.filter((tile) => areas.includes(tile.key));
}

/** JobAdder, Xero and Timesheet Portal show by name, whatever this business has connected. */
const tileName = (tile: typeof STAFF_TILES[number], access: MemberAccess) => access.areas.includes(tile.key) && tile.href === `${ROOT}/${tile.key === 'ats' ? 'workspace/contacts' : tile.key}` && ['ats', 'timesheets', 'xero'].includes(tile.key) ? access.area_names?.[tile.key] || tile.name : tile.name;

/** Home for a person with chosen access: only what they were given. VoIP only opens straight on the phone. */
export function StaffHome({ access }: { access: MemberAccess }) {
  const router = useRouter(), phoneOnly = access.areas.length === 1 && access.areas[0] === 'voip';
  useEffect(() => { if (phoneOnly) router.replace(`${ROOT}/workspace/phone`); }, [phoneOnly, router]);
  if (phoneOnly) return <p className="jigsaw-small" role="status">Opening your phone…</p>;
  const tiles = staffTiles(access.areas), soon = tiles.filter((tile) => /-lane$/.test(tile.href)), ready = tiles.filter((tile) => !soon.includes(tile));
  const boxes = (items: typeof STAFF_TILES) => <div>{items.map((tile) => <Link key={tile.href} className="jigsaw-card jigsaw-system-tile" href={tile.href}><span className={`jigsaw-product-icon ${tile.tint}`} aria-hidden="true"><tile.icon size={20} /></span><strong>{tileName(tile, access)}</strong><ChevronRight className="jigsaw-add" size={18} aria-hidden="true" /></Link>)}</div>;
  return <div className="jigsaw-overview"><header className="jigsaw-heading"><h1>Your Dashboard</h1></header>
    {!!ready.length && <section className="jigsaw-connected-systems jigsaw-lanes" aria-label="Your pages">{boxes(ready)}</section>}
    {!!soon.length && <section className="jigsaw-connected-systems jigsaw-lanes" aria-labelledby="staff-lanes"><header><h2 id="staff-lanes">Coming Soon</h2></header>{boxes(soon)}</section>}
    {!tiles.length && <div className="jigsaw-empty"><strong>No Access</strong><p>Ask your administrator to turn this on for you.</p></div>}
  </div>;
}
