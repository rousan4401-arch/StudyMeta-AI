import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Crown,
  Download,
  FileText,
  GraduationCap,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  X,
} from 'lucide-react';
import type { NavSection, StudyWorkspaceState } from '../types/study';
import { searchWorkspace } from '../utils/studyLogic';

interface LayoutShellProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  state: StudyWorkspaceState;
  onMarkAllNotificationsRead: () => void;
  onMarkNotificationRead: (id: string) => void;
  onUpdatePlan: (plan: 'Free' | 'Pro Student') => void;
  onExportWorkspace: () => void;
  children: React.ReactNode;
}

const NAV_GROUPS: Array<{
  groupLabel: string;
  items: Array<{
    id: NavSection;
    label: string;
    breadcrumbGroup: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}> = [
  {
    groupLabel: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', breadcrumbGroup: 'Workspace', icon: LayoutDashboard },
    ],
  },
  {
    groupLabel: 'AI Learning Studio',
    items: [
      { id: 'tutor', label: 'AI Tutor', breadcrumbGroup: 'Learning Studio', icon: MessageSquareText },
      { id: 'pdf', label: 'Chat with PDF', breadcrumbGroup: 'Learning Studio', icon: FileText },
      { id: 'notes', label: 'Smart Notes', breadcrumbGroup: 'Learning Studio', icon: BookOpen },
      { id: 'quiz', label: 'Quiz Generator', breadcrumbGroup: 'Learning Studio', icon: HelpCircle },
      { id: 'flashcards', label: 'Flashcards', breadcrumbGroup: 'Learning Studio', icon: Layers },
    ],
  },
  {
    groupLabel: 'Planning & Insights',
    items: [
      { id: 'planner', label: 'Study Planner', breadcrumbGroup: 'Planning', icon: CalendarClock },
      { id: 'analytics', label: 'Progress Analytics', breadcrumbGroup: 'Insights', icon: BarChart3 },
      { id: 'settings', label: 'Settings', breadcrumbGroup: 'Account', icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export const LayoutShell: React.FC<LayoutShellProps> = ({
  activeSection,
  onNavigate,
  state,
  onMarkAllNotificationsRead,
  onMarkNotificationRead,
  onUpdatePlan,
  onExportWorkspace,
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const notifContainerRef = useRef<HTMLDivElement>(null);
  const profileContainerRef = useRef<HTMLDivElement>(null);

  const activeNavMeta =
    ALL_NAV_ITEMS.find((item) => item.id === activeSection) || ALL_NAV_ITEMS[0];

  const unreadCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  const searchResults = useMemo(
    () => searchWorkspace(state, searchQuery),
    [state, searchQuery]
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false);
      }
      if (
        notifContainerRef.current &&
        !notifContainerRef.current.contains(event.target as Node)
      ) {
        setNotifOpen(false);
      }
      if (
        profileContainerRef.current &&
        !profileContainerRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileNavOpen(false);
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileMenuOpen(false);
        setUpgradeOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSelectNav = (section: NavSection) => {
    onNavigate(section);
    setMobileNavOpen(false);
  };

  const initials = state.profile.name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const renderNavLinks = (collapsed: boolean) => (
    <nav aria-label="Main navigation" className="flex-1 px-2.5 py-4 overflow-y-auto space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.groupLabel}>
          {!collapsed && (
            <div className="px-3 mb-1.5 text-[11px] font-semibold tracking-wide text-[#8C8FA8]">
              {group.groupLabel}
            </div>
          )}
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={collapsed ? item.label : undefined}
                  aria-label={item.label}
                  onClick={() => handleSelectNav(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group relative flex w-full items-center ${
                    collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                  } rounded-xl py-2.5 text-[13px] font-medium transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8064E8] ${
                    isActive
                      ? 'bg-[#EAE5FF]/75 text-[#17152D] font-semibold'
                      : 'text-[#52546D] hover:bg-[#F3F4FA] hover:text-[#17152D]'
                  }`}
                >
                  <Icon
                    className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                      isActive
                        ? 'text-[#8064E8]'
                        : 'text-[#7C7F99] group-hover:text-[#17152D]'
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F8F9FC] text-[#202033] flex">
      {/* Collapsible Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#E6E8F0] z-30 transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'lg:w-[74px]' : 'lg:w-64'
        }`}
      >
        <div
          className={`flex items-center ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          } h-16 border-b border-[#E6E8F0] shrink-0`}
        >
          {!sidebarCollapsed ? (
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="flex items-center gap-2.5 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8064E8] rounded-lg"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#17152D] text-white shrink-0">
                <GraduationCap className="h-[18px] w-[18px] text-[#EAE5FF]" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-[15px] font-bold tracking-tight text-[#17152D] leading-tight whitespace-nowrap">
                  StudyMate AI
                </div>
                <div className="text-[11px] text-[#6A6C85] leading-tight truncate">
                  Study smarter. Learn faster.
                </div>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#17152D] text-white hover:bg-[#262348] transition-colors"
            >
              <GraduationCap className="h-[18px] w-[18px] text-[#EAE5FF]" />
            </button>
          )}

          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7A7D96] hover:bg-[#F3F4FA] hover:text-[#17152D] transition-colors shrink-0"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {renderNavLinks(sidebarCollapsed)}

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-[#E6E8F0]">
          {sidebarCollapsed ? (
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                aria-label="Expand sidebar"
                title="Expand sidebar"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6E8F0] text-[#545670] hover:bg-[#F3F4FA] hover:text-[#17152D] transition-colors"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setUpgradeOpen(true)}
                aria-label="Upgrade plan"
                title="Upgrade plan"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#17152D] text-[#EAE5FF] hover:bg-[#262348] transition-colors"
              >
                <Crown className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="rounded-xl bg-[#F8F9FC] border border-[#E6E8F0] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#17152D]">
                  {state.profile.plan} Plan
                </span>
                <span className="font-mono text-[11px] text-[#6A6C85] tabular-nums">
                  {state.profile.streakDays}d streak
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#6A6C85] leading-relaxed">
                {state.profile.plan === 'Pro Student'
                  ? 'Pro benefits active across tutoring, PDF analysis, and quizzes.'
                  : 'Upgrade for unlimited PDF uploads and extended study plans.'}
              </p>
              <button
                type="button"
                onClick={() => setUpgradeOpen(true)}
                className="mt-2.5 w-full rounded-lg bg-[#17152D] px-3 py-2 text-xs font-semibold text-white hover:bg-[#262348] transition-colors whitespace-nowrap"
              >
                {state.profile.plan === 'Pro Student' ? 'Manage Plan' : 'Upgrade to Pro'}
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-[#17152D]/35 backdrop-blur-[1px]"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between px-5 h-16 border-b border-[#E6E8F0]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#17152D] text-white">
                  <GraduationCap className="h-4 w-4 text-[#EAE5FF]" />
                </div>
                <span className="font-display text-base font-bold text-[#17152D]">
                  StudyMate AI
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#545670] hover:bg-[#F3F4FA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(false)}
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ease-out ${
          sidebarCollapsed ? 'lg:pl-[74px]' : 'lg:pl-64'
        }`}
      >
        {/* Top Header with Breadcrumbs, Search, Notifications & Profile Dropdown */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-sm border-b border-[#E6E8F0] px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          {/* Left: Mobile Menu + Breadcrumbs */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E8F0] text-[#202033] hover:bg-[#F8F9FC] shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="hidden xl:flex items-center gap-1.5 text-xs shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="text-[#7A7D96] hover:text-[#17152D] transition-colors whitespace-nowrap"
              >
                {activeNavMeta.breadcrumbGroup}
              </button>
              <ChevronRight className="h-3.5 w-3.5 text-[#B4B7CE]" />
              <span className="font-semibold text-[#17152D] whitespace-nowrap">
                {activeNavMeta.label}
              </span>
            </nav>

            {/* Search Bar */}
            <div
              ref={searchContainerRef}
              className="relative flex-1 min-w-0 w-44 sm:w-72 md:w-80 xl:ml-3"
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A7D96]" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search..."
                aria-label="Search workspace"
                className="w-full rounded-xl border border-[#E4E6F0] bg-[#F8F9FC] py-2 pl-9 pr-3 text-sm text-[#202033] placeholder:text-[#7A7D96] focus:border-[#8064E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#EAE5FF] transition-all"
              />

              {searchOpen && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 mt-2 rounded-xl border border-[#E6E8F0] bg-white shadow-xl overflow-hidden z-40 animate-modal-in">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-5 text-sm text-[#6A6C85] text-center">
                      No matching study items for “{searchQuery}”.
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#F0F1F7] max-h-80 overflow-y-auto">
                      {searchResults.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => {
                              onNavigate(item.section);
                              setSearchOpen(false);
                              setSearchQuery('');
                            }}
                            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#F8F9FC] transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-[#17152D] truncate">
                                {item.title}
                              </div>
                              <div className="text-xs text-[#6A6C85] truncate">
                                {item.subtitle}
                              </div>
                            </div>
                            <span className="text-xs font-medium text-[#8064E8] shrink-0">
                              {item.category}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setUpgradeOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#17152D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#262348] transition-colors whitespace-nowrap shrink-0"
            >
              <Crown className="h-3.5 w-3.5 text-[#C4B5FA]" />
              <span>{state.profile.plan === 'Pro Student' ? 'Pro Active' : 'Upgrade Plan'}</span>
            </button>

            {/* Notifications */}
            <div ref={notifContainerRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileMenuOpen(false);
                }}
                aria-label="Notifications"
                aria-expanded={notifOpen}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E8F0] bg-white text-[#545670] hover:bg-[#F8F9FC] hover:text-[#17152D] transition-colors"
              >
                <Bell className="h-[18px] w-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#8064E8] px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#E6E8F0] bg-white shadow-xl z-40 overflow-hidden animate-modal-in">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#F0F1F7]">
                    <span className="font-display text-sm font-semibold text-[#17152D]">
                      Notifications
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllNotificationsRead}
                        className="text-xs font-medium text-[#8064E8] hover:text-[#6D50D8]"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-[#F0F1F7] max-h-80 overflow-y-auto">
                    {state.notifications.map((notif) => (
                      <button
                        key={notif.id}
                        type="button"
                        onClick={() => {
                          onMarkNotificationRead(notif.id);
                          onNavigate(notif.targetSection);
                          setNotifOpen(false);
                        }}
                        className={`block w-full px-4 py-3 text-left hover:bg-[#F8F9FC] transition-colors ${
                          notif.read ? 'opacity-70' : 'bg-[#EAE5FF]/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#17152D]">
                            {notif.title}
                          </span>
                          <span className="text-[11px] text-[#7A7D96] shrink-0">
                            {notif.time}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#545670] leading-relaxed">
                          {notif.detail}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div ref={profileContainerRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                aria-label={`Open profile menu for ${state.profile.name}`}
                aria-expanded={profileMenuOpen}
                className="flex items-center gap-2 rounded-xl border border-[#E6E8F0] bg-white py-1 pl-1.5 pr-2.5 hover:bg-[#F8F9FC] transition-colors"
              >
                {!avatarFailed && state.profile.avatarUrl ? (
                  <img
                    src={state.profile.avatarUrl}
                    alt={`${state.profile.name} profile portrait`}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-8 w-8 rounded-lg object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EAE5FF] font-display text-xs font-bold text-[#17152D] shrink-0">
                    {initials || 'ST'}
                  </div>
                )}
                <div className="hidden md:block text-left min-w-0">
                  <div className="text-xs font-semibold text-[#17152D] leading-tight truncate max-w-[100px]">
                    {state.profile.name}
                  </div>
                  <div className="text-[11px] text-[#6A6C85] leading-tight">
                    {state.profile.plan}
                  </div>
                </div>
                <ChevronDown className="hidden md:block h-3.5 w-3.5 text-[#7A7D96]" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#E6E8F0] bg-white shadow-xl z-40 overflow-hidden animate-modal-in">
                  <div className="px-4 py-3.5 border-b border-[#F0F1F7]">
                    <div className="text-sm font-semibold text-[#17152D] truncate">
                      {state.profile.name}
                    </div>
                    <div className="text-xs text-[#6A6C85] truncate">{state.profile.email}</div>
                    <div className="mt-1.5 text-[11px] text-[#7A7D96]">
                      {state.profile.plan} · {state.profile.streakDays}-day streak
                    </div>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('settings');
                        setProfileMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#202033] hover:bg-[#F8F9FC] transition-colors"
                    >
                      <Settings className="h-4 w-4 text-[#7A7D96]" />
                      <span>Account & Preferences</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('analytics');
                        setProfileMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#202033] hover:bg-[#F8F9FC] transition-colors"
                    >
                      <BarChart3 className="h-4 w-4 text-[#7A7D96]" />
                      <span>Progress Analytics</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onExportWorkspace();
                        setProfileMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#202033] hover:bg-[#F8F9FC] transition-colors"
                    >
                      <Download className="h-4 w-4 text-[#7A7D96]" />
                      <span>Export Study Data</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUpgradeOpen(true);
                        setProfileMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#8064E8] hover:bg-[#EAE5FF]/40 transition-colors"
                    >
                      <Crown className="h-4 w-4" />
                      <span>
                        {state.profile.plan === 'Pro Student' ? 'Manage Pro Plan' : 'Upgrade to Pro'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Viewport with smooth page entrance */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <div key={activeSection} className="animate-page-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Upgrade Plan Modal */}
      {upgradeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#17152D]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="StudyMate AI Plans"
        >
          <div className="animate-modal-in w-full max-w-2xl rounded-2xl border border-[#E6E8F0] bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 border-b border-[#E6E8F0]">
              <div>
                <h2 className="font-display text-lg font-bold text-[#17152D]">
                  Choose your StudyMate AI plan
                </h2>
                <p className="text-xs text-[#6A6C85] mt-0.5">
                  Flexible plans designed for high school, college, and exam prep.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUpgradeOpen(false)}
                aria-label="Close upgrade dialog"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#545670] hover:bg-[#F3F4FA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 p-6">
              {/* Free Plan */}
              <div
                className={`rounded-xl border p-5 flex flex-col justify-between ${
                  state.profile.plan === 'Free'
                    ? 'border-[#8064E8] bg-[#EAE5FF]/20'
                    : 'border-[#E6E8F0] bg-white'
                }`}
              >
                <div>
                  <div className="text-xs font-medium text-[#6A6C85]">For everyday coursework</div>
                  <h3 className="mt-1 font-display text-lg font-bold text-[#17152D]">
                    Free Student
                  </h3>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span className="font-display text-3xl font-bold text-[#17152D] tabular-nums">
                      $0
                    </span>
                    <span className="text-xs text-[#6A6C85]">/ month</span>
                  </div>
                  <ul className="mt-4 space-y-2.5 text-xs text-[#43455E]">
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#8064E8] shrink-0" />
                      <span>25 AI Tutor prompts per day (EN, HI, BN)</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#8064E8] shrink-0" />
                      <span>Up to 3 PDF documents in workspace</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#8064E8] shrink-0" />
                      <span>Smart Notes, Quizzes & Flashcard decks</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#8064E8] shrink-0" />
                      <span>Weekly analytics & Study Planner</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onUpdatePlan('Free');
                    setUpgradeOpen(false);
                  }}
                  className={`mt-6 w-full rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors ${
                    state.profile.plan === 'Free'
                      ? 'bg-[#EAE5FF] text-[#17152D]'
                      : 'border border-[#D9DCEB] bg-white text-[#17152D] hover:bg-[#F8F9FC]'
                  }`}
                >
                  {state.profile.plan === 'Free' ? 'Current Plan' : 'Switch to Free'}
                </button>
              </div>

              {/* Pro Plan */}
              <div
                className={`rounded-xl border p-5 flex flex-col justify-between ${
                  state.profile.plan === 'Pro Student'
                    ? 'border-[#8064E8] bg-[#EAE5FF]/25'
                    : 'border-[#17152D] bg-[#17152D] text-white'
                }`}
              >
                <div>
                  <div
                    className={`text-xs font-medium ${
                      state.profile.plan === 'Pro Student' ? 'text-[#8064E8]' : 'text-[#EAE5FF]'
                    }`}
                  >
                    For intensive exam prep
                  </div>
                  <h3
                    className={`mt-1 font-display text-lg font-bold ${
                      state.profile.plan === 'Pro Student' ? 'text-[#17152D]' : 'text-white'
                    }`}
                  >
                    Pro Student
                  </h3>
                  <div className="mt-2 flex items-baseline gap-1">
                    <span
                      className={`font-display text-3xl font-bold tabular-nums ${
                        state.profile.plan === 'Pro Student' ? 'text-[#17152D]' : 'text-white'
                      }`}
                    >
                      $9
                    </span>
                    <span
                      className={`text-xs ${
                        state.profile.plan === 'Pro Student' ? 'text-[#6A6C85]' : 'text-[#C8C5E3]'
                      }`}
                    >
                      / month
                    </span>
                  </div>
                  <ul
                    className={`mt-4 space-y-2.5 text-xs ${
                      state.profile.plan === 'Pro Student' ? 'text-[#43455E]' : 'text-[#E5E3F5]'
                    }`}
                  >
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#8064E8] shrink-0" />
                      <span>Unlimited Gemini AI Tutor conversations</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#8064E8] shrink-0" />
                      <span>Unlimited PDF & textbook chapter Q&A</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#8064E8] shrink-0" />
                      <span>Unlimited AI Quizzes & Flashcard generation</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#8064E8] shrink-0" />
                      <span>Priority exam readiness & revision exports</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onUpdatePlan('Pro Student');
                    setUpgradeOpen(false);
                  }}
                  className="mt-6 w-full rounded-xl bg-[#8064E8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#6D50D8] transition-colors"
                >
                  {state.profile.plan === 'Pro Student'
                    ? 'Pro Plan Active'
                    : 'Activate Pro Student'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
