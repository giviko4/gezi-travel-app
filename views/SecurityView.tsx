import React, { useState, useEffect } from 'react';
import { ChevronLeft } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { supabase } from '../supabase';
import { requestLocationPermission } from '../services/geolocation';

interface SecurityViewProps {
  onBack: () => void;
  onUpdated?: () => void;
  initialAction?: 'change_password'; 
}

const LOCATION_PRIVACY_KEY = 'gezi_location_privacy';

const SecurityView: React.FC<SecurityViewProps> = ({ onBack, onUpdated, initialAction }) => {
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  
  // Password Form
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [settings, setSettings] = useState(() => {
    let savedLocation = false;
    try {
      savedLocation = localStorage.getItem(LOCATION_PRIVACY_KEY) === 'true';
    } catch (_) {}
    return {
      locationPrivacy: savedLocation
    };
  });

  useEffect(() => {
    if (initialAction === 'change_password') {
      setShowPasswordModal(true);
    }
  }, [initialAction]);

  const handleBack = () => {
    onBack();
  };

  const toggleSetting = async (key: keyof typeof settings) => {
    const nextValue = !settings[key];
    if (key === 'locationPrivacy' && nextValue) {
      const granted = await requestLocationPermission();
      if (!granted) {
        toast.error('Location permission was denied.');
        return;
      }
    }
    try {
      if (key === 'locationPrivacy') {
        localStorage.setItem(LOCATION_PRIVACY_KEY, String(nextValue));
      }
    } catch (_) {}
    setSettings(prev => ({ ...prev, [key]: nextValue }));
    if (onUpdated) onUpdated();
  };

  const handleChangePassword = async () => {
    if (!newPassword || !confirmPassword) {
      alert("Please fill in all fields");
      return;
    }
    if (newPassword !== confirmPassword) {
      alert("Passwords do not match");
      return;
    }
    if (newPassword.length < 6) {
      alert("Password must be at least 6 characters");
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      
      if (error) throw error;
      
      alert("Password updated successfully!");
      setShowPasswordModal(false);
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: any) {
      alert(`Error: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm("Are you sure you want to delete your account? This action cannot be undone and all your data will be lost.");
    if (!confirmed) return;

    setIsDeleting(true);
    try {
        const { error } = await supabase.rpc('delete_user');
        
        if (error) {
            console.error("Deletion error:", error);
            alert("To delete your account permanently, please contact support or ensure the 'delete_user' function is set up in the database.");
        } else {
            await supabase.auth.signOut();
            window.location.reload(); 
        }
    } catch (err: any) {
        alert("An error occurred: " + err.message);
    } finally {
        setIsDeleting(false);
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
      
      {/* --- HEADER --- */}
      <header className="pt-12 px-6 pb-4 bg-white dark:bg-[#09090b] flex items-center justify-between sticky top-0 z-[100] border-b border-gray-100 dark:border-white/5">
        <div className="flex items-center gap-3">
          <button 
            onClick={handleBack}
            className="p-1.5 -ml-1 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 active:scale-90 transition-all text-zinc-900 dark:text-white bg-transparent flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="size-6" />
          </button>

          <h1 className="font-bold text-[18px] text-zinc-900 dark:text-white tracking-tight">
            Security & Privacy
          </h1>
        </div>
      </header>

      <main className="flex-1 px-6 pt-6 pb-32 space-y-8 overflow-y-auto">
        {/* Account Security */}
        <section>
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-3 ml-1">Login Security</h3>
          <div className="space-y-2">
            <button 
              onClick={() => setShowPasswordModal(true)}
              className="w-full flex items-center justify-between p-4 sm:p-5 bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-white/5 rounded-2xl active:scale-[0.98] transition-all group hover:border-zinc-300 dark:hover:border-white/10"
            >
              <div className="flex items-center gap-4">
                <div className="size-10 rounded-xl bg-zinc-200/70 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-400">
                  <span className="material-symbols-outlined text-xl">password</span>
                </div>
                <div className="text-left">
                  <p className="text-sm font-bold text-zinc-900 dark:text-white">Change Password</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Update your login credentials</p>
                </div>
              </div>
              <span className="material-symbols-outlined text-zinc-400 dark:text-zinc-600">chevron_right</span>
            </button>
          </div>
        </section>

        {/* Privacy Settings */}
        <section>
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-3 ml-1">Privacy Controls</h3>
          <div className="space-y-2">
            <div className="w-full flex items-center justify-between p-4 sm:p-5 bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-white/5 rounded-2xl">
              <div className="flex items-center gap-4">
                <div className="size-10 rounded-xl bg-zinc-200/70 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-400">
                  <span className="material-symbols-outlined text-xl">location_on</span>
                </div>
                <div className="text-left">
                  <p className="text-sm font-bold text-zinc-900 dark:text-white">Location Sharing</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Show nearby experiences</p>
                </div>
              </div>
              <button 
                onClick={() => toggleSetting('locationPrivacy')}
                className={`w-12 h-6 rounded-full relative transition-all duration-300 ${settings.locationPrivacy ? 'bg-primary' : 'bg-zinc-300 dark:bg-zinc-800'}`}
              >
                <div className={`absolute top-1 size-4 rounded-full bg-white transition-all duration-300 shadow-sm ${settings.locationPrivacy ? 'left-7' : 'left-1'}`}></div>
              </button>
            </div>
          </div>
        </section>

        {/* Data Management */}
        <section>
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500 mb-3 ml-1">Data & Storage</h3>
          <button 
            onClick={handleDeleteAccount}
            disabled={isDeleting}
            className="w-full flex items-center gap-4 p-4 sm:p-5 bg-red-500/5 dark:bg-red-500/10 border border-red-500/15 rounded-2xl active:scale-[0.98] transition-all text-red-600 dark:text-red-400 hover:bg-red-500/10 dark:hover:bg-red-500/15 disabled:opacity-50"
          >
             {isDeleting ? (
                <div className="size-5 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
             ) : (
                <span className="material-symbols-outlined text-xl">delete_forever</span>
             )}
             <p className="text-sm font-bold">{isDeleting ? 'Deleting...' : 'Delete My Data'}</p>
          </button>
          <p className="mt-2.5 px-2 text-xs text-zinc-400 dark:text-zinc-500 leading-relaxed text-center">
            Once deleted, your account history and reviews cannot be recovered.
          </p>
        </section>
      </main>

      {/* Change Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-[6000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-white/10 w-full max-w-sm rounded-3xl p-6 shadow-2xl relative">
            <button 
              onClick={() => setShowPasswordModal(false)} 
              className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              <span className="material-symbols-outlined">close</span>
            </button>

            <h3 className="text-lg font-bold text-zinc-900 dark:text-white mb-1">Create New Password</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-5">Enter your new password below.</p>

            <div className="space-y-4 mb-6">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-600 dark:text-zinc-400 ml-1">New Password</label>
                <input 
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-12 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 rounded-xl px-4 text-zinc-900 dark:text-white text-sm focus:outline-none focus:border-zinc-400 dark:focus:border-white/20 transition-all" 
                  placeholder="Min. 6 characters"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-600 dark:text-zinc-400 ml-1">Confirm Password</label>
                <input 
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-12 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 rounded-xl px-4 text-zinc-900 dark:text-white text-sm focus:outline-none focus:border-zinc-400 dark:focus:border-white/20 transition-all" 
                  placeholder="Repeat password"
                />
              </div>
            </div>

            <button
              onClick={handleChangePassword}
              disabled={isLoading || !newPassword}
              className="w-full h-12 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 rounded-xl font-bold text-sm shadow-md disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoading ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default SecurityView;