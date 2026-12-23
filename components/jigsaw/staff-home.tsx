'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BarChart3, Calendar, ChevronRight, Clock3, Database, FileText, Mail, MessageSquareText, Mic, Phone, TrendingUp, UserCheck, Zap } from 'lucide-react';
import type { MemberAccess } from '@/services/member-access';

const ROOT = '/dashboard/ai-jigsaw';
export const STAFF_TILES: { key: string; name: string; icon: typeof Phone; tint: string; href: string }[] = [
  { key: 'voip', name: 'Phone', icon: Phone, tint: 'mint', href: `${ROOT}/workspace/phone` },
  { key: 'whatsapp', name: 'Messages', icon: MessageSquareText, tint: 'blue', href: `${ROOT}/workspace/messages` },
  { key: 'microsoft365', name: 'Email', icon: Mail, tint: 'amber', href: `${ROOT}/microsoft365` },
  { key: 'ats', name: 'Contacts', icon: Database, tint: 'red', href: `${ROOT}/workspace/contacts` },
  { key: 'ai-calls', name: 'AI Calls', icon: Mic, tint: 'blue', href: '/dashboard/phone-call-flows' },
  { key: 'automations', name: 'Automations', icon: Zap, tint: 'amber', href: `${ROOT}/automations` },
  { key: 'calendar', name: 'Calendar', icon: Calendar, tint: 'mint', href: `${ROOT}/calendar` },
  { key: 'timesheets', name: 'Timesheets', icon: Clock3, tint: 'red', href: `${ROOT}/timesheets` },
  { key: 'timesheets', name: 'Timesheet Lane', icon: Clock3, tint: 'blue', href: `${ROOT}/timesheet-lane` },
  { key: 'xero', name: 'Financials', icon: BarChart3, tint: 'mint', href: `${ROOT}/xero` },
  { key: 'sales-lane', name: 'Sales Lane', icon: TrendingUp, tint: 'blue', href: `${ROOT}/sales-lane` },
  { key: 'sales-lane', name: 'Availability Agent', icon: UserCheck, tint: 'mint', href: `${ROOT}/availability-agent` },
  { key: 'tender-lane', name: 'Tender Lane', icon: FileText, tint: 'amber', href: `${ROOT}/tender-lane` },
];
/** VoIP includes messages and contacts, so a VoIP person sees those tiles too. */
export function staffTiles(areas: string[]) {
  const shown = areas.includes('voip') ? [...areas, 'whatsapp', 'ats'] : areas;
  return STAFF_TILES.filter((tile) => shown.includes(tile.key));
}

/** JobAdder, Xero and Timesheet Portal show by name, whatever this business has connected. */
const tileName = (tile: typeof STAFF_TILES[number], access: MemberAccess) => access.areas.includes(tile.key) && tile.href === `${ROOT}/${tile.key === 'ats' ? 'workspace/contacts' : tile.key}` && ['ats', 'timesheets', 'xero'].includes(tile.key) ? access.area_names?.[tile.key] || tile.name : tile.name;

/** Home for a person with chosen access: only what they were given. VoIP only opens straight on the phone. */
export function StaffHome({ access }: { access: MemberAccess }) {
  const router = useRouter(), phoneOnly = access.areas.length === 1 && access.areas[0] === 'voip';
  useEffect(() => { if (phoneOnly) router.replace(`${ROOT}/workspace/phone`); }, [phoneOnly, router]);
  if (phoneOnly) return <p className="jigsaw-small" role="status">Opening your phone…</p>;
  const tiles = staffTiles(access.areas);
  return <div className="jigsaw-overview"><header className="jigsaw-heading"><h1>Your Dashboard</h1></header>
    {tiles.length ? <section className="jigsaw-connected-systems" aria-label="Your pages"><div>{tiles.map((tile) => <Link key={tile.href} className="jigsaw-card jigsaw-system-tile" href={tile.href}><span className={`jigsaw-product-icon ${tile.tint}`} aria-hidden="true"><tile.icon size={20} /></span><strong>{tileName(tile, access)}</strong><ChevronRight className="jigsaw-add" size={18} aria-hidden="true" /></Link>)}</div></section>
      : <div className="jigsaw-empty"><strong>No Access</strong><p>Ask your administrator to turn this on for you.</p></div>}
  </div>;
}
