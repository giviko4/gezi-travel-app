
import React, { useState, useEffect, useRef } from 'react';
import { UserRole, ExtendedProfile } from '../types';
import { supabase } from '../supabase';
import { Camera, Mail, Phone, MapPin, Globe, Info, Shield, Trash2, CheckCircle, X, ChevronLeft } from 'lucide-react';
import { toast } from 'sonner';
import { User } from '@phosphor-icons/react';
import { motion, AnimatePresence } from 'motion/react';

interface PersonalInfoViewProps {
  onBack: () => void;
  onSave?: () => void; 
  userProfile: ExtendedProfile | null;
}

const COMMON_LANGUAGES = ['English', 'Georgian', 'Russian', 'French', 'German', 'Spanish', 'Italian', 'Turkish'];
const GEORGIAN_REGIONS = ['Tbilisi', 'Batumi', 'Kutaisi', 'Telavi', 'Signagi', 'Mtskheta', 'Stepantsminda', 'Gori', 'Zugdidi', 'Poti'];

const PersonalInfoView: React.FC<PersonalInfoViewProps> = ({ onBack, onSave, userProfile }) => {
  const [isExiting, setIsExiting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  
  const role = userProfile?.role || UserRole.EXPLORER;
  const isGuide = role === UserRole.LOCAL_EXPERT;
  const isPartner = role === UserRole.BUSINESS_PARTNER;
  const isExpertOrSommelier = [UserRole.LOCAL_EXPERT, UserRole.SOMMELIER, UserRole.GASTRO_GUIDE].includes(role);

  const [email, setEmail] = useState('');
  
  // Form State
  const [fullName, setFullName] = useState(userProfile?.full_name || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [address, setAddress] = useState(userProfile?.address || '');
  const [bio, setBio] = useState(userProfile?.bio || '');
  const [city, setCity] = useState(userProfile?.city || '');
  const [languages, setLanguages] = useState<string[]>(userProfile?.languages || []);
  const [avatarUrl, setAvatarUrl] = useState(userProfile?.avatar_url || '');
  const [baseClientsCount, setBaseClientsCount] = useState<number>(userProfile?.base_clients_count || 0);
  const [hourlyRate, setHourlyRate] = useState<number>(userProfile?.hourly_rate || 0);
  const [baseRating, setBaseRating] = useState<number>(userProfile?.base_rating || 5.0);
  const [baseReviewCount, setBaseReviewCount] = useState<number>(userProfile?.base_review_count || 1);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastUpdateRef = useRef<number>(0);

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userProfile?.id) return;

    try {
      setIsSaving(true);
      const fileExt = file.name.split('.').pop();
      const fileName = `${userProfile.id}-${Math.random()}.${fileExt}`;
      const filePath = `avatars/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('images')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('images')
        .getPublicUrl(filePath);

      setAvatarUrl(publicUrl);
    } catch (error: any) {
      console.error('Error uploading avatar:', error);
      alert('Error uploading avatar');
    } finally {
      setIsSaving(false);
    }
  };

  const toggleLanguage = (lang: string) => {
    setLanguages(prev => 
      prev.includes(lang) ? prev.filter(l => l !== lang) : [...prev, lang]
    );
  };

  // --- SCROLL LISTENER ---
  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const y = Math.max(0, window.scrollY);
          if (y > 20 && !isScrolled) setIsScrolled(true);
          else if (y <= 20 && isScrolled) setIsScrolled(false);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isScrolled]);

  useEffect(() => {
     const getUserEmail = async () => {
        const { data } = await supabase.auth.getUser();
        if (data.user?.email) {
           setEmail(data.user!.email!);
        }
     };
     getUserEmail();
  }, []);

  const handleBack = () => {
    onBack();
  };

  const handleSave = async () => {
    if (!userProfile?.id) return;
    
    // 2-minute surgical throttle logic
    const now = Date.now();
    const SURGICAL_THROTTLE_MS = 2 * 60 * 1000;
    if (now - lastUpdateRef.current < SURGICAL_THROTTLE_MS && lastUpdateRef.current !== 0) {
        alert("Please wait a moment before updating your profile again.");
        return;
    }

    // Validation
    const phoneRegex = /^\+?[0-9\s-]{7,15}$/;
    if (phone && !phoneRegex.test(phone)) {
        alert('Please enter a valid phone number');
        return;
    }

    setIsSaving(true);

    try {
        const updates: any = {
            ...userProfile,
            id: userProfile.id,
            full_name: fullName,
            role: userProfile.role,
            phone: phone,
            bio: bio,
            city: city,
            languages: languages,
            avatar_url: avatarUrl,
            updated_at: new Date().toISOString(),
        };

        if (isPartner) {
            updates.business_type = userProfile.business_type;
            updates.business_category = userProfile.business_category;
            updates.address = address;
        }

        if (isExpertOrSommelier) {
            updates.base_clients_count = baseClientsCount;
            updates.hourly_rate = hourlyRate;
            updates.base_rating = baseRating;
            updates.base_review_count = baseReviewCount;
            updates.is_full_detail = true;
        }

        console.log('Attempting to update profile with:', updates);
        const { error, data } = await supabase
            .from('profiles')
            .upsert(updates)
            .select();

        if (error) {
            console.error('Supabase error during profile update:', error);
            throw error;
        }

        // Sync with appData cache
        const cacheKey = `appData_${userProfile.id}`;
        try {
            const cachedDataStr = localStorage.getItem(cacheKey);
            if (cachedDataStr) {
                const appData = JSON.parse(cachedDataStr);
                appData.userProfile = { ...appData.userProfile, ...updates };
                localStorage.setItem(cacheKey, JSON.stringify(appData));
            }
        } catch (cacheErr) {
            console.error('Error syncing cache:', cacheErr);
        }

        lastUpdateRef.current = Date.now();
        console.log('Profile updated successfully:', data);

        toast.success("Profile updated");
        if (onSave) onSave(); // Refresh parent data
        handleBack();
    } catch (error: any) {
        console.error('Error updating profile:', error);
        alert(`Error updating profile: ${error.message}`);
    } finally {
        setIsSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (window.confirm("Are you sure you want to delete your account? This action is permanent and cannot be undone.")) {
        // In a real app, this would call an edge function to delete auth user and profile
        alert("Account deletion requested. Please contact support to complete this process.");
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 30 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[6000] bg-white dark:bg-[#09090b] flex flex-col overflow-y-auto selection:bg-primary/30"
    >
      
      {/* --- ANIMATED HEADER --- */}
      <header className="pt-12 px-6 pb-4 bg-white dark:bg-[#09090b] flex items-center justify-between sticky top-0 z-[100] border-b border-gray-100 dark:border-white/5">
        <div className="flex items-center gap-3">
            
            {/* Back Button */}
            <button 
                onClick={handleBack}
                className="p-1.5 -ml-1 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 active:scale-90 transition-all text-gray-900 dark:text-white bg-transparent flex items-center justify-center cursor-pointer"
            >
                <ChevronLeft className="size-6" />
            </button>
 
            {/* Title */}
            <h1 className="font-bold text-[18px] text-gray-900 dark:text-white tracking-tight">
                Personal Info
            </h1>
        </div>
      </header>

      <main className="flex-1 pb-48">
        
        {/* --- HERO SECTION --- */}
        <div className="pt-12 pb-8 px-6 flex flex-col items-center">
            
            {/* Avatar */}
            <div className="relative mb-4 group cursor-pointer" onClick={handleAvatarClick}>
                <div className="size-32 rounded-full bg-gray-100 dark:bg-white/5 shadow-2xl overflow-hidden flex items-center justify-center relative z-10 transition-transform active:scale-95 border-2 border-gray-100 dark:border-white/10">
                    {avatarUrl ? (
                        <img 
                            src={avatarUrl} 
                            className="w-full h-full object-cover" 
                            alt="Profile" 
                        />
                    ) : (
                        <User className="size-12 text-gray-400 dark:text-white/20" />
                    )}
                    
                    {/* Camera Overlay */}
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <Camera className="size-8 text-white" />
                    </div>
                </div>
                
                {/* Plus Indicator */}
                <div className="absolute -bottom-1 -right-1 z-20 size-10 bg-zinc-900 dark:bg-white rounded-full flex items-center justify-center text-white dark:text-zinc-900 shadow-lg border-2 border-white/10">
                    <Camera className="size-4" />
                </div>
                
                <input 
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/*"
                    className="hidden"
                />
            </div>
            <p className="text-[10px] font-black text-gray-400 dark:text-white/40 uppercase tracking-widest">Tap to change photo</p>
        </div>

        {/* --- FORM SECTION --- */}
        <div className="px-6 space-y-10 max-w-md mx-auto">
          
          {/* General Information */}
          <section className="space-y-5">
            
            <div className="space-y-4">
                <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-white/40 ml-3">{isPartner ? 'Business Name' : 'Full Name'}</label>
                    <div className="relative group">
                        <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-white/20 group-focus-within:text-zinc-900 dark:group-focus-within:text-white/60 transition-colors size-5" />
                        <input 
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="w-full h-14 bg-gray-50 dark:bg-transparent border border-gray-200 dark:border-white/10 rounded-2xl pl-12 pr-5 text-gray-900 dark:text-white text-sm font-bold focus:ring-1 focus:ring-zinc-900/10 dark:focus:ring-white/20 outline-none transition-all placeholder:text-gray-300 dark:placeholder:text-white/10" 
                            type="text" 
                            placeholder="Your Name"
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-white/40 ml-3">City / Region</label>
                    <div className="relative group">
                        <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-white/20 group-focus-within:text-zinc-900 dark:group-focus-within:text-white/60 transition-colors size-5" />
                        <select 
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            className="w-full h-14 bg-gray-50 dark:bg-transparent border border-gray-200 dark:border-white/10 rounded-2xl pl-12 pr-10 text-gray-900 dark:text-white text-sm font-bold focus:ring-1 focus:ring-zinc-900/10 dark:focus:ring-white/20 outline-none transition-all"
                        >
                            <option value="" className="bg-white dark:bg-zinc-900">Select Location</option>
                            {GEORGIAN_REGIONS.map(reg => (
                                <option key={reg} value={reg} className="bg-white dark:bg-zinc-900 text-gray-900 dark:text-white">{reg}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Bio / About Me */}
                <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-white/40 ml-3">About Me</label>
                    <div className="relative group">
                        <textarea 
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            rows={4}
                            className="w-full bg-gray-50 dark:bg-transparent border border-gray-200 dark:border-white/10 rounded-3xl p-5 text-gray-900 dark:text-white text-sm font-medium focus:ring-1 focus:ring-zinc-900/10 dark:focus:ring-white/20 outline-none transition-all placeholder:text-gray-300 dark:placeholder:text-white/10 resize-none leading-relaxed" 
                            placeholder="Professional background, passions, or what makes your experience unique..."
                        />
                    </div>
                </div>

                {/* Languages */}
                <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-white/40 ml-3">Languages Spoken</label>
                    <div className="flex flex-wrap gap-2 px-1">
                        {COMMON_LANGUAGES.map(lang => (
                            <button
                                key={lang}
                                onClick={() => toggleLanguage(lang)}
                                className={`px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest transition-all border ${
                                    languages.includes(lang) 
                                    ? 'bg-zinc-900 dark:bg-white border-zinc-900 dark:border-white text-white dark:text-zinc-900 shadow-md' 
                                    : 'bg-transparent border-gray-200 dark:border-white/10 text-gray-400 dark:text-white/40 hover:border-zinc-400 dark:hover:border-white/30'
                                }`}
                            >
                                {lang}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
          </section>

          {/* Contact Details */}
          <section className="space-y-5">
            <h2 className="text-xs font-black text-gray-400 dark:text-white/40 uppercase tracking-widest ml-1">
                Contact Details
            </h2>
            
            <div className="space-y-4">
                <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-white/40 ml-3">Contact Email</label>
                    <div className="relative">
                        <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 dark:text-white/10 size-5" />
                        <input 
                            value={email}
                            readOnly
                            className="w-full h-14 bg-gray-100 dark:bg-transparent border border-gray-200 dark:border-white/10 rounded-2xl pl-12 pr-10 text-gray-400 dark:text-white/30 cursor-not-allowed text-sm font-bold focus:outline-none opacity-60" 
                            type="email" 
                        />
                        <Shield className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-300 dark:text-white/10 size-4" />
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-white/40 ml-3">Phone Number</label>
                    <div className="relative group">
                        <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-white/20 group-focus-within:text-zinc-900 dark:group-focus-within:text-white/60 transition-colors size-5" />
                        <input 
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="w-full h-14 bg-gray-50 dark:bg-transparent border border-gray-200 dark:border-white/10 rounded-2xl pl-12 pr-5 text-gray-900 dark:text-white text-sm font-bold focus:ring-1 focus:ring-zinc-900/10 dark:focus:ring-white/20 outline-none transition-all placeholder:text-gray-300 dark:placeholder:text-white/10" 
                            type="tel"
                            placeholder="+995 5xx xxx xxx"
                        />
                    </div>
                </div>

                {isPartner && (
                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-white/40 ml-3">Business Address</label>
                        <div className="relative group">
                            <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-white/20 group-focus-within:text-zinc-900 dark:group-focus-within:text-white/60 transition-colors size-5" />
                            <input 
                                value={address}
                                onChange={(e) => setAddress(e.target.value)}
                                className="w-full h-14 bg-gray-50 dark:bg-transparent border border-gray-200 dark:border-white/10 rounded-2xl pl-12 pr-5 text-gray-900 dark:text-white text-sm font-bold focus:ring-1 focus:ring-zinc-900/10 dark:focus:ring-white/20 outline-none transition-all placeholder:text-gray-300 dark:placeholder:text-white/10" 
                                placeholder="Street address, building, floor..."
                            />
                        </div>
                    </div>
                )}
            </div>
          </section>

          {/* Account Security */}
          <section className="pt-10 border-t border-gray-100 dark:border-white/10 pb-10">
            <button 
                onClick={handleDeleteAccount}
                className="flex items-center gap-3 text-rose-500 hover:text-rose-600 transition-colors px-2 py-1"
            >
                <Trash2 className="size-5" />
                <span className="text-xs font-black uppercase tracking-widest">Delete Account</span>
            </button>
            <p className="text-[10px] text-gray-400 dark:text-white/30 mt-4 leading-relaxed ml-2 pr-6 italic">
                Permanently remove your account and all associated data. This action is not reversible.
            </p>
          </section>
        </div>
      </main>
      
      {/* Fixed Bottom Save Button */}
      <div className="fixed bottom-0 left-0 right-0 p-6 z-50">
        {/* Gradient Fade for content underneath */}
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-white dark:from-[#09090b] via-white/90 dark:via-[#09090b]/90 to-transparent pointer-events-none -z-10"></div>
        
        <button 
            onClick={handleSave}
            disabled={isSaving}
            className="w-full h-14 bg-zinc-900 dark:bg-white text-white dark:text-black hover:bg-zinc-800 dark:hover:bg-white/90 border border-zinc-900/10 dark:border-white/10 rounded-2xl font-black uppercase tracking-widest shadow-lg disabled:opacity-50 flex items-center justify-center gap-2 active:scale-95 transition-all"
        >
            {isSaving ? (
                <>
                    <div className="size-4 border-2 border-white/20 dark:border-black/20 border-t-white dark:border-t-black rounded-full animate-spin"></div>
                    <span>Saving...</span>
                </>
            ) : (
                <span>Save Changes</span>
            )}
        </button>
      </div>
    </motion.div>
  );
};

export default PersonalInfoView;
