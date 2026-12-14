
import React, { useState, useRef, useEffect } from 'react';
import { ChevronLeft, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { User, Bell, CheckCircle, Translate, CreditCard, Money, Bug, FileText } from '@phosphor-icons/react';
import { UserRole, Notification } from '../types';
import { supabase } from '../supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { useCurrency } from '../contexts/CurrencyContext';
import { LegalDocumentModal, LegalDocumentType } from '../components/LegalDocumentsModal';
import onboardingBg from '../src/assets/images/pexels-julia-volk-5272985-EDIT.jpg';
import sommelierReserveBg from './pexels-eduardo-aleman-191860784-11401286.jpg';
import gastroGuideBg from '../src/assets/images/pexels-nadin-sh-78971847-23285787_optimized_250.jpg';
import localExpertBg from '../src/assets/images/pexels-yusif-atakishiyev-332281195-17286332_optimized_250.jpg';

interface ProfileViewProps {
  role: UserRole;
  profileName: string;
  userAvatar?: string;
  currentUserId: string;
  onProfileUpdate: () => void;
  onPersonalInfoClick?: () => void;
  onPaymentsClick?: () => void;
  onSecurityClick?: () => void;
  onSignOut?: () => void;
  isDarkMode?: boolean;
  toggleTheme?: (event?: React.MouseEvent | React.TouchEvent) => void;
  onEnterAdminMode?: () => void;
  notifications?: Notification[];
  onNotificationsClick?: () => void;
  onBack?: () => void;
  appMode: 'hosting' | 'exploring';
  setAppMode: (mode: 'hosting' | 'exploring') => void;
  setRootView: (view: string) => void;
  isAdmin?: boolean;
  onUpgradeRole?: (role: UserRole) => void;
  onSommelierSelect?: () => void;
  onGastroSelect?: () => void;
  onLocalExpertSelect?: () => void;
  onDriverSelect?: () => void;
  onPartnerSelect?: () => void;
  onboardingCompleted?: boolean;
}

const compressImage = (file: File, maxSizeBytes: number = 100 * 1024): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;

        // If very large, let's downscale to reasonable dimensions first
        const maxDimension = 1200;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas context is not available"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        // Iterative compression to get under 100 KB
        let quality = 0.9;
        let dataUrl = "";
        
        const attemptCompression = () => {
          dataUrl = canvas.toDataURL("image/jpeg", quality);
          const approxSize = dataUrl.length * 0.75;
          if (approxSize > maxSizeBytes && quality > 0.15) {
            quality -= 0.08;
            attemptCompression();
          } else {
            resolve(dataUrl);
          }
        };

        attemptCompression();
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
};

const ProfileView: React.FC<ProfileViewProps> = ({ 
  role, 
  profileName, 
  userAvatar, 
  currentUserId,
  onProfileUpdate,
  onPersonalInfoClick, 
  onPaymentsClick, 
  onSecurityClick, 
  onSignOut,
  isDarkMode,
  toggleTheme,
  onEnterAdminMode,
  notifications,
  onNotificationsClick,
  onBack,
  appMode,
  setAppMode,
  setRootView,
  isAdmin = false,
  onUpgradeRole,
  onSommelierSelect,
  onGastroSelect,
  onLocalExpertSelect,
  onDriverSelect,
  onPartnerSelect,
  onboardingCompleted = true
}) => {
  const { t, setLanguage, language } = useLanguage();
  const { currency, setCurrency } = useCurrency();
  const isGuide = role === UserRole.LOCAL_EXPERT;
  const [isUploading, setIsUploading] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showHostSelection, setShowHostSelection] = useState(false);
  const [showHostWelcome, setShowHostWelcome] = useState(false);
  const [welcomeRole, setWelcomeRole] = useState<UserRole | null>(null);
  const [selectedHostObj, setSelectedHostObj] = useState<any>(null);
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);

  useEffect(() => {
    if (showHostSelection) {
      setShowHostWelcome(false);
      setWelcomeRole(null);
    }
  }, [showHostSelection]);

  // Preload background images to prevent black flashing/reloading issues
  useEffect(() => {
    const imagesToPreload = [
      gastroGuideBg || "/gastro-bg.jpg",
      localExpertBg || "/local-expert-bg.jpg",
      sommelierReserveBg || onboardingBg || "/onboarding-bg.jpg",
      "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=1200&q=80"
    ];
    imagesToPreload.forEach(src => {
      if (src) {
        const img = new Image();
        img.src = src;
      }
    });
  }, []);
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocumentType | null>(null);
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [showBugModal, setShowBugModal] = useState(false);
  const [bugType, setBugType] = useState<'bug' | 'feature' | 'feedback' | 'other'>('bug');
  const [bugDescription, setBugDescription] = useState('');
  const [isSubmittingBug, setIsSubmittingBug] = useState(false);
  const [bugSubmittingSuccess, setBugSubmittingSuccess] = useState(false);
  const [bugSubmittingError, setBugSubmittingError] = useState<string | null>(null);
  const [bugScreenshot, setBugScreenshot] = useState<string | null>(null);
  const [bugScreenshotSize, setBugScreenshotSize] = useState<string | null>(null);
  const [isCompressingScreenshot, setIsCompressingScreenshot] = useState(false);

  const handleScreenshotChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsCompressingScreenshot(true);
    setBugSubmittingError(null);

    try {
      const compressedBase64 = await compressImage(file, 100 * 1024);
      setBugScreenshot(compressedBase64);

      const sizeInBytes = Math.round(compressedBase64.length * 0.75);
      const sizeInKb = (sizeInBytes / 1024).toFixed(1);
      setBugScreenshotSize(`${sizeInKb} KB`);
    } catch (err: any) {
      console.error("Screenshot select/compress failed:", err);
      setBugSubmittingError(
        language === 'ka'
          ? "სურათის დამუშავება ვერ მოხერხდა"
          : "Failed to process screenshot."
      );
    } finally {
      setIsCompressingScreenshot(false);
    }
  };

  const handleBugSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId || isSubmittingBug || isCompressingScreenshot) return;
    if (!bugDescription.trim()) {
      setBugSubmittingError(
        language === 'ka'
          ? "გთხოვთ შეავსოთ აღწერა"
          : "Please provide a description."
      );
      return;
    }

    setIsSubmittingBug(true);
    setBugSubmittingError(null);

    try {
      // Robust DB insert: tries with 'screenshot' first; falls back without if any schema mismatch/missing column error occurs
      let insertError;
      const { error: primaryError } = await supabase.from('bug_reports').insert({
        user_id: currentUserId,
        type: bugType,
        description: bugDescription,
        status: 'new',
        screenshot: bugScreenshot
      });

      if (primaryError) {
        console.warn("Primary DB insert failed (possibly due to missing 'screenshot' column), attempting text-only fallback insert:", primaryError);
        const { error: fallbackError } = await supabase.from('bug_reports').insert({
          user_id: currentUserId,
          type: bugType,
          description: bugDescription,
          status: 'new'
        });
        insertError = fallbackError;
      } else {
        insertError = primaryError;
      }

      if (insertError) throw insertError;

      // Fetch user session for email to include in the telegram notification
      const { data: { user } } = await supabase.auth.getUser();

      // Notify Telegram via backend API
      try {
        const response = await fetch('/api/notify-telegram', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: bugType,
            description: bugDescription,
            user_name: profileName || user?.user_metadata?.full_name || 'Anonymous',
            user_email: user?.email || 'No email available',
            screenshot: bugScreenshot
          })
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          console.error("Telegram notification failed on backend server:", errData);
        } else {
          console.log("Telegram notification sent successfully to backend");
        }
      } catch (notifyErr) {
        console.warn("Telegram notification background relay network failure:", notifyErr);
        // We don't block success if only notification fails but DB insert worked
      }

      setBugSubmittingSuccess(true);
      setBugDescription('');
      setBugScreenshot(null);
      setBugScreenshotSize(null);
      setTimeout(() => {
        setBugSubmittingSuccess(false);
        setShowBugModal(false);
      }, 2000);
    } catch (err: any) {
      console.error("Error submitting bug report:", err);
      setBugSubmittingError(
        language === 'ka'
          ? "დაფიქსირდა შეცდომა გაგზავნისას"
          : "An error occurred while submitting, please try again."
      );
    } finally {
      setIsSubmittingBug(false);
    }
  };
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleHostRoleUpgrade = async (selectedRole: UserRole, businessCategory?: string, driverType?: 'individual' | 'company') => {
      if (!currentUserId || isUpgrading) return;
      setIsUpgrading(true);
      try {
          const updates: any = {
              role: selectedRole,
              updated_at: new Date().toISOString()
          };

          if (businessCategory) {
              updates.business_category = businessCategory;
              if (businessCategory === 'Transport Company') {
                  updates.business_type = 'Transport';
                  updates.role = UserRole.DRIVER;
                  updates.driver_type = 'company';
                  updates.company_role = 'owner';
              }
          }

          if (driverType === 'individual') {
              updates.driver_type = 'individual';
              updates.role = UserRole.DRIVER;
          }

          if (selectedRole === UserRole.BUSINESS_PARTNER && !updates.business_category) {
              updates.business_category = 'Other';
          }

          const { error } = await supabase.from('profiles').upsert(
              { id: currentUserId, ...updates },
              { onConflict: 'id' }
          );

          if (error) throw error;

          if (selectedRole === UserRole.DRIVER && driverType === 'individual') {
              const { data: exists } = await supabase.from('driver_profiles').select('id').eq('id', currentUserId).maybeSingle();
              if (!exists) {
                  await supabase.from('driver_profiles').insert({ id: currentUserId, is_active: false });
              }
          }

          localStorage.setItem(`onboarding_completed_${currentUserId}`, 'false');
          localStorage.setItem(`onboarding_role_${currentUserId}`, selectedRole);
          localStorage.removeItem(`appData_${currentUserId}`);
          if (onUpgradeRole) {
              onUpgradeRole(selectedRole);
          } else {
              onProfileUpdate();
              setAppMode('hosting');
              setRootView('home');
          }
          setShowHostSelection(false);

      } catch (err: any) {
          console.error("Upgrade error:", err);
          alert("Failed to upgrade account. please try again.");
      } finally {
          setIsUpgrading(false);
      }
  };
  
  // Scroll State
  const [isScrolled, setIsScrolled] = useState(false);
  const lastScrollYRef = useRef<number>(0);
  const isRestoringRef = useRef<boolean>(true);
  const isNavigatingAwayRef = useRef<boolean>(false);

  // Secret Click State
  const [clickCount, setClickCount] = useState(0);
  const clickTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const unreadCount = notifications ? notifications.filter(n => !n.is_read).length : 0;

  // --- SCROLL RESTORATION & LISTENER ---
  useEffect(() => {
    isRestoringRef.current = true;
    isNavigatingAwayRef.current = false;

    const savedPosition = sessionStorage.getItem('profileScrollPosition') || sessionStorage.getItem('profile_saved_scroll');
    const parsedY = savedPosition ? parseInt(savedPosition, 10) : 0;

    const doRestore = (y: number) => {
      if (y > 0) {
        window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
        if (document.documentElement) document.documentElement.scrollTop = y;
        if (document.body) document.body.scrollTop = y;
        setIsScrolled(y > 10);
      }
    };

    let timers: ReturnType<typeof setTimeout>[] = [];
    let rafId: number | null = null;

    if (!isNaN(parsedY) && parsedY > 0) {
      lastScrollYRef.current = parsedY;
      doRestore(parsedY);

      rafId = requestAnimationFrame(() => {
        doRestore(parsedY);
      });

      [20, 60, 150, 300, 500].forEach((delay) => {
        const tid = setTimeout(() => {
          doRestore(parsedY);
          if (delay === 500) {
            isRestoringRef.current = false;
          }
        }, delay);
        timers.push(tid);
      });
    } else {
      const tid = setTimeout(() => {
        isRestoringRef.current = false;
      }, 100);
      timers.push(tid);
    }

    return () => {
      // Save scroll position on unmount in case user navigated away via bottom nav or router
      const currentY = Math.max(
        0,
        window.scrollY || 0,
        document.documentElement?.scrollTop || 0,
        document.body?.scrollTop || 0,
        lastScrollYRef.current
      );
      if (currentY > 0) {
        sessionStorage.setItem('profileScrollPosition', currentY.toString());
        sessionStorage.setItem('profile_saved_scroll', currentY.toString());
      }
      if (rafId !== null) cancelAnimationFrame(rafId);
      timers.forEach(t => clearTimeout(t));
    };
  }, []);

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          // If we are currently restoring or navigating away, ignore scroll events
          if (!isRestoringRef.current && !isNavigatingAwayRef.current) {
            const y = Math.max(
              0,
              window.scrollY || 0,
              document.documentElement?.scrollTop || 0,
              document.body?.scrollTop || 0
            );
            lastScrollYRef.current = y;
            sessionStorage.setItem('profileScrollPosition', y.toString());
            sessionStorage.setItem('profile_saved_scroll', y.toString());

            if (y > 10 && !isScrolled) setIsScrolled(true);
            else if (y <= 10 && isScrolled) setIsScrolled(false);
          }
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isScrolled]);

  const handleNavWithScroll = (navFn?: () => void) => {
    const currentY = Math.max(
      0,
      window.scrollY || 0,
      document.documentElement?.scrollTop || 0,
      document.body?.scrollTop || 0,
      lastScrollYRef.current
    );
    if (currentY > 0) {
      lastScrollYRef.current = currentY;
      sessionStorage.setItem('profileScrollPosition', currentY.toString());
      sessionStorage.setItem('profile_saved_scroll', currentY.toString());
    }
    isNavigatingAwayRef.current = true;
    navFn?.();
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !currentUserId) return;

    setIsUploading(true);

    try {
      const { uploadAvatarSafely } = await import('../services/imageUtils');
      const avatarUrl = await uploadAvatarSafely(file, currentUserId);

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: avatarUrl })
        .eq('id', currentUserId);

      if (updateError) throw updateError;

      // Sync with localStorage cached appData
      try {
        const cacheKey = `appData_${currentUserId}`;
        const cachedDataStr = localStorage.getItem(cacheKey);
        if (cachedDataStr) {
          const appData = JSON.parse(cachedDataStr);
          if (appData.userProfile) {
            appData.userProfile.avatar_url = avatarUrl;
            localStorage.setItem(cacheKey, JSON.stringify(appData));
          }
        }
      } catch (cacheErr) {
        console.warn('Cache sync notice:', cacheErr);
      }

      onProfileUpdate();
    } catch (error: any) {
      console.error('Error uploading avatar:', error);
      alert('Failed to upload image. Please try again.');
    } finally {
      setIsUploading(false);
      if (event.target) event.target.value = '';
    }
  };

  const handleSecretClick = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (clickTimeoutRef.current) {
          clearTimeout(clickTimeoutRef.current);
      }
      const newCount = clickCount + 1;
      setClickCount(newCount);
      if (newCount >= 7) {
          if (onEnterAdminMode) onEnterAdminMode();
          setClickCount(0); 
      } else {
          clickTimeoutRef.current = setTimeout(() => {
              setClickCount(0);
          }, 1000);
      }
  };

  const languages = [
    { code: 'en', label: 'English', flag: '🇺🇸', sub: 'United States' },
    { code: 'ka', label: 'ქართული', flag: '🇬🇪', sub: 'საქართველო' },
    { code: 'ru', label: 'Русский', flag: '🇷🇺', sub: 'Россия' }
  ];

  // Helper to get role style props
  const getRoleStyle = () => {
      switch(role) {
          case UserRole.LOCAL_EXPERT: 
          case UserRole.SOMMELIER:
          case UserRole.GASTRO_GUIDE:
            return { icon: 'person', color: 'text-accent-green', label: t('role_local_expert') };
          case UserRole.BUSINESS_PARTNER: 
            return { icon: 'storefront', color: 'text-purple-400', label: t('role_business_partner') };
          case UserRole.DRIVER:
            return { icon: 'directions_car', color: 'text-zinc-900 dark:text-zinc-100', label: appMode === 'hosting' ? 'DRIVER' : t('role_explorer') };
          case UserRole.ADMIN: 
            return { icon: 'admin_panel_settings', color: 'text-red-400', label: t('role_admin') };
          default: 
            return { icon: 'travel_explore', color: 'text-primary', label: t('role_explorer') };
      }
  };

  const roleData = getRoleStyle();

  return (
    <>
        {/* Language Modal */}
        <AnimatePresence>
            {showLanguageModal && (
                <motion.div 
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 30 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="fixed inset-0 z-[6000] bg-white dark:bg-[#09090b] flex flex-col"
                >
                    <div className="flex items-center gap-4 pt-12 pb-4 px-6 sticky top-0 bg-white dark:bg-[#09090b] z-10 border-b border-gray-100 dark:border-white/5">
                        <button onClick={() => setShowLanguageModal(false)} className="text-gray-900 dark:text-white hover:opacity-75 transition-opacity flex items-center justify-center p-1">
                            <span className="material-symbols-outlined text-2xl">arrow_back</span>
                        </button>
                        <h2 className="font-bold text-[18px] text-gray-900 dark:text-white tracking-tight">{t('select_language')}</h2>
                    </div>
                    <div className="flex-1 overflow-y-auto px-6 pt-2 pb-6">
                        <div className="flex flex-col">
                            {languages.map((lang) => (
                                <button
                                    key={lang.code}
                                    onClick={() => { 
                                        setLanguage(lang.code as any); 
                                        setShowLanguageModal(false); 
                                    }}
                                    className={`flex items-center justify-between py-6 border-b border-gray-100 dark:border-white/5 transition-all relative ${
                                        language === lang.code 
                                            ? 'bg-transparent' 
                                            : 'bg-transparent active:opacity-70'
                                    }`}
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="text-left flex flex-col gap-0.5">
                                            <span className={`text-base font-bold text-gray-900 dark:text-white ${language === lang.code ? 'text-zinc-900 dark:text-white' : ''}`}>
                                                {lang.label}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="relative h-6 w-6 flex items-center justify-center">
                                        <AnimatePresence mode="wait">
                                            {language === lang.code && (
                                                <motion.div 
                                                    initial={{ opacity: 0, scale: 0.5 }}
                                                    animate={{ opacity: 1, scale: 1 }}
                                                    exit={{ opacity: 0, scale: 0.5 }}
                                                    key="check"
                                                    className="text-zinc-900 dark:text-white"
                                                    transition={{ duration: 0.2 }}
                                                >
                                                    <CheckCircle size={24} weight="fill" />
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>

        {/* Currency Modal Fullscreen */}
        <AnimatePresence>
            {showCurrencyModal && (
                <motion.div 
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 30 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="fixed inset-0 z-[6000] bg-white dark:bg-[#09090b] flex flex-col"
                >
                    <div className="flex items-center gap-4 pt-12 pb-4 px-6 sticky top-0 bg-white dark:bg-[#09090b] z-10 border-b border-gray-100 dark:border-white/5">
                        <button onClick={() => setShowCurrencyModal(false)} className="text-gray-900 dark:text-white hover:opacity-75 transition-opacity flex items-center justify-center p-1">
                            <span className="material-symbols-outlined text-2xl">arrow_back</span>
                        </button>
                        <h2 className="font-bold text-[18px] text-gray-900 dark:text-white tracking-tight">{t('profile_currency')}</h2>
                    </div>
                    <div className="flex-1 overflow-y-auto px-6 pt-2 pb-6">
                        <div className="flex flex-col">
                            {(['GEL', 'USD', 'EUR', 'RUB'] as const).map((c) => (
                                <button
                                    key={c}
                                    onClick={() => {
                                        setCurrency(c);
                                    }}
                                    className={`flex items-center justify-between py-6 border-b border-gray-100 dark:border-white/5 transition-all relative ${
                                        currency === c
                                            ? 'bg-transparent'
                                            : 'bg-transparent active:opacity-70'
                                    }`}
                                >
                                    <div className="flex items-center gap-4">
                                        <motion.span 
                                            layout
                                            className={`flex items-center justify-center w-12 h-12 rounded-full font-bold text-lg transition-colors ${currency === c ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900' : 'bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300'}`}
                                        >
                                            {c === 'GEL' ? '₾' : c === 'USD' ? '$' : c === 'EUR' ? '€' : '₽'}
                                        </motion.span>
                                        <div className="text-left flex flex-col gap-0.5">
                                            <span className={`text-base font-bold text-gray-900 dark:text-white`}>
                                                {c === 'GEL' ? t('profile_currency_gel') : c === 'USD' ? t('profile_currency_usd') : c === 'EUR' ? t('profile_currency_eur') : t('profile_currency_rub')}
                                            </span>
                                            <span className="text-xs font-semibold text-gray-500 uppercase tracking-widest">{c}</span>
                                        </div>
                                    </div>
                                    <div className="relative h-6 w-6 flex items-center justify-center">
                                        <AnimatePresence mode="wait">
                                            {currency === c && (
                                                <motion.div 
                                                    initial={{ opacity: 0, scale: 0.5 }}
                                                    animate={{ opacity: 1, scale: 1 }}
                                                    exit={{ opacity: 0, scale: 0.5 }}
                                                    key="check"
                                                    className="text-zinc-900 dark:text-white"
                                                    transition={{ duration: 0.2 }}
                                                >
                                                    <CheckCircle size={24} weight="fill" />
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>

        <div className="bg-zinc-50 dark:bg-[#09090b] min-h-screen pb-32 animate-view-open transition-colors duration-300">
            
            {/* --- HEADER --- */}
            <header className={`pt-12 px-6 pb-4 bg-zinc-50 dark:bg-[#09090b] transition-all duration-300 flex items-center justify-between sticky top-0 z-[100]`}>
                <div className="flex items-center gap-4">
                    {onBack && (
                        <button 
                            onClick={() => handleNavWithScroll(onBack)}
                            className="p-2 -ml-2 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10 active:scale-90 transition-all text-zinc-900 dark:text-white"
                        >
                            <ChevronLeft className="size-6" />
                        </button>
                    )}
                    <h1 className={`font-black text-zinc-900 dark:text-white tracking-tight transition-all duration-300 ${isScrolled ? 'text-[22px] -translate-y-[5px]' : 'text-[26px] translate-y-0'}`}>
                        {t('nav_profile')}
                    </h1>
                </div>

                <button 
                    onClick={() => handleNavWithScroll(onNotificationsClick)}
                    className={`relative p-2 text-zinc-900 dark:text-white hover:text-zinc-600 dark:hover:text-zinc-300 transition-all active:scale-90 ${isScrolled ? '-translate-y-[5px]' : 'translate-y-0'}`}
                >
                    <Bell size={24} weight="regular" />
                    {unreadCount > 0 && (
                        <span className="absolute top-1.5 right-2 size-2 bg-red-500 rounded-full border border-zinc-100 dark:border-black animate-pulse"></span>
                    )}
                </button>
            </header>

            {/* --- HERO SECTION --- */}
            <div className="relative pt-12 pb-10 px-6 flex flex-row items-center justify-between">
                <div>
                    <h2 className="text-3xl font-black text-zinc-900 dark:text-white tracking-tight mb-1">{profileName.split(' ')[0]}</h2>
                    {role !== UserRole.EXPLORER && (
                        <div className="flex items-center gap-2 mb-2">
                            <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${roleData.color}`}>{roleData.label}</span>
                        </div>
                    )}
                    <button 
                        onClick={() => !isUploading && fileInputRef.current?.click()}
                        className="text-[10px] font-bold text-zinc-600 dark:text-zinc-500 underline decoration-zinc-400 dark:decoration-zinc-700 underline-offset-4 hover:text-zinc-900 dark:hover:text-white transition-colors"
                    >
                        {t('profile_show_profile')}
                    </button>
                </div>

                {/* Avatar with Ring */}
                <div className="relative group cursor-pointer" onClick={() => !isUploading && fileInputRef.current?.click()}>
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleFileSelect} 
                        className="hidden" 
                        accept="image/*"
                    />
                    
                    <div className={`size-20 rounded-full border-4 bg-zinc-200 dark:bg-zinc-900 shadow-2xl overflow-hidden flex items-center justify-center relative z-10 transition-transform duration-500 ${isGuide ? 'border-primary/50' : 'border-zinc-50 dark:border-[#09090b]'}`}>
                        {isUploading ? (
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-20">
                                <div className="size-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                            </div>
                        ) : (
                            <>
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all z-20 backdrop-blur-[2px] pointer-events-none">
                                    <span className="material-symbols-outlined text-white text-xl">add_a_photo</span>
                                </div>
                                <div onClick={handleSecretClick} className="absolute inset-0 z-30 cursor-pointer" title="Update Profile Picture" />
                            </>
                        )}

                        {userAvatar ? (
                            <img src={userAvatar} className="w-full h-full object-cover" alt="Profile" />
                        ) : (
                            <User size={48} className="text-zinc-600 dark:text-zinc-500" weight="regular" />
                        )}
                    </div>
                </div>
            </div>

            {/* --- MENU GRID --- */}
            <main className="px-6 space-y-10">
                
                {/* Switch Mode Banner */}
                {role !== UserRole.EXPLORER && role !== UserRole.ADMIN && (
                    <section className="space-y-4">
                        <button 
                            onClick={() => {
                                const newMode = appMode === 'hosting' ? 'exploring' : 'hosting';
                                setAppMode(newMode);
                                setRootView('home');
                            }}
                            className="w-full flex items-center gap-4 p-5 bg-transparent border border-zinc-200 dark:border-white/10 rounded-2xl active:scale-[0.98] transition-all group shadow-sm"
                        >
                            <div className="size-12 rounded-xl border border-zinc-200 dark:border-white/10 flex items-center justify-center text-zinc-900 dark:text-white bg-transparent">
                                <span className="material-symbols-outlined">swap_horiz</span>
                            </div>
                            <div className="flex-1 text-left">
                                <p className="font-bold text-sm text-zinc-900 dark:text-white mb-0.5">
                                    {appMode === 'hosting' ? t('profile_switch_to_exploring') : t('profile_switch_to_hosting')}
                                </p>
                                <p className="text-[10px] text-zinc-500 dark:text-zinc-400 font-bold uppercase tracking-wider">
                                    {appMode === 'hosting' 
                                        ? t('profile_exploring_desc')
                                        : t('profile_hosting_desc')
                                    }
                                </p>
                            </div>
                            <span className="material-symbols-outlined text-zinc-900 dark:text-white opacity-40 group-hover:opacity-100 transition-opacity">chevron_right</span>
                        </button>
                    </section>
                )}

                {/* Host Mode on Gezi banner / Change Role banner */}
                {role !== UserRole.ADMIN && (
                    <section className="space-y-4">
                        <motion.div 
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="w-full p-6 bg-transparent border border-zinc-200 dark:border-white/10 rounded-2xl flex flex-col justify-between text-left relative overflow-hidden"
                        >
                            <div className="flex-1">
                                <h3 className="font-extrabold text-zinc-900 dark:text-white text-base tracking-tight mb-1">
                                    {role === UserRole.EXPLORER 
                                        ? t('profile_host_on') 
                                        : (language === 'ka' ? 'როლის შეცვლა' : language === 'ru' ? 'Сменить роль' : 'Change Host Role')
                                    }
                                </h3>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-5 leading-relaxed font-normal">
                                    {role === UserRole.EXPLORER 
                                        ? t('profile_host_share_expertise') 
                                        : (language === 'ka' ? 'შეცვალეთ თქვენი მასპინძლის როლი სხვა სარეგისტრაციო ნაბიჯებით.' : language === 'ru' ? 'Измените свою роль хозяина с помощью других шагов регистрации.' : 'Change your host role with other registration steps.')
                                    }
                                </p>
                            </div>
                            <button
                                onClick={() => setShowHostSelection(true)}
                                className="w-full py-3.5 bg-transparent border border-zinc-200 dark:border-white/15 text-zinc-900 dark:text-white hover:bg-zinc-100 dark:hover:bg-white/5 rounded-xl font-black text-xs uppercase tracking-wider transition-all duration-300 active:scale-[0.98]"
                            >
                                {role === UserRole.EXPLORER 
                                    ? t('profile_get_started') 
                                    : (language === 'ka' ? 'როლის შეცვლა' : language === 'ru' ? 'Сменить роль' : 'Change Role')
                                }
                            </button>
                        </motion.div>
                    </section>
                )}

                {/* ADMIN DASHBOARD SECTION (VISIBLE ONLY TO ADMINS) */}
                {(role === UserRole.ADMIN || isAdmin) && (
                    <section className="space-y-4">
                        <h3 className="text-xl font-black text-zinc-900 dark:text-white mb-6">{t('profile_admin_panel')}</h3>
                        <button 
                            onClick={() => handleNavWithScroll(onEnterAdminMode)}
                            className="w-full flex items-center gap-4 p-4 bg-gradient-to-r from-zinc-100 to-zinc-200 dark:from-zinc-800 dark:to-zinc-900 border border-red-500/20 rounded-[1.5rem] active:scale-[0.98] transition-all group shadow-lg hover:border-red-500/40 relative overflow-hidden"
                        >
                            <div className="absolute inset-0 bg-red-500/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                            <div className="size-12 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-white/5 flex items-center justify-center text-red-500 shadow-inner">
                                <span className="material-symbols-outlined">dashboard</span>
                            </div>
                            <div className="flex-1 text-left relative z-10">
                                <p className="font-bold text-sm text-zinc-900 dark:text-white mb-0.5">{t('profile_admin_dashboard')}</p>
                                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">{t('profile_admin_desc')}</p>
                            </div>
                            <span className="material-symbols-outlined text-zinc-400 dark:text-zinc-500 group-hover:translate-x-1 transition-transform relative z-10">arrow_forward</span>
                        </button>
                    </section>
                )}

                <section className="space-y-4">
                    <h3 className="text-xl font-black text-zinc-900 dark:text-white mb-6">{t('profile_account_settings')}</h3>
                    
                    <div className="space-y-1">
                        <button 
                            onClick={() => handleNavWithScroll(onPersonalInfoClick)}
                            className="w-full flex items-center justify-between py-4 border-b border-zinc-200 dark:border-white/5 active:opacity-70 transition-opacity group"
                        >
                            <div className="flex items-center gap-4">
                                <User className="size-5 text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" weight="bold" />
                                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{t('profile_personal_info')}</span>
                            </div>
                            <span className="material-symbols-outlined text-zinc-500 dark:text-zinc-600 text-lg">chevron_right</span>
                        </button>

                        <button 
                            onClick={() => handleNavWithScroll(onPaymentsClick)}
                            className="w-full flex items-center justify-between py-4 border-b border-zinc-200 dark:border-white/5 active:opacity-70 transition-opacity group"
                        >
                            <div className="flex items-center gap-4">
                                <CreditCard className="size-5 text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" weight="bold" />
                                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{t('profile_payments')}</span>
                            </div>
                            <span className="material-symbols-outlined text-zinc-500 dark:text-zinc-600 text-lg">chevron_right</span>
                        </button>

                        <button 
                            onClick={() => handleNavWithScroll(onSecurityClick)}
                            className="w-full flex items-center justify-between py-4 border-b border-zinc-200 dark:border-white/5 active:opacity-70 transition-opacity group"
                        >
                            <div className="flex items-center gap-4">
                                <span className="material-symbols-outlined text-zinc-500 dark:text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">verified_user</span>
                                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{t('profile_security')}</span>
                            </div>
                            <span className="material-symbols-outlined text-zinc-500 dark:text-zinc-600 text-lg">chevron_right</span>
                        </button>
                    </div>
                </section>

                <section className="space-y-4">
                    <h3 className="text-xl font-black text-zinc-900 dark:text-white mb-6">{t('profile_preferences')}</h3>

                    <div className="space-y-1">
                        <button 
                            onClick={(e) => toggleTheme?.(e)}
                            className="w-full flex items-center justify-between py-4 border-b border-zinc-200 dark:border-white/5 active:opacity-70 transition-opacity group"
                        >
                            <div className="flex items-center gap-4">
                                <span className="material-symbols-outlined text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">
                                    {isDarkMode ? 'dark_mode' : 'light_mode'}
                                </span>
                                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">
                                    {isDarkMode ? t('profile_dark_mode') : t('profile_light_mode')}
                                </span>
                            </div>
                            <div className={`w-[50px] h-[30px] rounded-full relative ${isDarkMode ? 'bg-white' : 'bg-zinc-300'}`}>
                                <div 
                                    className={`absolute top-[4px] w-[22px] h-[22px] rounded-full shadow-sm ${isDarkMode ? 'left-[24px] bg-zinc-950' : 'left-[4px] bg-white'}`} 
                                />
                            </div>
                        </button>

                        <button 
                            onClick={() => setShowLanguageModal(true)}
                            className="w-full flex items-center justify-between py-4 border-b border-zinc-200 dark:border-white/5 active:opacity-70 transition-opacity group"
                        >
                            <div className="flex items-center gap-4">
                                <Translate className="size-5 text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" weight="bold" />
                                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{t('profile_language')}</span>
                            </div>
                            <span className="text-xs font-bold text-zinc-500 uppercase">{language}</span>
                        </button>

                        <button 
                            onClick={() => setShowCurrencyModal(true)}
                            className="w-full flex items-center justify-between py-4 border-b border-zinc-200 dark:border-white/5 active:opacity-70 transition-opacity group"
                        >
                            <div className="flex items-center gap-4">
                                <Money className="size-5 text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" weight="bold" />
                                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{t('profile_currency')}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-zinc-500 uppercase">{currency}</span>
                                <span className="material-symbols-outlined text-zinc-500 dark:text-zinc-600 text-lg">chevron_right</span>
                            </div>
                        </button>
                    </div>
                </section>

                <section className="space-y-4">
                    <h3 className="text-xl font-black text-zinc-900 dark:text-white mb-6">{t('profile_support_feedback')}</h3>
                    <div className="space-y-1">
                        <button 
                            onClick={() => setShowBugModal(true)}
                            className="w-full flex items-center justify-between py-4 border-b border-zinc-200 dark:border-white/5 active:opacity-70 transition-opacity group"
                        >
                            <div className="flex items-center gap-4">
                                <Bug className="size-5 text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" weight="bold" />
                                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">{t('profile_report_bug')}</span>
                            </div>
                            <span className="material-symbols-outlined text-zinc-500 dark:text-zinc-600 text-lg">chevron_right</span>
                        </button>
                    </div>
                </section>

                <section className="space-y-4">
                    <h3 className="text-xl font-black text-zinc-900 dark:text-white mb-6 uppercase tracking-tight">
                        {language === 'ka' ? 'იურიდიული ინფორმაცია' : language === 'ru' ? 'Юридическая информация' : 'Legal'}
                    </h3>
                    <div className="space-y-1">
                        <button 
                            onClick={() => setActiveLegalDoc('terms')}
                            className="w-full flex items-center justify-between py-4 border-b border-zinc-200 dark:border-white/5 active:opacity-70 transition-opacity group"
                        >
                            <div className="flex items-center gap-4">
                                <FileText className="size-5 text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" weight="bold" />
                                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">
                                    {language === 'ka' ? 'მომსახურების პირობები (Terms)' : language === 'ru' ? 'Условия использования (Terms)' : 'Terms & Conditions'}
                                </span>
                            </div>
                            <span className="material-symbols-outlined text-zinc-500 dark:text-zinc-600 text-lg">chevron_right</span>
                        </button>
                        <button 
                            onClick={() => setActiveLegalDoc('privacy')}
                            className="w-full flex items-center justify-between py-4 border-b border-zinc-200 dark:border-white/5 active:opacity-70 transition-opacity group"
                        >
                            <div className="flex items-center gap-4">
                                <span className="material-symbols-outlined text-zinc-500 dark:text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">privacy_tip</span>
                                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">
                                    {language === 'ka' ? 'კონფიდენციალურობის პოლიტიკა (Privacy Policy)' : language === 'ru' ? 'Политика конфиденциальности' : 'Privacy Policy'}
                                </span>
                            </div>
                            <span className="material-symbols-outlined text-zinc-500 dark:text-zinc-600 text-lg">chevron_right</span>
                        </button>
                        <button 
                            onClick={() => setActiveLegalDoc('refund')}
                            className="w-full flex items-center justify-between py-4 border-b border-zinc-200 dark:border-white/5 active:opacity-70 transition-opacity group"
                        >
                            <div className="flex items-center gap-4">
                                <span className="material-symbols-outlined text-zinc-500 dark:text-zinc-500 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">receipt_long</span>
                                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">
                                    {language === 'ka' ? 'თანხის დაბრუნების პოლიტიკა (Refund Policy)' : language === 'ru' ? 'Политика возврата средств' : 'Refund Policy'}
                                </span>
                            </div>
                            <span className="material-symbols-outlined text-zinc-500 dark:text-zinc-600 text-lg">chevron_right</span>
                        </button>
                    </div>
                </section>

                <button 
                    onClick={onSignOut}
                    className="w-full py-4 text-left text-sm font-bold text-red-500 hover:text-red-600 transition-colors underline underline-offset-4 decoration-red-500/30 mt-4"
                >
                    {t('profile_logout')}
                </button>
                
                <div className="text-center pb-8 pt-4">
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-600 font-mono">{t('profile_app_version')} 2.4.0</p>
                </div>
            </main>
        </div>

        {/* Host Selection Full-Screen View */}
        <AnimatePresence>
            {showHostSelection && (
                <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className={`fixed inset-0 z-[6000] flex flex-col no-scrollbar font-sans bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white ${showHostWelcome ? 'overflow-hidden' : 'overflow-y-auto'}`}
                >
                    <div className="flex-1 flex flex-col max-w-lg mx-auto w-full p-6 sm:p-8 pt-16 sm:pt-24 relative">
                        <header className="flex justify-between items-start mb-8">
                            <div className="flex-1 pr-6">
                                <h3 className="text-3xl font-bold text-zinc-900 dark:text-white tracking-tight leading-none">{t('profile_host_on')}</h3>
                                <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400 mt-2">{t('profile_choose_journey')}</p>
                            </div>
                            <button 
                                disabled={isUpgrading}
                                onClick={() => setShowHostSelection(false)} 
                                className="size-11 rounded-full bg-zinc-100 dark:bg-white/5 flex items-center justify-center text-zinc-900 dark:text-white transition-all active:scale-90 hover:bg-zinc-200 dark:hover:bg-white/10"
                            >
                                <span className="material-symbols-outlined text-xl">close</span>
                            </button>
                        </header>
                    
                        <div className="space-y-4 flex-1">
                            {[
                              {
                                role: UserRole.SOMMELIER,
                                label: t("profile_role_sommelier"),
                                description: t("profile_role_sommelier_desc"),
                                icon: "wine_bar",
                                color: "text-zinc-900 dark:text-white",
                                bg: "bg-zinc-100 dark:bg-white/5"
                              },
                              {
                                role: UserRole.GASTRO_GUIDE,
                                label: t("profile_role_gastro"),
                                description: t("profile_role_gastro_desc"),
                                icon: "restaurant",
                                color: "text-zinc-900 dark:text-white",
                                bg: "bg-zinc-100 dark:bg-white/5"
                              },
                              {
                                role: UserRole.LOCAL_EXPERT,
                                label: t("profile_role_local"),
                                description: t("profile_role_local_desc"),
                                icon: "signpost",
                                businessCategory: "Experience",
                                color: "text-zinc-900 dark:text-white",
                                bg: "bg-zinc-100 dark:bg-white/5"
                              },
                              {
                                role: UserRole.DRIVER,
                                label: t("profile_role_driver"),
                                description: t("profile_role_driver_desc"),
                                icon: "directions_car",
                                driverType: "individual" as const,
                                color: "text-zinc-900 dark:text-white",
                                bg: "bg-zinc-100 dark:bg-white/5"
                              },
                              {
                                role: UserRole.BUSINESS_PARTNER,
                                label: t("profile_role_partner"),
                                description: t("profile_role_partner_desc"),
                                icon: "storefront",
                                businessCategory: "Other",
                                color: "text-zinc-900 dark:text-white",
                                bg: "bg-zinc-100 dark:bg-white/5"
                              }
                            ].map((hostObj, idx) => (
                                <motion.button
                                    key={idx}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.1 + (idx * 0.05), duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
                                    disabled={isUpgrading}
                                    onClick={() => {
                                        setSelectedHostObj(hostObj);
                                        setWelcomeRole(hostObj.role);
                                        setShowHostWelcome(true);
                                    }}
                                    className="w-full flex items-start gap-5 p-6 rounded-[2rem] bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-white/5 text-zinc-900 dark:text-white hover:border-primary/40 dark:hover:border-primary/40 transition-all text-left active:scale-[0.98] group relative overflow-hidden"
                                >
                                    <div className="absolute inset-0 bg-primary/0 group-hover:bg-primary/[0.02] transition-colors" />
                                    
                                    <div className={`size-14 rounded-2xl ${hostObj.bg} flex items-center justify-center transition-all duration-500`}>
                                        <span className={`material-symbols-outlined text-2xl ${hostObj.color}`}>{hostObj.icon}</span>
                                    </div>
                                    <div className="flex-1 pt-1">
                                        <h4 className="text-lg font-black text-zinc-900 dark:text-white group-hover:text-zinc-600 dark:group-hover:text-zinc-300 transition-colors tracking-tight leading-tight">{hostObj.label}</h4>
                                        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed font-medium line-clamp-2">{hostObj.description}</p>
                                    </div>
                                    <div className="pt-2">
                                        <span className="material-symbols-outlined text-zinc-300 dark:text-white/20 group-hover:text-zinc-900 dark:group-hover:text-white group-hover:translate-x-1 transition-all">arrow_forward</span>
                                    </div>
                                </motion.button>
                            ))}
                        </div>

                        <footer className="py-10 text-center">
                            <p className="text-[10px] font-medium text-zinc-400 dark:text-zinc-600 uppercase tracking-widest">{t('profile_hospitality_platform')}</p>
                        </footer>
                    </div>

                    <AnimatePresence>
                        {showHostWelcome && (
                            <motion.div
                                initial={{ opacity: 0, y: 30, scale: 0.98 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 30, scale: 0.98 }}
                                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                                className="absolute inset-0 z-50 bg-black text-white flex flex-col overflow-hidden no-scrollbar font-sans"
                            >
                                <div className="relative flex-1 flex flex-col justify-between p-8 z-10 w-full h-full max-w-md mx-auto">
                                    {/* Background image covering full screen */}
                                    <div className="absolute inset-0 w-full h-full z-0 select-none pointer-events-none overflow-hidden bg-black">
                                        {/* Preload and absolute render with opacity transitions */}
                                        <img 
                                            src={gastroGuideBg || "/gastro-bg.jpg"} 
                                            alt="Gastro Guide Background" 
                                            className="absolute inset-0 w-full h-full transition-opacity duration-500 ease-in-out"
                                            style={{ 
                                                objectFit: 'cover', 
                                                width: '100%',
                                                height: '100%',
                                                opacity: welcomeRole === UserRole.GASTRO_GUIDE ? 1 : 0,
                                                transform: 'scale(1.2)',
                                                objectPosition: '38% center',
                                            }}
                                        />
                                        <img 
                                            src={localExpertBg || "/local-expert-bg.jpg"} 
                                            alt="Local Expert Background" 
                                            className="absolute inset-0 w-full h-full transition-opacity duration-500 ease-in-out"
                                            style={{ 
                                                objectFit: 'cover', 
                                                width: '100%',
                                                height: '100%',
                                                opacity: welcomeRole === UserRole.LOCAL_EXPERT ? 1 : 0,
                                                transform: 'scale(1.2)',
                                                objectPosition: '38% center',
                                            }}
                                        />
                                        <img 
                                            src="https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=1200&q=80" 
                                            alt="Driver Background" 
                                            className="absolute inset-0 w-full h-full transition-opacity duration-500 ease-in-out"
                                            style={{ 
                                                objectFit: 'cover', 
                                                width: '100%',
                                                height: '100%',
                                                opacity: welcomeRole === UserRole.DRIVER ? 1 : 0,
                                                transform: 'scale(1.2)',
                                                objectPosition: '38% center',
                                            }}
                                        />
                                        <img 
                                            src="https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=1200&q=80" 
                                            alt="Business Partner Background" 
                                            className="absolute inset-0 w-full h-full transition-opacity duration-500 ease-in-out"
                                            style={{ 
                                                objectFit: 'cover', 
                                                width: '100%',
                                                height: '100%',
                                                opacity: welcomeRole === UserRole.BUSINESS_PARTNER ? 1 : 0,
                                                transform: 'scale(1.2)',
                                                objectPosition: '38% center',
                                            }}
                                        />
                                        <img 
                                            src={sommelierReserveBg || onboardingBg || "/onboarding-bg.jpg"} 
                                            alt="Sommelier Background" 
                                            className="absolute inset-0 w-full h-full transition-opacity duration-500 ease-in-out"
                                            style={{ 
                                                objectFit: 'cover', 
                                                width: '100%',
                                                height: '100%',
                                                opacity: (welcomeRole !== UserRole.GASTRO_GUIDE && welcomeRole !== UserRole.LOCAL_EXPERT && welcomeRole !== UserRole.DRIVER && welcomeRole !== UserRole.BUSINESS_PARTNER) ? 1 : 0,
                                                transform: 'scale(1.2)',
                                                objectPosition: '38% center',
                                            }}
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black/25 z-10"></div>
                                    </div>

                                    {/* Header close button & Back button */}
                                    <div className="pt-[44px] flex justify-between items-center relative h-8 z-20">
                                        <button 
                                            onClick={() => {
                                                setShowHostWelcome(false);
                                                setWelcomeRole(null);
                                            }} 
                                            className="size-10 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white transition-all active:scale-90 hover:bg-black/60"
                                        >
                                            <ChevronLeft className="w-5 h-5 text-white" />
                                        </button>
                                        <button 
                                            onClick={() => {
                                                setShowHostSelection(false);
                                                setShowHostWelcome(false);
                                                setWelcomeRole(null);
                                            }} 
                                            className="size-10 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white transition-all active:scale-90 hover:bg-black/60"
                                        >
                                            <span className="material-symbols-outlined text-xl">close</span>
                                        </button>
                                    </div>

                                    {/* Text and visual overlay */}
                                    <div className="pb-[44px] space-y-8 z-20">
                                        <div className="space-y-3">
                                            <h1 className="text-[44px] font-bold text-white leading-[1.1] tracking-tight">
                                                {welcomeRole === UserRole.GASTRO_GUIDE ? (
                                                    language === 'ka' ? <>გააზიარეთ<br />თქვენი სუფრა</> : language === 'ru' ? <>Разделите<br />свой стол</> : <>Share Your<br />Table.</>
                                                ) : welcomeRole === UserRole.LOCAL_EXPERT ? (
                                                    language === 'ka' ? <>გამოაჩინე<br />უხილავი</> : language === 'ru' ? <>Откройте<br />невидимое</> : <>Unveil the<br />Unseen.</>
                                                ) : welcomeRole === UserRole.DRIVER ? (
                                                    language === 'ka' ? <>იმოძრავეთ<br />თავდაჯერებულად</> : language === 'ru' ? <>Двигайтесь<br />уверенно</> : <>Drive with<br />Confidence.</>
                                                ) : welcomeRole === UserRole.BUSINESS_PARTNER ? (
                                                    language === 'ka' ? <>გაზარდეთ<br />თქვენი ბიზნესი</> : language === 'ru' ? <>Развивайте<br />свой бизнес</> : <>Grow Your<br />Business.</>
                                                ) : (
                                                    language === 'ka' ? <>შექმენით<br />არაჩვეულებრივი</> : language === 'ru' ? <>Создавайте<br />экстраординарное</> : <>Curate the<br />Extraordinary.</>
                                                )}
                                            </h1>
                                            <p className="text-white/80 text-sm sm:text-base font-medium max-w-[85%] leading-relaxed">
                                                {welcomeRole === UserRole.GASTRO_GUIDE ? (
                                                    language === 'ka' ? 'აქციეთ თქვენი კულინარიული გატაცება მოგზაურობად. უმასპინძლეთ მასტერკლასებსა და ვახშმებს მოგზაურებისთვის, რომლებსაც უყვართ ნამდვილი საკვები.' : language === 'ru' ? 'Превратите свою кулинарную страсть в путешествие. Проводите мастер-классы и ужины для путешественников, которые любят настоящую еду.' : 'Turn your culinary passion into a journey. Host masterclasses and dinners for travelers who love real food.'
                                                ) : welcomeRole === UserRole.LOCAL_EXPERT ? (
                                                    language === 'ka' ? 'ყოველ ქვას თავისი ამბავი აქვს. წარუძეხით ექსკლუზიურ საქალაქო სეირნობებსა და ქვეყნის მასშტაბით მოგზაურობებს მოგზაურთათვის, რომლებიც ეძებენ ნამდვილ, ავთენტურ საქართველოს.' : language === 'ru' ? 'У каждого камня есть своя история. Проводите эксклюзивные городские прогулки и путешествия по всей стране для путешественников, ищущих настоящую, аутентичную Грузию.' : 'Every stone has a story. Lead exclusive city walks and cross-country journeys for travelers seeking the real, authentic Georgia.'
                                                ) : welcomeRole === UserRole.DRIVER ? (
                                                    language === 'ka' ? 'გახდით ჩვენი პლატფორმის პრემიუმ მძღოლი. დაეხმარეთ მოგზაურებს კომფორტულად გადაადგილებაში საქართველოს ულამაზეს კუთხეებში.' : language === 'ru' ? 'Станьте премиум-водителем на нашей платформе. Помогайте путешественникам комфортно передвигаться по красивейшим уголкам Грузии.' : 'Become a premium driver on our platform. Help travelers navigate comfortably through the most beautiful corners of Georgia.'
                                                ) : welcomeRole === UserRole.BUSINESS_PARTNER ? (
                                                    language === 'ka' ? 'წარმოაჩინეთ თქვენი სასტუმრო, რესტორანი თუ კაფე ათასობით მოგზაურის წინაშე და მიიღეთ მეტი სტუმარი.' : language === 'ru' ? 'Представьте свой отель, ресторан или кафе тысячам путешественников и принимайте больше гостей.' : 'Showcase your boutique stay, restaurant, or cafe to thousands of travelers and welcome more guests.'
                                                ) : (
                                                    language === 'ka' ? 'ყველა კარგ ღვინოს თავისი ისტორია აქვს. გახსენით თქვენი მარანი და გაუზიარეთ იგი მოგზაურებს მთელი მსოფლიოდან.' : language === 'ru' ? 'У каждого великого вина есть своя история. Откройте свой погреб и поделитесь ею с путешественниками со всего мира.' : 'Every great wine has a story. Open your cellar and share yours with travelers from around the world.'
                                                )}
                                            </p>
                                        </div>

                                        {/* White "Get started" button */}
                                        <button 
                                            onClick={() => {
                                                if (!selectedHostObj) return;

                                                setShowHostSelection(false);
                                                setShowHostWelcome(false);

                                                if (welcomeRole === UserRole.SOMMELIER) {
                                                    onSommelierSelect?.();
                                                } else if (welcomeRole === UserRole.GASTRO_GUIDE) {
                                                    onGastroSelect?.();
                                                } else if (welcomeRole === UserRole.LOCAL_EXPERT) {
                                                    onLocalExpertSelect?.();
                                                } else if (welcomeRole === UserRole.DRIVER) {
                                                    onDriverSelect?.();
                                                } else if (welcomeRole === UserRole.BUSINESS_PARTNER) {
                                                    onPartnerSelect?.();
                                                }
                                                
                                                setSelectedHostObj(null);
                                                setWelcomeRole(null);
                                            }}
                                            className="w-full h-14 bg-white text-black hover:bg-white/95 active:scale-[0.98] transition-all rounded-full font-bold text-base tracking-wide shadow-xl flex items-center justify-center cursor-pointer select-none"
                                        >
                                            {language === 'ka' ? 'დაწყება' : language === 'ru' ? 'Начать' : 'Get started'}
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {isUpgrading && (
                        <div className="fixed inset-0 bg-white/90 dark:bg-zinc-950/90 flex flex-col items-center justify-center z-[7000] backdrop-blur-sm">
                            <div className="size-16 border-4 border-zinc-900/10 dark:border-white/10 border-t-zinc-900 dark:border-t-white rounded-full animate-spin mb-6"></div>
                            <p className="text-xs font-bold text-zinc-900 dark:text-white uppercase tracking-wider animate-pulse">{t('profile_upgrading_account')}</p>
                        </div>
                    )}
                </motion.div>
            )}
        </AnimatePresence>

        {/* Bug / Feedback Submission Modal */}
        <AnimatePresence>
            {showBugModal && (
                <motion.div 
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 30 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="fixed inset-0 z-[6000] bg-white dark:bg-[#09090b] flex flex-col overflow-hidden"
                >
                    <div className="flex items-center gap-4 pt-12 pb-4 px-6 sticky top-0 bg-white dark:bg-[#09090b] z-10 border-b border-gray-100 dark:border-white/5">
                        <button 
                            onClick={() => {
                                setShowBugModal(false);
                                setBugSubmittingError(null);
                                setBugDescription('');
                            }} 
                            className="text-gray-900 dark:text-white hover:opacity-75 transition-opacity flex items-center justify-center p-1"
                        >
                            <span className="material-symbols-outlined text-2xl">arrow_back</span>
                        </button>
                        <h2 className="font-bold text-[18px] text-gray-900 dark:text-white tracking-tight">{t('profile_report_bug')}</h2>
                    </div>

                    <div className="flex-1 overflow-y-auto px-6 py-8">
                        <div className="w-full max-w-lg mx-auto">
                            {bugSubmittingSuccess ? (
                                <div className="flex flex-col items-center justify-center py-12 text-center space-y-6">
                                    <div className="size-20 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 flex items-center justify-center shadow-xl">
                                        <CheckCircle size={40} weight="fill" />
                                    </div>
                                    <div className="space-y-2">
                                        <h4 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">{t('profile_success')}</h4>
                                        <p className="text-gray-500 dark:text-zinc-400 text-sm font-medium">
                                            {t('profile_feedback_received')}
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <form onSubmit={handleBugSubmit} className="flex flex-col space-y-8">
                                    {bugSubmittingError && (
                                        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 dark:text-rose-400 text-xs font-bold text-center">
                                            {bugSubmittingError}
                                        </div>
                                    )}

                                    <div className="grid grid-cols-2 gap-3">
                                        {([
                                            { id: 'bug', label: 'BUG', icon: 'pest_control' },
                                            { id: 'feature', label: 'IDEA', icon: 'emoji_objects' },
                                            { id: 'feedback', label: 'FEEDBACK', icon: 'rate_review' },
                                            { id: 'other', label: 'OTHER', icon: 'more_horiz' }
                                        ] as const).map(cat => (
                                            <button
                                                key={cat.id}
                                                type="button"
                                                onClick={() => setBugType(cat.id)}
                                                className={`flex flex-col items-center justify-center gap-2 py-4 rounded-2xl border transition-all duration-300 active:scale-95 ${
                                                    bugType === cat.id
                                                        ? 'bg-zinc-900 dark:bg-white border-zinc-900 dark:border-white text-white dark:text-zinc-900 shadow-lg'
                                                        : 'bg-gray-100 dark:bg-white/5 border-transparent text-gray-500 dark:text-zinc-500 hover:bg-gray-200 dark:hover:bg-white/10'
                                                }`}
                                            >
                                                <span className={`material-symbols-outlined text-xl ${bugType === cat.id ? 'text-white dark:text-zinc-900' : 'text-gray-500 dark:text-zinc-500'}`}>
                                                    {cat.icon}
                                                </span>
                                                <span className="text-[10px] font-black uppercase tracking-[0.2em]">
                                                    {cat.label}
                                                </span>
                                            </button>
                                        ))}
                                    </div>

                                    <div className="space-y-4">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-zinc-500 ml-1">{t('profile_description')}</label>
                                        <textarea
                                            value={bugDescription}
                                            onChange={(e) => setBugDescription(e.target.value)}
                                            placeholder={t('profile_describe_issue')}
                                            className="w-full bg-gray-50 dark:bg-white/5 text-gray-900 dark:text-white text-base font-medium placeholder:text-gray-400 dark:placeholder:text-zinc-600 outline-none resize-none min-h-[160px] border border-gray-200 dark:border-white/5 rounded-2xl p-6 focus:border-zinc-900 dark:focus:border-white transition-colors"
                                        />
                                    </div>

                                    <div className="space-y-4">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-zinc-500 ml-1">
                                            {t('profile_attach_proof')}
                                        </label>
                                        
                                        <div className="flex flex-wrap gap-4">
                                            {isCompressingScreenshot ? (
                                                <div className="size-20 rounded-2xl border-2 border-dashed border-gray-200 dark:border-zinc-800 flex items-center justify-center bg-gray-50 dark:bg-zinc-900/30">
                                                    <div className="size-5 border-2 border-zinc-900/10 dark:border-white/10 border-t-zinc-900 dark:border-t-white rounded-full animate-spin" />
                                                </div>
                                            ) : bugScreenshot ? (
                                                <div className="relative group">
                                                    <div className="size-20 rounded-2xl overflow-hidden border border-gray-200 dark:border-white/10 bg-gray-100 dark:bg-zinc-900">
                                                        <img src={bugScreenshot} className="w-full h-full object-cover" alt="Attachment" referrerPolicy="no-referrer" />
                                                    </div>
                                                    <button 
                                                        type="button"
                                                        onClick={() => { setBugScreenshot(null); setBugScreenshotSize(null); }}
                                                        className="absolute -top-2 -right-2 size-6 rounded-full bg-rose-500 text-white flex items-center justify-center scale-100 transition-transform shadow-lg"
                                                    >
                                                        <span className="material-symbols-outlined text-xs">close</span>
                                                    </button>
                                                </div>
                                            ) : (
                                                <div>
                                                    <input 
                                                        type="file" 
                                                        id="bug-screenshot-upload" 
                                                        accept="image/*" 
                                                        onChange={handleScreenshotChange} 
                                                        className="hidden" 
                                                    />
                                                    <label 
                                                        htmlFor="bug-screenshot-upload"
                                                        className="size-20 rounded-2xl border-2 border-dashed border-gray-200 dark:border-zinc-800 flex items-center justify-center text-gray-400 dark:text-zinc-700 hover:text-zinc-600 dark:hover:text-zinc-500 hover:border-zinc-400 dark:hover:border-zinc-700 hover:bg-gray-100 dark:hover:bg-white/5 active:scale-95 transition-all cursor-pointer"
                                                    >
                                                        <span className="material-symbols-outlined text-2xl">add_photo_alternate</span>
                                                    </label>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="pt-4">
                                        <button
                                            type="submit"
                                            disabled={isSubmittingBug || isCompressingScreenshot}
                                            className="w-full py-4 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-black font-black text-xs uppercase tracking-[0.15em] shadow-lg active:scale-[0.98] transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                                        >
                                            {isSubmittingBug ? (
                                                <div className="size-5 border-2 border-white/30 dark:border-black/30 border-t-white dark:border-t-black rounded-full animate-spin" />
                                            ) : (
                                                <span>{t('profile_send_report')}</span>
                                            )}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>

        <LegalDocumentModal
            isOpen={activeLegalDoc !== null}
            onClose={() => setActiveLegalDoc(null)}
            documentType={activeLegalDoc || 'terms'}
            allowDocumentSwitch={true}
        />
    </>
  );
};

export default ProfileView;
