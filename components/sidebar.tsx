'use client';

import { CallPilotLogo } from "@/components/callpilot-logo";
import { useState, useEffect } from 'react';
import {
  Zap,
  Volume2,
  ImageIcon,
  Video,
  Bot,
  Key,
  LayoutGrid,
  FileText,
  Database,
  Layers,
  Compass,
  SlidersHorizontal,
  ChevronUp,
  ChevronDown,
  X,
  BookOpen,
  Users,
  Package,
  Sparkles,
  Code,
  Phone,
  Shuffle,
  User,
  CreditCard,
  MessageSquare,
  HelpCircle,
  FlaskConical,
  BarChart3,
} from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { UserProfilePanel } from './user-profile-panel';
import { profileService } from '@/services/profile-service';
import { canOpenMenu, useMemberAccess } from '@/services/member-access';

interface MenuItem { icon?: typeof Layers; label: string; href?: string; isBold?: boolean; isHeader?: boolean; /** Still being built. The pages open for people with access. */ soon?: boolean; children?: { label: string; href?: string; soon?: boolean }[] }

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  /** Connection keys in the client's plan. Left out, the full menu shows. */
  products?: string[];
}

export function Sidebar({ isOpen, onClose, products }: SidebarProps) {
  const pathname = usePathname();
  const member = useMemberAccess();
  const router = useRouter();
  // Check if current route is a settings page to initialize the view
  const isSettingsPage = pathname === '/dashboard/profile' || pathname === '/dashboard/organization' || pathname === '/dashboard/billing' || pathname === '/dashboard/help/support-tickets' || pathname === '/dashboard/users';

  const [showUserPanel, setShowUserPanel] = useState(false);
  const [isSettingsView, setIsSettingsView] = useState(isSettingsPage);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [currentUserRole, setCurrentUserRole] = useState<string>('');

  useEffect(() => {
    const fetchUserRole = async () => {
      try {
        const response = await profileService.getOrganization();
        if (response.data && response.data.role) {
          setCurrentUserRole(response.data.role);
        }
      } catch (err) {
        console.error('Error fetching organization in sidebar:', err);
      }
    };
    fetchUserRole();
  }, []);

  // Sync state if navigating to a settings page specifically
  useEffect(() => {
    if (isSettingsPage) {
      setIsSettingsView(true);
    } else if (pathname === '/dashboard') {
      setIsSettingsView(false);
    }
  }, [pathname, isSettingsPage]);

  // Chosen access decides the menu. The role alone is only used with an older server.
  const limited = !!member?.limited;
  const isVoipUser = !member && currentUserRole === 'VOIP_USER';

  const menuItems: MenuItem[] = isVoipUser
    ? [
      { icon: Layers, label: 'AI Jigsaw', href: '/dashboard/ai-jigsaw', isBold: true },
      { label: 'AI Flows', isHeader: true },
      { icon: Shuffle, label: 'AI Call Builder', href: '/dashboard/phone-call-flows', isBold: true },
    ]
    : [
      { icon: LayoutGrid, label: 'AI Control Centre', href: '/dashboard/control-centre', isBold: true },
      { icon: Layers, label: 'AI Jigsaw', href: '/dashboard/ai-jigsaw', isBold: true },
      { icon: Phone, label: 'AI Call', isBold: true, children: [
        { label: 'AI Call Builder', href: '/dashboard/phone-call-flows' },
        { label: 'Testing Screening', href: '/dashboard/testing-screening' },
        { label: 'Business Telephone Numbers', href: '/dashboard/phone-numbers' },
        { label: 'AI Voices', href: '/dashboard/voices' },
      ] },
      { icon: BarChart3, label: 'Reports', isBold: true, children: [
        { label: 'Screening Results', href: '/dashboard/report' },
        { label: 'Call Activity', href: '/dashboard/call-logs' },
      ] },
      // Kept short on purpose. Everything else opens from its box on the dashboard: Automations and Reference Checks from
      // Automation, Timesheet Lane from Timesheets, and Availability inside Sales Lane.
    ];

  const settingsMenuItems: MenuItem[] = [
    { label: 'Settings', isHeader: true },
    { icon: User, label: 'Profile', href: '/dashboard/profile', isBold: true },
    ...(limited ? [] : [{ label: 'Organization', isHeader: true }, { icon: FileText, label: 'Business Details', href: '/dashboard/organization', isBold: true }]),
    ...(['OWNER', 'ADMINISTRATOR'].includes(currentUserRole) ? [{ icon: CreditCard, label: 'Billing', href: '/dashboard/billing', isBold: true }] : []),
    ...(['OWNER', 'ADMINISTRATOR'].includes(currentUserRole) ? [{ icon: Users, label: 'Users', href: '/dashboard/users', isBold: true }] : []),
    { label: 'Support Tickets', isHeader: true },
    { icon: MessageSquare, label: 'Support Tickets', href: '/dashboard/help/support-tickets', isBold: true },
  ];

  // A client sees the menu items for their products only. Headings without items are dropped.
  const MENU_PLAN: Record<string, string[]> = { 'AI Control Centre': [], 'AI Jigsaw': ['*'], 'AI Call Builder': ['ai-calls'], 'Testing Screening': ['ai-calls'], 'Business Telephone Numbers': ['ai-calls', 'voip'], 'AI Voices': ['ai-calls'], 'Screening Results': ['ai-calls'], 'Call Activity': ['ai-calls'] };
  // Pages opened from inside a menu page keep that menu line lit: buying a number, the flow options and one report.
  const INSIDE: [RegExp, string][] = [[/^\/dashboard\/(phone-number-buy|number-list)/, '/dashboard/phone-numbers'], [/^\/dashboard\/(ai-call-flow-options|configure)/, '/dashboard/phone-call-flows'], [/^\/dashboard\/report\//, '/dashboard/report']];
  const menuPath = INSIDE.find(([page]) => page.test(pathname))?.[1] || pathname;
  const allowed = (item: { label: string; href?: string; isHeader?: boolean }) => limited ? canOpenMenu(member, item) : !products || !!item.isHeader || (MENU_PLAN[item.label] || []).some((key) => key === '*' || products.includes(key));
  // A dropdown keeps only the pages this person can open, and goes when none are left.
  const planItems = menuItems.map((item) => item.children ? { ...item, children: item.children.filter((child) => child.href ? allowed(child) : (limited ? canOpenMenu(member, { href: '/dashboard/phone-call-flows' }) : allowed(child))) } : item).filter((item) => item.children ? item.children.length > 0 : allowed(item));
  const visibleItems = planItems.filter((item, index) => !item.isHeader || (planItems[index + 1] && !planItems[index + 1].isHeader));
  const currentMenuItems = isSettingsView ? settingsMenuItems : visibleItems;

  const returnToDashboard = () => {
    setIsSettingsView(false);
    router.push(isVoipUser ? '/dashboard/phone-call-flows' : '/dashboard');
  };

  return (
    <>
      {/* Mobile overlay - only on mobile, not tablets */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`cp-side fixed left-0 top-0 h-[90vh] md:h-screen w-full md:w-[272px] bg-white dark:bg-gray-950 border-r border-b md:border-b-0 border-gray-200 dark:border-gray-800 rounded-b-3xl md:rounded-none flex flex-col transition-transform duration-300 z-50 md:relative md:translate-x-0 md:z-auto ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
          }`}
      >
        {/* Header - Logo area */}
        <div className="h-16 flex items-center justify-center px-4 border-b border-gray-200 dark:border-gray-800 relative">
          <div className="flex items-center justify-center">
            <button type="button" aria-label="CallPilot home" className="cursor-pointer" onClick={() => router.push(isVoipUser ? '/dashboard/phone-call-flows' : '/dashboard')}>
              <CallPilotLogo />
            </button>
          </div>
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 transition shadow-sm border border-gray-100 dark:border-gray-700 md:hidden absolute right-4"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation content */}
        <div className="cp-side-links flex-1 overflow-y-auto px-4 py-4 space-y-1">
          <nav className="space-y-3" onClick={(event) => { if ((event.target as HTMLElement).closest('a')) onClose(); }}>
            {currentMenuItems.map((item, index) => {
              if (item.isHeader) {
                return (
                  <div key={index} className="text-sm font-medium text-gray-400 dark:text-gray-500 mt-6 mb-2 px-3">
                    {item.label}
                  </div>
                );
              }
              if (item.children) {
                const inside = item.children.some((child) => menuPath === child.href);
                const open = openGroups[item.label] ?? inside;
                return (
                  <section key={index} className="cp-menu-group">
                    <button type="button" aria-expanded={open} onClick={() => setOpenGroups((current) => ({ ...current, [item.label]: !open }))} className="w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg transition-colors group hover:bg-gray-100 dark:hover:bg-gray-800">
                      {item.icon && <item.icon size={20} strokeWidth={2.5} />}
                      <span className="text-sm font-semibold flex-1 text-left whitespace-nowrap">{item.label}{item.soon && <small className="cp-menu-soon">Coming soon</small>}</span>
                      <ChevronDown aria-hidden="true" className={`!w-4 !h-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
                    </button>
                    {open && item.children.map((child) => child.href
                      ? <Link key={child.label} href={child.href} aria-current={menuPath === child.href ? 'page' : undefined} className={`cp-menu-child rounded-lg transition-colors ${menuPath === child.href ? 'bg-gray-200 dark:bg-gray-800' : 'hover:bg-gray-100 dark:hover:bg-gray-800'}`}>{child.label}{child.soon && <small>Coming soon</small>}</Link>
                      : <span key={child.label} className="cp-menu-child">{child.label}<small>Coming soon</small></span>)}
                  </section>
                );
              }
              const isActive = pathname === item.href || (item.href === '/dashboard/ai-jigsaw' && pathname.startsWith('/dashboard/ai-jigsaw/') && !/\/timesheet-lane(\/|$)/.test(pathname));
              return (
                <Link
                  key={index}
                  href={item.href || '#'}
                  className={`flex items-center gap-3 px-3 py-2 text-sm rounded-lg transition-colors group ${isActive
                    ? 'bg-gray-200 dark:bg-gray-800 text-gray-900 dark:text-gray-100'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100'
                    }`}
                >
                  {item.icon && (
                    <item.icon
                      size={20}
                      strokeWidth={isActive ? 3 : 2.5}
                      className={`${isActive ? 'text-gray-900 dark:text-gray-100' : 'text-gray-500 dark:text-gray-500 group-hover:text-gray-900 dark:group-hover:text-gray-100'}`}
                    />
                  )}
                  <span className={isActive || item.isBold ? 'text-sm font-semibold' : 'text-sm font-medium'}>
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom section */}
        <div className="cp-side-foot border-t border-gray-100 dark:border-gray-800 px-7 py-6 bg-white dark:bg-gray-950 relative flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link
                href="/dashboard/helps"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 text-md"
              >
                <HelpCircle size={16} strokeWidth={2.5} className="text-gray-500 dark:text-gray-500 h-[18px] w-[18px]" />
                <span>Help</span>
              </Link>
            </div>
          </div>

          <div className={`items-center justify-between ${isSettingsView ? 'flex' : 'flex md:hidden'}`}>
            <div className="flex items-center gap-4">
              {/* Settings opens from the icon at the top right. */}
              {isSettingsView && (
                <button
                  onClick={returnToDashboard}
                  className="flex items-center gap-1.5 font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 text-md"
                >
                  <LayoutGrid size={16} strokeWidth={2.5} className="text-gray-500 dark:text-gray-500 h-[18px] w-[18px]" />
                  <span>Dashboard</span>
                </button>
              )}
            </div>

            <button
              onClick={() => setShowUserPanel(!showUserPanel)}
              className="relative md:hidden w-8 h-8 rounded-full border border-gray-100 dark:border-gray-800 flex items-center justify-center bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition"
              aria-label="User menu"
            >
              <User size={18} />
            </button>
          </div>

          {showUserPanel && (
            <div className="absolute bottom-full right-4 mb-2 md:hidden">
              <UserProfilePanel onClose={() => setShowUserPanel(false)} />
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
