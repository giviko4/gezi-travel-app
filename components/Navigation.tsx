import React from 'react';
import {
  Heart,
  Calendar,
  MessageCircle,
  Wine,
  List,
  Grid,
  ClipboardList,
} from 'lucide-react';
import { Compass, User as UserPhosphor, Car } from '@phosphor-icons/react';
import { UserRole } from '../types';

interface NavigationProps {
  role: UserRole;
  businessCategory?: string;
  currentView: string;
  setView: (view: any) => void;
  unreadMessagesCount?: number;
  unreadNotificationsCount?: number;
  isVisible?: boolean;
  appMode?: 'hosting' | 'exploring';
}

interface NavItem {
  id: string;
  icon: React.ComponentType<any>;
  label: string;
  badge?: number;
}

const HOME_SUB_VIEWS = new Set([
  'tours_list',
  'partners_list',
  'tour_detail',
  'partner_detail',
  'transport_detail',
  'sommelier_reserve',
  'gastro_guide',
  'culinary_gallery',
  'itinerary_planner',
  'planning_quiz',
  'payment_stage',
  'how_it_works',
  'expert_discovery',
  'sample_itinerary',
]);

const Navigation: React.FC<NavigationProps> = ({
  role,
  businessCategory,
  currentView,
  setView,
  unreadMessagesCount = 0,
  unreadNotificationsCount = 0,
  isVisible = true,
  appMode = 'hosting',
}) => {
  // Explorer Tabs
  const explorerItems: NavItem[] = [
    { id: 'home', icon: Compass, label: 'Explore', badge: 0 },
    { id: 'favorites', icon: Heart, label: 'Favorites', badge: 0 },
    { id: 'bookings', icon: Calendar, label: 'Bookings', badge: 0 },
    { id: 'messages', icon: MessageCircle, label: 'Inbox', badge: unreadMessagesCount },
    { id: 'profile', icon: UserPhosphor, label: 'Profile', badge: unreadNotificationsCount },
  ];

  // Guide Tabs (Strictly 5 items)
  const expertItems: NavItem[] = [
    { id: 'home', icon: Compass, label: 'Explore' },
    {
      id: 'listings',
      icon: businessCategory === 'Wine Tasting' ? Wine : List,
      label: businessCategory === 'Wine Tasting' ? 'My Listings' : 'Listings',
    },
    { id: 'bookings', icon: Calendar, label: 'Schedule' },
    { id: 'messages', icon: MessageCircle, label: 'Inbox', badge: unreadMessagesCount },
    { id: 'profile', icon: UserPhosphor, label: 'Profile', badge: unreadNotificationsCount },
  ];

  // Partner Tabs
  const partnerItems: NavItem[] = [
    { id: 'home', icon: Grid, label: 'Overview' },
    { id: 'schedule', icon: Calendar, label: 'Reservations' },
    { id: 'listings', icon: ClipboardList, label: 'Listings' },
    { id: 'messages', icon: MessageCircle, label: 'Inbox', badge: unreadMessagesCount },
    { id: 'profile', icon: UserPhosphor, label: 'Profile' },
  ];

  // Admin Tabs
  const adminItems: NavItem[] = [
    { id: 'home', icon: Compass, label: 'Explore' },
    { id: 'favorites', icon: Heart, label: 'Favorites' },
    { id: 'bookings', icon: Calendar, label: 'Bookings' },
    { id: 'messages', icon: MessageCircle, label: 'Inbox', badge: unreadMessagesCount },
    { id: 'profile', icon: UserPhosphor, label: 'Profile' },
  ];

  // Driver Tabs (4 tabs)
  const driverItems: NavItem[] = [
    { id: 'home', icon: Compass, label: 'Dashboard' },
    { id: 'bookings', icon: Car, label: 'Rides' },
    { id: 'messages', icon: MessageCircle, label: 'Inbox', badge: unreadMessagesCount },
    { id: 'profile', icon: UserPhosphor, label: 'Profile', badge: unreadNotificationsCount },
  ];

  const items =
    appMode === 'exploring'
      ? explorerItems
      : role === UserRole.DRIVER
      ? driverItems
      : role === UserRole.LOCAL_EXPERT ||
        role === UserRole.SOMMELIER ||
        role === UserRole.GASTRO_GUIDE
      ? expertItems
      : role === UserRole.EXPLORER
      ? explorerItems
      : role === UserRole.ADMIN
      ? adminItems
      : partnerItems;

  const isExplorer = role === UserRole.EXPLORER || appMode === 'exploring';

  const activeItem =
    items.find(
      (item) =>
        currentView === item.id ||
        (item.id === 'home' && HOME_SUB_VIEWS.has(currentView))
    ) ?? items[0];

  const activeValue = activeItem?.id ?? 'home';

  return (
    <nav
      aria-label="Primary Navigation"
      className={`fixed bottom-0 left-0 right-0 z-[110] pb-[var(--safe-area-bottom)] border-t transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
        isVisible
          ? 'translate-y-0 pointer-events-auto'
          : 'translate-y-full pointer-events-none'
      } ${
        isExplorer
          ? 'bg-white dark:bg-[#09090b] border-zinc-200/80 dark:border-white/[0.1]'
          : 'bg-[#09090b] border-white/[0.1]'
      }`}
    >
      <div
        role="tablist"
        aria-label="Main views"
        className="w-full max-w-lg mx-auto h-[64px] px-2 flex items-center justify-around"
      >
        {items.map((item) => {
          const isActive = item.id === activeValue;
          const Icon = item.icon;
          const isPhosphor =
            Icon === Compass || Icon === UserPhosphor || Icon === Car;

          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setView(item.id)}
              className={`relative flex-1 min-w-0 h-full flex flex-col items-center justify-center gap-1.5 px-1 cursor-pointer select-none outline-none transition-colors duration-150 ${
                isActive
                  ? isExplorer
                    ? 'text-zinc-950 dark:text-white'
                    : 'text-white'
                  : isExplorer
                  ? 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span className="relative flex items-center justify-center">
                <Icon
                  className="size-[22px]"
                  strokeWidth={isPhosphor ? undefined : 1.85}
                  weight={isPhosphor ? 'regular' : undefined}
                />

                {item.badge! > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-2 bg-red-500 text-white text-[9px] font-black min-w-[16px] h-[16px] px-1 flex items-center justify-center rounded-full border-2 shadow-sm leading-none ${
                      isExplorer
                        ? 'border-white dark:border-[#09090b]'
                        : 'border-[#09090b]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </span>

              <span className="text-[11px] font-medium tracking-[0.015em] leading-none whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default Navigation;
