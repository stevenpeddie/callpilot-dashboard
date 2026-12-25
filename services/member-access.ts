import { createContext, useContext } from 'react';

/** What the signed-in person can open, from GET /me/access/. The server enforces the same list on every request. */
export interface MemberAccess { email: string; name: string; business: { uid: string; name: string }; role: string; can_manage: boolean; limited: boolean; areas: string[]; area_names?: Record<string, string> }
export interface AccessArea { key: string; name: string }

/** Undefined while an older server has no access list: every page then behaves as it did before. */
export const MemberAccessContext = createContext<MemberAccess | undefined>(undefined);
export const useMemberAccess = () => useContext(MemberAccessContext);

const RECORDS = ['voip', 'whatsapp', 'microsoft365', 'ats'];
const WORKSPACE_AREAS: Record<string, string[]> = { messages: ['voip', 'whatsapp', 'ats'], chat: ['voip', 'whatsapp', 'ats'], contacts: RECORDS, record: RECORDS, alerts: RECORDS };
/** Calls, keypad, voicemail, phone and phone settings need VoIP. */
export const workspaceAreas = (screen: string) => WORKSPACE_AREAS[screen] || ['voip'];

const PAGES: [RegExp, string[]][] = [
  [/^\/dashboard\/(phone-call-flows|ai-call-flow-options|configure|call-logs|report|testing-screening|conversational-screening|voices)(\/|$)/, ['ai-calls']],
  [/^\/dashboard\/(voip|voip-reports)(\/|$)/, ['voip']],
  [/^\/dashboard\/ai-jigsaw\/workspace\/([^/]+)/, []],
];
const OPEN_PAGES = /^\/dashboard\/?$|^\/dashboard\/(profile|help|helps|sales-lane|tender-lane)(\/|$)|^\/dashboard\/ai-jigsaw\/?$/;
// The Availability list opens for anyone with Sales Lane. Its settings are for administrators.
const JIGSAW_PAGES: Record<string, string[]> = { availability: ['sales-lane'], 'availability-agent': [], 'reference-checks': ['automations'], cleanup: ['ats'], sales: ['sales-lane'], automations: ['automations'], mobile: ['voip'], workspace: ['voip'] };

/** The areas that open a page. Null means everyone; an empty list means administrators only. */
export function pageAreas(path: string): string[] | null {
  if (OPEN_PAGES.test(path)) return null;
  for (const [pattern, areas] of PAGES) { const match = pattern.exec(path); if (match) return areas.length ? areas : workspaceAreas(match[1]); }
  const tenders = path.startsWith('/dashboard/ai-jigsaw/sales/tenders');
  const page = /^\/dashboard\/ai-jigsaw\/([^/]+)/.exec(path)?.[1];
  if (!page) return [];
  if (tenders) return ['tender-lane'];
  if (['products', 'setup', 'activity', 'agents', 'ai'].includes(page)) return [];
  return JIGSAW_PAGES[page] || [page];
}
export function canOpenPage(access: MemberAccess | undefined, path: string): boolean {
  if (!access || !access.limited) return true;
  const areas = pageAreas(path);
  return areas === null || areas.some((area) => access.areas.includes(area));
}
/** Menu items a limited person keeps. Headings are tidied by the menu itself. */
export const canOpenMenu = (access: MemberAccess | undefined, item: { href?: string; isHeader?: boolean }) => !!item.isHeader || canOpenPage(access, item.href || '');
