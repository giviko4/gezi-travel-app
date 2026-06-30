import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Wishlist } from '../types';
import { X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

interface AddToWishlistModalProps {
  isOpen: boolean;
  onClose: () => void;
  wishlists: Wishlist[];
  onAddToNewList: (name: string) => void;
  onAddToExistingList: (wishlistId: string) => void;
  itemImage?: string;
}

export const AddToWishlistModal: React.FC<AddToWishlistModalProps> = ({ 
  isOpen, onClose, wishlists, onAddToNewList, onAddToExistingList, itemImage 
}) => {
  const { t } = useLanguage();
  const [view, setView] = useState<'select' | 'create'>('select');
  const [newListName, setNewListName] = useState('');
  
  const inputRef = useRef<HTMLInputElement>(null);

  // Initialize/reset inner state on open
  useEffect(() => {
    if (isOpen) {
      if (wishlists.length === 0) setView('create');
      else setView('select');
      setNewListName('');
    }
  }, [isOpen, wishlists.length]);

  // Auto-focus input when entering create mode
  useEffect(() => {
      if (view === 'create' && isOpen) {
          setTimeout(() => {
              inputRef.current?.focus();
          }, 300);
      }
  }, [view, isOpen]);

  const handleCreate = () => {
      if (newListName.trim()) {
          onAddToNewList(newListName);
          setNewListName('');
      }
  };

  const handleBackToSelect = () => {
      setView('select');
      setNewListName('');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div 
            className="fixed inset-0 z-[9999] flex items-end justify-center pointer-events-none p-0 sm:p-4"
        >
            
            {/* Backdrop - Fades in/out */}
            <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
                className="absolute inset-0 bg-black/60 backdrop-blur-sm pointer-events-auto"
                onClick={onClose}
            ></motion.div>

            {/* Modal Container - Aligned Bottom Slide Up */}
            <motion.div 
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 30 }}
                transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
                className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-t-[2.5rem] sm:rounded-b-[2.5rem] p-4 pt-6 shadow-[0_-10px_40px_rgba(0,0,0,0.1)] dark:shadow-[0_-10px_40px_rgba(0,0,0,0.5)] sm:shadow-[0_20px_50px_rgba(0,0,0,0.1)] dark:sm:shadow-[0_20px_50px_rgba(0,0,0,0.8)] relative z-10 max-h-[85vh] flex flex-col overflow-hidden pointer-events-auto"
            >
            
            {/* Close Button ("X") */}
            <button 
                onClick={onClose}
                className="absolute top-5 right-5 z-40 p-2 rounded-full bg-zinc-100 hover:bg-zinc-200 dark:bg-white/5 dark:hover:bg-white/10 active:scale-90 transition-all text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white cursor-pointer"
            >
                <X className="size-5" />
            </button>

            {/* Header Area */}
            <div className={`px-2 pt-2 pb-4 shrink-0 flex items-center ${itemImage ? 'gap-5' : 'justify-center text-center'} relative z-20 bg-white dark:bg-zinc-900 pr-12`}>
                {itemImage && (
                    <div className="size-16 rounded-2xl overflow-hidden shrink-0 shadow-lg relative group">
                        <img src={itemImage} className="w-full h-full object-cover" alt="Item preview" />
                    </div>
                )}
                <div className="flex-1 overflow-hidden">
                    {/* Animated Title Wrapper */}
                    <div className="relative h-12 w-full font-sans">
                        {/* Title: Select */}
                        <div className={`absolute inset-0 flex flex-col justify-center ${itemImage ? '' : 'items-center'} transition-all duration-500 cubic-bezier(0.32, 0.72, 0, 1) ${view === 'select' ? 'translate-x-0 opacity-100' : '-translate-x-10 opacity-0 pointer-events-none'}`}>
                            <h3 className="text-xl font-black text-zinc-900 dark:text-white leading-tight">{t('wishlist_save_to')}</h3>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium font-sans">{t('wishlist_choose_collection')}</p>
                        </div>
                        {/* Title: Create */}
                        <div className={`absolute inset-0 flex flex-col justify-center ${itemImage ? '' : 'items-center'} transition-all duration-500 cubic-bezier(0.32, 0.72, 0, 1) ${view === 'create' ? 'translate-x-0 opacity-100' : 'translate-x-10 opacity-0 pointer-events-none'}`}>
                            <h3 className="text-xl font-black text-zinc-900 dark:text-white leading-tight font-sans">{t('wishlist_new_collection')}</h3>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium font-sans">{t('wishlist_name_list')}</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* SLIDING CONTENT VIEW */}
            <div className="flex-1 overflow-hidden relative w-full pt-4">
                <AnimatePresence initial={false} mode="wait">
                    {view === 'select' ? (
                        <motion.div 
                            key="select"
                            initial={{ x: -20, opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: -20, opacity: 0 }}
                            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                            className="w-full h-full overflow-y-auto overflow-x-hidden no-scrollbar px-2 pt-2 pb-8 flex flex-col gap-3 min-h-[200px]"
                        >
                            {/* Create New Button */}
                            <button 
                                onClick={() => setView('create')}
                                className="w-full flex items-center gap-4 p-4 rounded-[1.8rem] bg-zinc-50 hover:bg-zinc-100 dark:bg-white/5 dark:hover:bg-white/10 transition-all text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white group active:scale-95 shrink-0"
                            >
                                <div className="size-12 rounded-2xl bg-zinc-200/50 dark:bg-white/5 flex items-center justify-center group-hover:bg-zinc-200 dark:group-hover:bg-white dark:group-hover:text-zinc-900 transition-colors">
                                    <span className="material-symbols-outlined text-2xl">add</span>
                                </div>
                                <div className="text-left font-sans">
                                    <span className="font-bold text-sm block text-zinc-900 dark:text-white">{t('wishlist_create_new')}</span>
                                    <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider">{t('wishlist_start_new_desc')}</span>
                                </div>
                            </button>

                            {/* Existing Lists */}
                            {wishlists.map(list => (
                                <button 
                                    key={list.id}
                                    onClick={() => onAddToExistingList(list.id)}
                                    className="w-full flex items-center gap-4 p-2 pr-4 rounded-[1.8rem] bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-800/40 dark:hover:bg-zinc-800 transition-all group text-left active:scale-95 shrink-0"
                                >
                                    <div className="size-16 bg-zinc-200 dark:bg-zinc-800 rounded-2xl overflow-hidden relative shrink-0">
                                        {list.cover_image ? (
                                            <img src={list.cover_image} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" alt={list.name} />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-zinc-200 dark:bg-zinc-700">
                                                <span className="material-symbols-outlined text-zinc-500">folder_open</span>
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1 overflow-hidden font-sans">
                                        <p className="text-sm font-bold text-zinc-900 dark:text-white mb-0.5 truncate">{list.name}</p>
                                        <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">{t('wishlist_items_count', { count: list.item_count || 0 })}</p>
                                    </div>
                                    <span className="material-symbols-outlined text-zinc-400 dark:text-zinc-600 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors text-lg shrink-0">radio_button_unchecked</span>
                                </button>
                            ))}
                            
                            {/* Spacer for bottom safety */}
                            <div className="h-2 shrink-0"></div>
                        </motion.div>
                    ) : (
                        <motion.div 
                            key="create"
                            initial={{ x: 20, opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: 20, opacity: 0 }}
                            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                            className="w-full h-full overflow-y-auto overflow-x-hidden no-scrollbar px-2 pt-2 pb-8 flex flex-col items-center text-center"
                        >
                            <div className="space-y-6 flex-1 w-full flex flex-col items-center">
                                <div className="space-y-2 flex flex-col items-center w-full max-w-[280px]">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500 font-sans">{t('wishlist_collection_name')}</label>
                                    <div className="relative w-full">
                                        <input 
                                            ref={inputRef}
                                            value={newListName}
                                            onChange={(e) => setNewListName(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                                            placeholder={t('wishlist_placeholder')}
                                            maxLength={50}
                                            className="w-full h-16 bg-zinc-100 dark:bg-black/30 rounded-2xl px-6 text-center text-zinc-900 dark:text-white text-lg font-bold focus:ring-1 focus:ring-zinc-400 dark:focus:ring-white/50 focus:border-zinc-400 dark:focus:border-white outline-none transition-all placeholder:text-zinc-400 dark:placeholder:text-zinc-700"
                                        />
                                        {newListName && (
                                            <button 
                                                onClick={() => setNewListName('')}
                                                className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-900 dark:text-zinc-500 dark:hover:text-white transition-colors"
                                            >
                                                <span className="material-symbols-outlined text-lg">cancel</span>
                                            </button>
                                        )}
                                    </div>
                                    <div className="flex flex-col items-center gap-1 px-2 w-full mt-2 font-sans">
                                        <p className="text-[10px] text-zinc-500 dark:text-zinc-600 text-center">{t('wishlist_give_memorable_name')}</p>
                                        <p className="text-[10px] text-zinc-500 dark:text-zinc-600 font-mono text-center">{newListName.length}/50</p>
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-3 pt-8 mt-auto w-full max-w-[320px]">
                                {wishlists.length > 0 && (
                                    <button 
                                        onClick={handleBackToSelect}
                                        className="flex-1 h-14 rounded-2xl font-bold text-zinc-500 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:text-white dark:bg-white/5 dark:hover:bg-white/10 transition-colors text-xs uppercase tracking-widest active:scale-95 font-sans"
                                    >
                                        {t('wishlist_cancel')}
                                    </button>
                                )}
                                <button 
                                    onClick={handleCreate}
                                    disabled={!newListName.trim()}
                                    className="flex-[2] h-14 bg-zinc-900 hover:bg-black text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-900 rounded-2xl font-black uppercase tracking-widest shadow-lg disabled:opacity-50 disabled:bg-zinc-300 disabled:text-zinc-500 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500 disabled:cursor-not-allowed active:scale-95 transition-all flex items-center justify-center gap-2 font-sans"
                                >
                                    <span>{t('wishlist_create')}</span>
                                    <span className="material-symbols-outlined text-lg">check</span>
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </motion.div>
    </div>
      )}
    </AnimatePresence>
  );
};
