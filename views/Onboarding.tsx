import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { MapPin } from 'lucide-react';
import { Checkbox } from '../components/liquid-glass';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { UserRole } from '../types';
import { supabase } from '../supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { LegalDocumentModal, LegalDocumentType } from '../components/LegalDocumentsModal';
import onboardingBg from '../src/assets/images/pexels-julia-volk-5272985-EDIT.jpg';
import secondaryBg from '../src/assets/images/pexels-roman-odintsov-8747732_optimized_400.jpg';
import tbilisiBg from '../src/assets/images/tbilisi_old_town.jpg';
import dadianiBg from '../src/assets/images/pexels-roman-odintsov-8747704_optimized_400.jpg';
import wineCellarBg from '../src/assets/images/wine_cellar.jpg';
import wineReserveBg from '../src/assets/images/pau_noia0-wine-850337_1920.jpg';

const BACKGROUND_IMAGES = [
    onboardingBg,
    secondaryBg,
    tbilisiBg,
    dadianiBg,
    wineReserveBg,
    wineCellarBg
].filter(Boolean);

interface OnboardingProps {
    role: UserRole | null;
    session?: any;
    onSelectRole: (role: UserRole) => void;
    onRegister: () => void;
}

type OnboardingStep = 'auth';

const Onboarding: React.FC<OnboardingProps> = ({ session, onRegister }) => {
    const { t, language, setLanguage } = useLanguage();
    const [step] = useState<OnboardingStep>('auth');
    const [showWelcome, setShowWelcome] = useState(!session);
    const [isBgLoaded, setIsBgLoaded] = useState(false);
    const [bgIndex, setBgIndex] = useState(0);
    const [loadedImages, setLoadedImages] = useState<Record<number, boolean>>({});
    const [isLogin, setIsLogin] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
    const [userId, setUserId] = useState<string | null>(session?.user?.id || null);
    const [acceptedLegal, setAcceptedLegal] = useState(false);
    const [legalModalDoc, setLegalModalDoc] = useState<LegalDocumentType | null>(null);

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
    });

    const LANG_OPTIONS = [
        { code: 'en', label: 'ENG', flag: '🇺🇸' },
        { code: 'ka', label: 'GEO', flag: '🇬🇪' },
        { code: 'ru', label: 'RUS', flag: '🇷🇺' }
    ];

    const currentLang = LANG_OPTIONS.find(l => l.code === language) || LANG_OPTIONS[0];

    useEffect(() => {
        if (BACKGROUND_IMAGES.length <= 1) return;
        const interval = setInterval(() => {
            setBgIndex((prev) => (prev + 1) % BACKGROUND_IMAGES.length);
        }, 3000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (session) {
            setUserId(session.user.id);
            checkProfileStatus(session.user.id);
        }
    }, [session]);

    const checkProfileStatus = async (uid: string) => {
        setIsLoading(true);
        try {
            const { data: profile } = await supabase.from('profiles').select('role, full_name').eq('id', uid).maybeSingle();
            
            // Airbnb-style auto-handling: if no profile exists or role is empty, update/set to Explorer
            if (profile && profile.role) {
                localStorage.removeItem('is_onboarding_new_user_' + uid);
                localStorage.removeItem('temp_signing_up');
                localStorage.removeItem('temp_signup_name');
                onRegister();
            } else {
                // Auto-configure new profile as Explorer
                const nameToUse = profile?.full_name && profile.full_name !== 'Unknown User' 
                    ? profile.full_name 
                    : (localStorage.getItem('temp_signup_name') || session?.user?.user_metadata?.full_name || 'User');

                await supabase.from('profiles').upsert(
                    { 
                        id: uid, 
                        full_name: nameToUse, 
                        email: session?.user?.email || formData.email || undefined, 
                        role: UserRole.EXPLORER,
                        updated_at: new Date().toISOString()
                    },
                    { onConflict: 'id' }
                );

                localStorage.removeItem('is_onboarding_new_user_' + uid);
                localStorage.removeItem('temp_signing_up');
                localStorage.removeItem('temp_signup_name');
                onRegister();
            }
        } catch (err) {
            console.error("Error in checkProfileStatus:", err);
        } finally {
            setIsLoading(false);
            setIsSubmitting(false);
        }
    };

    const handleAuth = async () => {
        if (isSubmitting) return;
        if (!isLogin && !acceptedLegal) return;
        setIsSubmitting(true);
        setIsLoading(true);
        setErrorMsg(null);

        try {
            if (isLogin) {
                const { data, error } = await supabase.auth.signInWithPassword({
                    email: formData.email,
                    password: formData.password,
                });
                if (error) throw error;
                if (data.session) {
                    await checkProfileStatus(data.session.user.id);
                } else {
                    setIsSubmitting(false);
                    setIsLoading(false);
                }
            } else {
                if (!formData.name) throw new Error("Name is required.");
                if (formData.password.length < 6) throw new Error("Password too short.");

                localStorage.setItem('temp_signing_up', 'true');
                localStorage.setItem('temp_signup_name', formData.name);

                const { data, error } = await supabase.auth.signUp({
                    email: formData.email,
                    password: formData.password,
                    options: { data: { full_name: formData.name } }
                });

                if (error) {
                    localStorage.removeItem('temp_signing_up');
                    localStorage.removeItem('temp_signup_name');
                    throw error;
                }
                
                if (data.user) {
                    // Sign-up success: auto-assign tourist role to new profile
                    await supabase.from('profiles').upsert(
                        { 
                            id: data.user.id, 
                            full_name: formData.name, 
                            email: formData.email, 
                            role: UserRole.EXPLORER,
                            updated_at: new Date().toISOString()
                        },
                        { onConflict: 'id' }
                    );

                    localStorage.removeItem('is_onboarding_new_user_' + data.user.id);
                    localStorage.removeItem('temp_signing_up');
                    localStorage.removeItem('temp_signup_name');
                    setUserId(data.user.id);
                    setIsLoading(false);
                    setIsSubmitting(false);
                    toast.success("Registration successful!");
                    onRegister();
                } else {
                    localStorage.removeItem('temp_signing_up');
                    localStorage.removeItem('temp_signup_name');
                    setIsSubmitting(false);
                    setIsLoading(false);
                }
            }
        } catch (err: any) {
            setErrorMsg(err.message || 'Authentication failed.');
            toast.error(err.message || 'Authentication failed.');
            setIsLoading(false);
            setIsSubmitting(false);
        }
    };

    const handleGoogleSignIn = async () => {
        setIsLoading(true);
        setErrorMsg(null);

        const isNative = Capacitor.isNativePlatform();
        // For Capacitor APK, use the custom URL scheme registered in Supabase
        const redirectUrl = isNative 
            ? 'com.travelgezi.app://auth-callback' 
            : window.location.origin;

        const { data, error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: redirectUrl,
                skipBrowserRedirect: isNative
            }
        });

        if (error) {
            setErrorMsg(error.message);
            setIsLoading(false);
            return;
        }

        // In native APK, open in native In-App Browser so appUrlOpen will cleanly catch the deep link
        if (isNative && data?.url) {
            try {
                await Browser.open({ url: data.url, windowName: '_self' });
                // Reset loader after a short delay in case user cancels browser
                setTimeout(() => setIsLoading(false), 3000);
            } catch (openErr: any) {
                console.error('Failed to open native browser:', openErr);
                window.location.href = data.url;
                setIsLoading(false);
            }
        } else {
            setIsLoading(false);
        }
    };

    const renderAuthStep = () => (
        <motion.div 
            key="auth"
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 w-full h-full z-[60] flex flex-col items-center justify-center bg-black/40 backdrop-blur-3xl overflow-y-auto px-6 py-12"
        >
            {/* Top Navigation Bar in Auth screen */}
            <div className="fixed top-12 left-0 right-0 px-6 flex items-center justify-between z-[70] pointer-events-none">
                {/* Back button to welcome screen */}
                <button 
                    onClick={() => setShowWelcome(true)}
                    className="size-10 flex items-center justify-center rounded-full bg-white/10 border border-white/10 hover:bg-white/20 text-white transition-all active:scale-95 pointer-events-auto"
                >
                    <span className="material-symbols-outlined text-xl">arrow_back</span>
                </button>

                {/* Language Selector in Auth screen */}
                <div className="relative pointer-events-auto">
                    <button 
                        onClick={() => setIsLangMenuOpen(!isLangMenuOpen)} 
                        className="flex items-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-full border border-white/15 text-xs font-bold text-white transition-all active:scale-95"
                    >
                        <span className="text-sm">{currentLang.flag}</span>
                        <span className="uppercase text-[10px] tracking-wider">{currentLang.label}</span>
                    </button>
                    {isLangMenuOpen && (
                        <div className="absolute right-0 mt-2 w-28 bg-zinc-950/90 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden shadow-2xl z-50">
                            <div className="p-1 space-y-0.5">
                                {LANG_OPTIONS.map(lang => (
                                    <button 
                                        key={lang.code} 
                                        onClick={() => { setLanguage(lang.code as any); setIsLangMenuOpen(false); }} 
                                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left hover:bg-white/10 ${language === lang.code ? 'text-primary font-bold' : 'text-zinc-300'}`}
                                    >
                                        <span className="text-base">{lang.flag}</span>
                                        <span className="text-[9px] font-black uppercase tracking-widest">{lang.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <div className="w-full max-w-sm space-y-6 relative">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={isLogin ? 'login' : 'signup'}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                        className="space-y-6"
                    >
                        <header className="mb-4 text-center">
                            <h1 className="text-3xl font-black text-white mb-2 leading-tight">
                                {isLogin ? t('onboard_welcome') : t('onboard_join')}
                            </h1>
                            <p className="text-zinc-400 text-xs font-medium">
                                {isLogin ? t('onboard_login_desc') : t('onboard_signup_desc')}
                            </p>
                        </header>

                        {errorMsg && (
                            <div className="bg-red-500/10 border border-red-500/20 p-4 rounded-2xl text-red-500 text-xs font-bold">
                                {errorMsg}
                            </div>
                        )}

                        <div className="space-y-4">
                            {!isLogin && (
                                <input 
                                    value={formData.name} 
                                    onChange={e => setFormData({ ...formData, name: e.target.value })} 
                                    className="w-full h-12 px-4 bg-white/5 border border-white/10 rounded-2xl text-white placeholder-zinc-500 outline-none focus:outline-none focus:ring-0 focus:border-white/30 transition-colors text-sm" 
                                    placeholder={t('onboard_name_placeholder')} 
                                />
                            )}
                            <input 
                                value={formData.email} 
                                onChange={e => setFormData({ ...formData, email: e.target.value })} 
                                className="w-full h-12 px-4 bg-white/5 border border-white/10 rounded-2xl text-white placeholder-zinc-500 outline-none focus:outline-none focus:ring-0 focus:border-white/30 transition-colors text-sm" 
                                placeholder={t('onboard_email_placeholder')} 
                                type="email" 
                            />
                            {formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email) && (
                                <p className="text-red-500 text-[10px] font-bold uppercase tracking-widest ml-1">
                                    Invalid email format
                                </p>
                            )}
                            <input 
                                type="password" 
                                value={formData.password} 
                                onChange={e => setFormData({ ...formData, password: e.target.value })} 
                                className="w-full h-12 px-4 bg-white/5 border border-white/10 rounded-2xl text-white placeholder-zinc-500 outline-none focus:outline-none focus:ring-0 focus:border-white/30 transition-colors text-sm" 
                                placeholder={t('onboard_pass_placeholder')} 
                            />
                        </div>

                        {!isLogin && (
                            <div className="flex items-start gap-3 pt-1">
                                <Checkbox
                                    checked={acceptedLegal}
                                    onChange={setAcceptedLegal}
                                    label=""
                                    theme="dark"
                                    size="md"
                                    shape="rounded"
                                    className="mt-1"
                                    aria-label={
                                        language === 'ka'
                                            ? 'ვეთანხმები სამომხმარებლო შეთანხმებას და კონფიდენციალურობის პოლიტიკას'
                                            : language === 'ru'
                                            ? 'Я согласен с Условиями использования и Политикой конфиденциальности'
                                            : 'I agree to the Terms & Conditions and Privacy Policy'
                                    }
                                />
                                <p className="text-[12px] text-zinc-300 leading-relaxed pt-0.5">
                                    {language === 'ka' ? (
                                        <>
                                            <span
                                                onClick={() => setAcceptedLegal((prev) => !prev)}
                                                className="cursor-pointer select-none"
                                            >
                                                ვეთანხმები{' '}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setLegalModalDoc('terms')}
                                                className="font-semibold text-white underline underline-offset-2 decoration-white/50 hover:decoration-white transition-colors"
                                            >
                                                სამომხმარებლო შეთანხმებას
                                            </button>
                                            <span
                                                onClick={() => setAcceptedLegal((prev) => !prev)}
                                                className="cursor-pointer select-none"
                                            >
                                                {' '}და{' '}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setLegalModalDoc('privacy')}
                                                className="font-semibold text-white underline underline-offset-2 decoration-white/50 hover:decoration-white transition-colors"
                                            >
                                                კონფიდენციალურობის პოლიტიკას
                                            </button>
                                        </>
                                    ) : language === 'ru' ? (
                                        <>
                                            <span
                                                onClick={() => setAcceptedLegal((prev) => !prev)}
                                                className="cursor-pointer select-none"
                                            >
                                                Я согласен с{' '}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setLegalModalDoc('terms')}
                                                className="font-semibold text-white underline underline-offset-2 decoration-white/50 hover:decoration-white transition-colors"
                                            >
                                                Условиями использования
                                            </button>
                                            <span
                                                onClick={() => setAcceptedLegal((prev) => !prev)}
                                                className="cursor-pointer select-none"
                                            >
                                                {' '}и{' '}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setLegalModalDoc('privacy')}
                                                className="font-semibold text-white underline underline-offset-2 decoration-white/50 hover:decoration-white transition-colors"
                                            >
                                                Политикой конфиденциальности
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <span
                                                onClick={() => setAcceptedLegal((prev) => !prev)}
                                                className="cursor-pointer select-none"
                                            >
                                                I agree to the{' '}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setLegalModalDoc('terms')}
                                                className="font-semibold text-white underline underline-offset-2 decoration-white/50 hover:decoration-white transition-colors"
                                            >
                                                Terms &amp; Conditions
                                            </button>
                                            <span
                                                onClick={() => setAcceptedLegal((prev) => !prev)}
                                                className="cursor-pointer select-none"
                                            >
                                                {' '}and{' '}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setLegalModalDoc('privacy')}
                                                className="font-semibold text-white underline underline-offset-2 decoration-white/50 hover:decoration-white transition-colors"
                                            >
                                                Privacy Policy
                                            </button>
                                        </>
                                    )}
                                </p>
                            </div>
                        )}

                        <button 
                            onClick={handleAuth} 
                            disabled={isSubmitting || !formData.email || (!isLogin && !acceptedLegal)} 
                            className={`w-full h-12 bg-white text-black rounded-2xl font-black uppercase tracking-[0.1em] text-xs shadow-2xl ${
                                isSubmitting || !formData.email || (!isLogin && !acceptedLegal)
                                    ? 'cursor-not-allowed opacity-45'
                                    : 'active:scale-95 hover:bg-white/90'
                            } transition-all flex items-center justify-center`}
                        >
                            {isSubmitting ? (
                                <div className="size-5 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
                            ) : (
                                isLogin ? t('onboard_btn_login') : t('onboard_btn_continue')
                            )}
                        </button>
                    </motion.div>
                </AnimatePresence>

                <AnimatePresence mode="wait">
                    <motion.div
                        key={isLogin ? 'footer-login' : 'footer-signup'}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1], delay: 0.05 }}
                        className="space-y-4"
                    >
                        <div className="flex items-center gap-4 text-zinc-500 text-[9px] font-bold uppercase tracking-widest">
                            <div className="h-px flex-1 bg-white/10"></div>
                            <span>Or</span>
                            <div className="h-px flex-1 bg-white/10"></div>
                        </div>

                        <button 
                            onClick={handleGoogleSignIn} 
                            className="w-full h-12 bg-white/5 text-white rounded-2xl font-bold text-xs tracking-wide active:scale-95 hover:bg-white/10 transition-all flex items-center justify-center gap-2 border border-white/10"
                        >
                            <svg className="size-4" viewBox="0 0 24 24">
                              <path fill="currentColor" d="M21.35 11.1h-9.35v2.8h5.36c-.47 2.4-2.6 4-5.36 4-3.32 0-6-2.68-6-6s2.68-6 6-6c1.64 0 3.12.63 4.25 1.66l2.1-2.1C16.48 4.29 14.36 3 12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9c4.97 0 9.03-4.03 9.03-9 0-.82-.09-1.63-.28-2.4z"/>
                            </svg>
                            Continue with Google
                        </button>

                        <button 
                            onClick={() => setIsLogin(!isLogin)} 
                            className="w-full text-center text-zinc-400 text-[10px] font-black uppercase tracking-[0.15em] hover:text-white transition-colors py-2"
                        >
                            {isLogin ? t('onboard_switch_signup') : t('onboard_switch_login')}
                        </button>
                    </motion.div>
                </AnimatePresence>
            </div>
        </motion.div>
    );

    const visibleIndex = loadedImages[bgIndex] ? bgIndex : 0;

    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-black p-6 w-full relative overflow-hidden font-sans">
            {/* Background image covering full screen */}
            <div className="absolute inset-0 w-full h-full z-0 select-none pointer-events-none overflow-hidden bg-black">
                {BACKGROUND_IMAGES.map((bg, idx) => (
                    <img 
                        key={idx}
                        src={bg || "/onboarding-bg.jpg"} 
                        alt={`Welcome Background ${idx}`} 
                        className="absolute inset-0 w-full h-full"
                        onLoad={() => setLoadedImages(prev => ({ ...prev, [idx]: true }))}
                        style={{ 
                            objectFit: 'cover', 
                            width: '100%',
                            height: '100%',
                            opacity: idx === visibleIndex ? 1 : 0,
                            filter: loadedImages[idx] ? 'blur(0px)' : 'blur(20px)',
                            transform: loadedImages[idx] 
                                ? (idx === 0 ? 'scale(1.2)' : 'scale(1)') 
                                : (idx === 0 ? 'scale(1.25)' : 'scale(1.05)'),
                            objectPosition: idx === 3 ? '60% center' : '38% center',
                            transition: 'opacity 1.2s cubic-bezier(0.4, 0, 0.2, 1), filter 1.2s cubic-bezier(0.4, 0, 0.2, 1), transform 1.5s cubic-bezier(0.4, 0, 0.2, 1)',
                            zIndex: idx === visibleIndex ? 1 : 0,
                        }}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                            (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80";
                            setLoadedImages(prev => ({ ...prev, [idx]: true }));
                        }}
                    />
                ))}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-black/25 z-10"></div>
            </div>

            <AnimatePresence mode="wait">
                {showWelcome ? (
                    <motion.div 
                        key="welcome-screen"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.5 }}
                        className="absolute inset-0 flex flex-col justify-between p-8 z-10 w-full h-full max-w-md mx-auto"
                    >
                        {/* Status bar space & Location badge */}
                        <div className="pt-[44px] flex justify-start items-center relative h-8">
                            <AnimatePresence mode="popLayout">
                                {visibleIndex < 4 && (
                                    <motion.div 
                                        key={`location-${visibleIndex}`}
                                        initial={{ opacity: 0, y: -8 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: 8 }}
                                        transition={{ type: 'spring', stiffness: 200, damping: 20 }}
                                        className="flex items-center gap-1.5 text-white/90 drop-shadow-md"
                                    >
                                        <MapPin className="w-3.5 h-3.5 text-white" />
                                        <span className="text-sm font-light">
                                            {visibleIndex === 0 
                                                ? (language === 'ka' ? 'კახეთი, ალავერდის ტაძარი' : language === 'ru' ? 'Кахетия, Собор Алаверди' : 'Kakheti, Alaverdi Church')
                                                : visibleIndex === 1 
                                                    ? (language === 'ka' ? 'სვანეთი, უშგული' : language === 'ru' ? 'Сванетия, Ушгули' : 'Svaneti, Ushguli')
                                                    : visibleIndex === 2
                                                        ? (language === 'ka' ? 'თბილისი, ძველი ქალაქი' : language === 'ru' ? 'Тбилиси, Старый город' : 'Tbilisi, Old Town')
                                                        : (language === 'ka' ? 'ზუგდიდი, დადიანების სასახლე' : language === 'ru' ? 'Зუგდიდი, Дворец Дадиани' : 'Zugdidi, Dadiani Palace')
                                            }
                                        </span>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        {/* Text and visual overlay */}
                        <div className="pb-[44px] space-y-8">
                            <AnimatePresence mode="wait">
                                <motion.div 
                                    key={visibleIndex >= 4 ? 'sommelier' : 'standard'}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -10 }}
                                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                                    className="space-y-3"
                                >
                                    <h1 className="text-[44px] font-bold text-white leading-[1.1] tracking-tight">
                                        {visibleIndex >= 4 ? (
                                            'Sommelier Reserve'
                                        ) : (
                                            language === 'ka' ? <>აღმოაჩინე<br />საქართველო</> : language === 'ru' ? <>Открой<br />Грузию</> : <>Discover<br />Georgia</>
                                        )}
                                    </h1>
                                    <p className="text-white/80 text-sm sm:text-base font-medium max-w-[85%] leading-relaxed">
                                        {visibleIndex >= 4 ? (
                                            'Exclusive access to private family cellars and rare, vintage collections.'
                                        ) : (
                                            language === 'ka' ? 'ავთენტური ტურები, კულინარიული მასტერკლასები და ადგილობრივი გამოცდილება.' : language === 'ru' ? 'Аутентичные туры, кулинарные мастер-классы и уникальные приключения.' : 'Authentic tours, culinary masterclasses, and local experiences.'
                                        )}
                                    </p>
                                </motion.div>
                            </AnimatePresence>

                            {/* White "Get started" button */}
                            <button 
                                onClick={() => setShowWelcome(false)}
                                className="w-full h-14 bg-white text-black hover:bg-white/95 active:scale-[0.98] transition-all rounded-full font-bold text-base tracking-wide shadow-xl flex items-center justify-center cursor-pointer select-none"
                            >
                                {language === 'ka' ? 'დაწყება' : language === 'ru' ? 'Начать' : 'Get started'}
                            </button>
                        </div>
                    </motion.div>
                ) : (
                    renderAuthStep()
                )}
            </AnimatePresence>

            {isLoading && (
                <div className="fixed inset-0 bg-[#09090b]/90 backdrop-blur-md flex flex-col items-center justify-center z-[100] animate-pulse">
                    <div className="size-12 border-4 border-white/20 border-t-white rounded-full animate-spin mb-6"></div>
                    <p className="text-xs font-black text-white uppercase tracking-[0.2em]">Processing...</p>
                </div>
            )}

            <LegalDocumentModal
                isOpen={legalModalDoc !== null}
                onClose={() => setLegalModalDoc(null)}
                documentType={legalModalDoc || 'terms'}
            />
        </div>
    );
};

export default Onboarding;
