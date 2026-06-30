import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';

interface SecurityViewProps {
  onBack: () => void;
  onUpdated?: () => void;
  initialAction?: 'change_password'; 
}

const SecurityView: React.FC<SecurityViewProps> = ({ onBack, onUpdated, initialAction }) => {
  const [isExiting, setIsExiting] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  
  // Password Form
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [settings, setSettings] = useState({
    locationPrivacy: false
  });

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
    if (initialAction === 'change_password') {
      setShowPasswordModal(true);
    }
  }, [initialAction]);

  const handleBack = () => {
    onBack();
  };

  const toggleSetting = (key: keyof typeof settings) => {
    setSettings(prev => ({ ...prev, [key]: !prev[key] }));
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
    <div className={`bg-background-dark min-h-screen text-zinc-900 dark:text-white font-sans selection:bg-primary/30 flex flex-col ${isExiting ? 'animate-view-close' : 'animate-view-open'}`}>
      
      {/* --- ANIMATED HEADER --- */}
      <header className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] h-[88px] flex items-center px-6 ${
          isScrolled 
          ? 'bg-background-dark' 
          : 'bg-transparent'
      }`}>
        <div className="relative w-full h-full">
            <button 
                onClick={handleBack}
                className={`absolute left-0 top-[60%] -translate-y-1/2 p-2 -ml-2 rounded-full hover:bg-zinc-100 dark:hover:bg-white/10 active:scale-90 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] text-zinc-900 dark:text-white bg-transparent ${
                    isScrolled ? 'opacity-0 -translate-x-4 pointer-events-none' : 'opacity-100 translate-x-0'
                }`}
            >
                <span className="material-symbols-outlined text-xl">arrow_back</span>
            </button>

            <h1 className={`font-black text-zinc-900 dark:text-white tracking-tight absolute transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] origin-left ${
                isScrolled 
                ? 'text-2xl left-0 top-[60%] -translate-y-1/2' 
                : 'text-3xl left-0 top-[100%] -translate-y-6'
            }`}>
                Security & Privacy
            </h1>
        </div>
      </header>

      <main className="flex-1 px-6 pt-44 pb-32 space-y-10 overflow-y-auto no-scrollbar">
        {/* Account Security */}
        <section>
          <h3 className="text-[10px] font-black uppercase tracking-[0.25em] text-zinc-600 mb-6 ml-1">Login Security</h3>
          <div className="space-y-2">
            <button 
              onClick={() => setShowPasswordModal(true)}
              className="w-full flex items-center justify-between p-5 bg-white dark:bg-surface-dark border border-zinc-200 dark:border-white/5 rounded-3xl active:scale-[0.98] transition-all group"
            >
              <div className="flex items-center gap-4">
                <div className="size-11 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-500">
                  <span className="material-symbols-outlined">password</span>
                </div>
                <div className="text-left">
                  <p className="text-sm font-bold text-zinc-900 dark:text-white">Change Password</p>
                  <p className="text-[9px] text-zinc-500 font-bold uppercase tracking-widest mt-0.5">Update your login credentials</p>
                </div>
              </div>
              <span className="material-symbols-outlined text-zinc-400 dark:text-zinc-700">chevron_right</span>
            </button>
          </div>
        </section>

        {/* Privacy Settings */}
        <section>
          <h3 className="text-[10px] font-black uppercase tracking-[0.25em] text-zinc-600 mb-6 ml-1">Privacy Controls</h3>
          <div className="space-y-2">
            <div className="w-full flex items-center justify-between p-5 bg-white dark:bg-surface-dark border border-zinc-200 dark:border-white/5 rounded-3xl">
              <div className="flex items-center gap-4">
                <div className="size-11 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-500">
                  <span className="material-symbols-outlined">location_on</span>
                </div>
                <div className="text-left">
                  <p className="text-sm font-bold text-zinc-900 dark:text-white">Location Sharing</p>
                  <p className="text-[9px] text-zinc-500 font-bold uppercase tracking-widest mt-0.5">Show nearby experiences</p>
                </div>
              </div>
              <button 
                onClick={() => toggleSetting('locationPrivacy')}
                className={`w-12 h-6 rounded-full relative transition-all duration-300 ${settings.locationPrivacy ? 'bg-primary' : 'bg-zinc-300 dark:bg-zinc-800'}`}
              >
                <div className={`absolute top-1 size-4 rounded-full bg-white transition-all duration-300 ${settings.locationPrivacy ? 'left-7' : 'left-1'}`}></div>
              </button>
            </div>
          </div>
        </section>

        {/* Data Management */}
        <section>
          <h3 className="text-[10px] font-black uppercase tracking-[0.25em] text-zinc-600 mb-6 ml-1">Data & Storage</h3>
          <button 
            onClick={handleDeleteAccount}
            disabled={isDeleting}
            className="w-full flex items-center gap-4 p-5 bg-red-500/5 border border-red-500/10 rounded-3xl active:scale-[0.98] transition-all text-red-500 hover:bg-red-500/10 disabled:opacity-50"
          >
             {isDeleting ? (
                <div className="size-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin"></div>
             ) : (
                <span className="material-symbols-outlined">delete_forever</span>
             )}
             <p className="text-sm font-black uppercase tracking-widest">{isDeleting ? 'Deleting...' : 'Delete My Data'}</p>
          </button>
          <p className="mt-3 px-4 text-[9px] text-zinc-500 leading-relaxed font-bold uppercase tracking-wider text-center">
            Once deleted, your account history and reviews cannot be recovered.
          </p>
        </section>
      </main>

      {/* Change Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-[6000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-6 animate-view-open">
          <div className="bg-surface-dark border border-white/10 w-full max-sm rounded-[2rem] p-6 shadow-2xl relative">
            <button 
              onClick={() => setShowPasswordModal(false)} 
              className="absolute top-4 right-4 text-zinc-500 hover:text-white"
            >
              <span className="material-symbols-outlined">close</span>
            </button>

            <h3 className="text-xl font-black text-white mb-2">Create New Password</h3>
            <p className="text-xs text-zinc-400 font-medium mb-6">Enter your new password below.</p>

            <div className="space-y-4 mb-8">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 ml-1">New Password</label>
                <input 
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-14 bg-zinc-900 border border-white/5 rounded-2xl px-5 text-white text-sm font-medium focus:ring-1 focus:ring-primary/30 outline-none transition-all" 
                  placeholder="Min. 6 characters"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-zinc-600 ml-1">Confirm Password</label>
                <input 
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-14 bg-zinc-900 border border-white/5 rounded-2xl px-5 text-white text-sm font-medium focus:ring-1 focus:ring-primary/30 outline-none transition-all" 
                  placeholder="Repeat password"
                />
              </div>
            </div>

            <button
              onClick={handleChangePassword}
              disabled={isLoading || !newPassword}
              className="w-full h-14 bg-primary text-white rounded-2xl font-black uppercase tracking-widest shadow-lg shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 transition-all flex items-center justify-center gap-2"
            >
              {isLoading ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SecurityView;