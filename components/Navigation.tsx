import React from 'react';
import { 
  Heart, 
  Calendar, 
  MessageCircle, 
  User, 
  Wine, 
  List, 
  Settings, 
  Grid, 
  ClipboardList
} from 'lucide-react';
import { Compass, User as UserPhosphor, Car } from '@phosphor-icons/react';
import { UserRole } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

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

const Navigation: React.FC<NavigationProps> = ({ 
  role, 
  businessCategory,
  currentView, 
  setView, 
  unreadMessagesCount = 0, 
  unreadNotificationsCount = 0, 
  isVisible = true,
  appMode = 'hosting'
}) => {
  const { t } = useLanguage();

  // Explorer Tabs
  const explorerItems = [
    { id: 'home', icon: Compass, label: 'Explore', badge: 0 },
    { id: 'favorites', icon: Heart, label: 'Favorites', badge: 0 }, 
    { id: 'bookings', icon: Calendar, label: 'Bookings', badge: 0 },
    { id: 'messages', icon: MessageCircle, label: 'Inbox', badge: unreadMessagesCount },
    { id: 'profile', icon: UserPhosphor, label: 'Profile', badge: unreadNotificationsCount },
  ];

  // Guide Tabs (Strictly 5 items as requested)
  const expertItems = [
    { id: 'home', icon: Compass, label: 'Explore' },
    { id: 'listings', icon: businessCategory === 'Wine Tasting' ? Wine : List, label: businessCategory === 'Wine Tasting' ? 'My Listings' : 'Listings' },
    { id: 'bookings', icon: Calendar, label: 'Schedule' },
    { id: 'messages', icon: MessageCircle, label: 'Inbox', badge: unreadMessagesCount },
    { id: 'profile', icon: UserPhosphor, label: 'Profile', badge: unreadNotificationsCount },
  ];

  // Partner Tabs
  const partnerItems = [
    { id: 'home', icon: Grid, label: 'Overview' },
    { id: 'schedule', icon: Calendar, label: 'Reservations' },
    { id: 'listings', icon: ClipboardList, label: 'Listings' },
    { id: 'messages', icon: MessageCircle, label: 'Inbox', badge: unreadMessagesCount },
    { id: 'profile', icon: UserPhosphor, label: 'Profile' },
  ];

  // Admin Tabs
  const adminItems = [
    { id: 'home', icon: Compass, label: 'Explore' },
    { id: 'favorites', icon: Heart, label: 'Favorites' },
    { id: 'bookings', icon: Calendar, label: 'Bookings' },
    { id: 'messages', icon: MessageCircle, label: 'Inbox', badge: unreadMessagesCount },
    { id: 'profile', icon: UserPhosphor, label: 'Profile' },
  ];

  // Driver Tabs (Monochrome theme, elegantly matching requested 4 tabs)
  const driverItems = [
    { id: 'home', icon: Compass, label: 'Dashboard' },
    { id: 'bookings', icon: Car, label: 'Rides' },
    { id: 'messages', icon: MessageCircle, label: 'Inbox', badge: unreadMessagesCount },
    { id: 'profile', icon: UserPhosphor, label: 'Profile', badge: unreadNotificationsCount },
  ];

  const items = (appMode === 'exploring') ? explorerItems :
                role === UserRole.DRIVER ? driverItems :
                (role === UserRole.LOCAL_EXPERT || role === UserRole.SOMMELIER || role === UserRole.GASTRO_GUIDE) ? expertItems : 
                role === UserRole.EXPLORER ? explorerItems : 
                role === UserRole.ADMIN ? adminItems :
                partnerItems;

  const isExplorer = role === UserRole.EXPLORER || appMode === 'exploring';

  return (
    <nav className={`fixed bottom-0 left-0 right-0 z-[110] ${isExplorer ? 'bg-zinc-50 dark:bg-[#09090b] border-zinc-200 dark:border-white/5' : 'bg-[#09090b] border-white/5'} pb-8 pt-2 px-4 border-t transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${isVisible ? 'translate-y-0' : 'translate-y-[150%] pointer-events-none'}`}>
      <div className="max-w-md mx-auto flex justify-between items-center relative">
        {items.map((item) => {
          const isHomeSubView = [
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
            'sample_itinerary'
          ].includes(currentView);
          const isActive = currentView === item.id || (item.id === 'home' && isHomeSubView);
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setView(item.id)}
              className={`relative flex flex-col items-center gap-1 flex-1 py-1 group`}
            >
              <div className="relative z-10">
                <Icon 
                  className={`size-5 transition-colors duration-300 ${isActive ? 'text-zinc-900 dark:text-white' : (isExplorer ? 'text-zinc-600 dark:text-zinc-400' : 'text-zinc-400')}`} 
                  strokeWidth={(Icon === Compass || Icon === UserPhosphor || Icon === Car) ? undefined : (isActive ? 2.5 : 2)}
                  weight={(Icon === Compass || Icon === UserPhosphor || Icon === Car) ? (isActive ? "bold" : "regular") : undefined}
                />
                
                {item.badge! > 0 && (
                  <div className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[9px] font-black min-w-[16px] h-[16px] flex items-center justify-center rounded-full border-2 border-white dark:border-zinc-950 shadow-sm z-10">
                    {item.badge}
                  </div>
                )}
              </div>

              <span 
                className={`text-[9px] font-medium tracking-widest normal-case z-10 transition-colors duration-300 ${isActive ? 'text-zinc-900 dark:text-white' : (isExplorer ? 'text-zinc-600 dark:text-zinc-400' : 'text-zinc-400')}`}
              >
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
