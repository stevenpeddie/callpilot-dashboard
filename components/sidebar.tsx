'use client';

import { CallPilotLogo } from "@/components/callpilot-logo";
import { useState, useEffect } from 'react';
import {
  MessageCircle,
  Zap,
  Volume2,
  ImageIcon,
  Video,
  Bot,
  BarChart3,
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
  Settings,
  Package,
  Sparkles,
  Code,
  Globe,
  Phone,
  TrendingUp,
  Mic,
  Shuffle,
  User,
  CreditCard,
  MessageSquare,
  HelpCircle,
  FlaskConical,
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
      // Chosen access has no product boxes, so the phone needs its own menu item.
      ...(limited ? [{ icon: Phone, label: 'VoIP', href: '/dashboard/ai-jigsaw/workspace/phone', isBold: true }] : []),
      // Osman is building the conversational call. Give it an href when its page exists.
      { icon: Mic, label: 'AI Call Agent', isBold: true, children: [
        { label: 'Applicant Screening Call', href: '/dashboard/ai-jigsaw/products/screening' },
        { label: 'Conversational Screening Call' },
        { label: 'AI Call Builder', href: '/dashboard/phone-call-flows' },
        { label: 'Testing Screening', href: '/dashboard/testing-screening' },
      ] },
      { icon: MessageCircle, label: 'Chatbot Agent', isBold: true, children: [
        { label: 'Recruiter Chatbot', href: '/dashboard/ai-jigsaw/products/chatbot' },
      ] },
      { icon: Zap, label: 'Automations', isBold: true, children: [
        { label: 'Automation Controls', href: '/dashboard/ai-jigsaw/automations' },
        { label: 'Reference Checks', href: '/dashboard/ai-jigsaw/reference-checks' },
      ] },
      { icon: TrendingUp, label: 'Sales Agent', isBold: true, soon: true, children: [
        { label: 'Sales Lane', href: '/dashboard/ai-jigsaw/sales-lane' },
        { label: 'Tender Lane', href: '/dashboard/ai-jigsaw/tender-lane' },
        { label: 'Availability', href: '/dashboard/ai-jigsaw/availability-agent' },
      ] },
      { icon: BarChart3, label: 'Financials', isBold: true, children: [
        { label: 'Timesheet Lane', href: '/dashboard/ai-jigsaw/timesheet-lane', soon: true },
        { label: 'Accounts Agent', href: '/dashboard/ai-jigsaw/xero' },
      ] },
      { label: 'Integrations', isHeader: true },
      { icon: Globe, label: 'Connect ATS', href: '/dashboard/connect-ats', isBold: true },
      { icon: Phone, label: 'Business Phone Numbers', href: '/dashboard/phone-numbers', isBold: true },
      { label: 'Report', isHeader: true },
      { icon: FileText, label: 'Call Activity', href: '/dashboard/call-logs', isBold: true },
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
  const MENU_PLAN: Record<string, string[]> = { 'AI Control Centre': [], 'AI Jigsaw': ['*'], 'Sales Lane': ['sales-lane'], 'Tender Lane': ['tender-lane'], 'Timesheet Lane': ['timesheets'], 'Availability': ['sales-lane'], 'Accounts Agent': ['xero'], 'Automation Controls': ['automations'], 'Reference Checks': ['automations'], 'Applicant Screening Call': ['ai-calls'], 'Conversational Screening Call': ['ai-calls'], 'Recruiter Chatbot': ['chatbot'], 'Connect ATS': ['ats'], 'Business Phone Numbers': ['voip'], 'AI Call Builder': ['ai-calls'], 'Testing Screening': ['ai-calls'], 'Call Activity': ['ai-calls', 'voip'] };
  const allowed = (item: { label: string; href?: string; isHeader?: boolean }) => limited ? canOpenMenu(member, item) : !products || !!item.isHeader || (MENU_PLAN[item.label] || []).some((key) => key === '*' || products.includes(key));
  // A dropdown keeps only the pages this person can open, and goes when none are left.
  const planItems = menuItems.map((item) => item.children ? { ...item, children: item.children.filter((child) => child.href ? allowed(child) : (limited ? canOpenMenu(member, { href: '/dashboard/phone-call-flows' }) : allowed(child))) } : item).filter((item) => item.children ? item.children.length > 0 : allowed(item));
  const visibleItems = planItems.filter((item, index) => !item.isHeader || (planItems[index + 1] && !planItems[index + 1].isHeader));
  const currentMenuItems = isSettingsView ? settingsMenuItems : visibleItems;

  const handleViewToggle = () => {
    if (isSettingsView) {
      // Switching from Settings back to Dashboard / Flows
      setIsSettingsView(false);
      router.push(isVoipUser ? '/dashboard/phone-call-flows' : '/dashboard');
    } else {
      // Switching from Dashboard to Settings
      setIsSettingsView(true);
      router.push('/dashboard/profile');
    }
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
        className={`fixed left-0 top-0 h-[90vh] md:h-screen w-full md:w-52 bg-white dark:bg-gray-950 border-r border-b md:border-b-0 border-gray-200 dark:border-gray-800 rounded-b-3xl md:rounded-none flex flex-col transition-transform duration-300 z-50 md:relative md:translate-x-0 md:z-auto ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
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
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700 transition shadow-sm border border-gray-100 dark:border-gray-700 md:hidden absolute right-4"
          >
            <X size={20} />
          </button>
        </div>

        {/* Tabs - Hidden as per design */}
        <div className="px-4 py-2 md:hidden">
          <div className="flex bg-gray-100/80 dark:bg-gray-800/80 p-1 rounded-lg">
          </div>
        </div>

        {/* Navigation content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
          <nav className="space-y-3">
            {currentMenuItems.map((item, index) => {
              if (item.isHeader) {
                return (
                  <div key={index} className="text-[13px] font-medium text-gray-400 dark:text-gray-500 mt-6 mb-2 px-3">
                    {item.label}
                  </div>
                );
              }
              if (item.children) {
                const inside = item.children.some((child) => pathname === child.href);
                const open = openGroups[item.label] ?? inside;
                return (
                  <section key={index} className="cp-menu-group">
                    <button type="button" aria-expanded={open} onClick={() => setOpenGroups((current) => ({ ...current, [item.label]: !open }))} className="w-full flex items-center gap-3 px-3 py-2 text-[13px] rounded-lg transition-colors group hover:bg-gray-100 dark:hover:bg-gray-800">
                      {item.icon && <item.icon size={20} strokeWidth={2.5} />}
                      <span className="text-xs font-semibold flex-1 text-left whitespace-nowrap">{item.label}{item.soon && <small className="cp-menu-soon">Coming soon</small>}</span>
                      <ChevronDown aria-hidden="true" className={`!w-4 !h-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
                    </button>
                    {open && item.children.map((child) => child.href
                      ? <Link key={child.label} href={child.href} aria-current={pathname === child.href ? 'page' : undefined} className={`cp-menu-child rounded-lg transition-colors ${pathname === child.href ? 'bg-gray-200 dark:bg-gray-800' : 'hover:bg-gray-100 dark:hover:bg-gray-800'}`}>{child.label}{child.soon && <small>Coming soon</small>}</Link>
                      : <span key={child.label} className="cp-menu-child">{child.label}<small>Coming soon</small></span>)}
                  </section>
                );
              }
              const isActive = pathname === item.href || (item.href === '/dashboard/ai-jigsaw' && pathname.startsWith('/dashboard/ai-jigsaw/') && !/\/((sales|tender|timesheet)-lane|availability-agent|automations|reference-checks|workspace\/phone|xero|products\/(screening|chatbot))(\/|$)/.test(pathname));
              return (
                <Link
                  key={index}
                  href={item.href || '#'}
                  className={`flex items-center gap-3 px-3 py-2 text-[13px] rounded-lg transition-colors group ${isActive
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
                  <span className={isActive || item.isBold ? 'text-xs font-semibold' : 'text-xs font-medium'}>
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom section */}
        <div className="border-t border-gray-100 dark:border-gray-800 px-7 py-6 bg-white dark:bg-gray-950 relative flex flex-col gap-4">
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

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={handleViewToggle}
                className="flex items-center gap-1.5 font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 text-md"
              >
                {isSettingsView ? (
                  <>
                    <LayoutGrid size={16} strokeWidth={2.5} className="text-gray-500 dark:text-gray-500 h-[18px] w-[18px]" />
                    <span>Dashboard</span>
                  </>
                ) : (
                  <>
                    <Settings size={16} strokeWidth={2.5} className="text-gray-500 dark:text-gray-500 h-[18px] w-[18px]" />
                    <span>Settings</span>
                  </>
                )}
              </button>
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
