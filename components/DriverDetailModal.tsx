
import React, { useEffect, useState } from 'react';
import { CompanyDriverConnection, DriverProfile } from '../types';

interface DriverDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  connection: CompanyDriverConnection | null;
  vehicle: DriverProfile | null;
  isLoading: boolean;
  onRemove?: (id: string) => void;
  onMessage?: () => void;
}

const DriverDetailModal: React.FC<DriverDetailModalProps> = ({ 
  isOpen, onClose, connection, vehicle, isLoading, onRemove, onMessage
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);

  // Handle Enter/Exit Animations
  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      // Small delay to allow DOM to mount before animating in
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setIsVisible(true));
      });
    } else {
      setIsVisible(false);
      // Wait for animation to finish before unmounting
      const timer = setTimeout(() => setShouldRender(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(onClose, 300);
  };

  if (!shouldRender || !connection) return null;

  const driver = connection.driver;

  return (
    <div className={`fixed inset-0 z-[7000] flex items-center justify-center p-6 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${isVisible ? 'visible' : 'invisible'}`}>
      
      {/* Blur Background Layer */}
      <div 
        onClick={handleClose}
        className={`absolute inset-0 bg-black/40 backdrop-blur-xl transition-opacity duration-300 ease-out ${isVisible ? 'opacity-100' : 'opacity-0'}`}
      ></div>

      {/* Modal Card */}
      <div 
        className={`bg-zinc-900 border border-white/10 w-full max-w-sm rounded-[2.5rem] shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh] transform-gpu transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${isVisible ? 'translate-y-0 opacity-100 scale-100' : 'translate-y-12 opacity-0 scale-95'}`}
      >
        
        {/* Close Button (Top Right) */}
        <div className="absolute top-5 right-5 z-20">
            <button 
                onClick={handleClose} 
                className="size-9 rounded-full bg-white/5 border border-white/5 text-zinc-400 flex items-center justify-center hover:bg-white/10 hover:text-white transition-all active:scale-90"
            >
                <span className="material-symbols-outlined text-lg">close</span>
            </button>
        </div>

        {/* Profile Content */}
        <div className="px-6 pt-10 pb-6 flex-1 overflow-y-auto no-scrollbar relative z-10">
            
            {/* Avatar & Name Section */}
            <div className="flex flex-col items-center mb-8">
                <div className="relative group cursor-pointer">
                    <div className="size-28 rounded-full bg-zinc-800 border-4 border-zinc-800 shadow-xl overflow-hidden flex items-center justify-center relative z-10">
                        {driver?.avatar_url ? (
                            <img src={driver.avatar_url} className="w-full h-full object-cover" />
                        ) : (
                            <span className="material-symbols-outlined text-5xl text-zinc-600">person</span>
                        )}
                    </div>
                    {/* Status Dot */}
                    <div className={`absolute bottom-1 right-1 size-6 rounded-full border-4 border-zinc-900 z-20 flex items-center justify-center ${
                        connection.status === 'active' ? 'bg-accent-green' : 'bg-orange-500'
                    }`}>
                        <span className="material-symbols-outlined text-[10px] text-zinc-900 font-bold">
                            {connection.status === 'active' ? 'check' : 'priority_high'}
                        </span>
                    </div>
                </div>

                <h2 className="text-2xl font-black text-white leading-tight text-center mt-4">{driver?.full_name || 'Unknown Driver'}</h2>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mt-1">Private Driver</p>
                
                <div className="flex gap-2 mt-4">
                    <span className="px-3 py-1 rounded-full bg-white/5 border border-white/5 text-[10px] font-bold text-zinc-400 flex items-center gap-1">
                        <span className="material-symbols-outlined text-sm">star</span> 5.0
                    </span>
                    <span className="px-3 py-1 rounded-full bg-white/5 border border-white/5 text-[10px] font-bold text-zinc-400 flex items-center gap-1">
                        <span className="material-symbols-outlined text-sm">route</span> 24 Trips
                    </span>
                </div>
            </div>

            {/* Actions / Contact */}
            <div className="mb-8">
                <button 
                    onClick={onMessage} 
                    className="w-full h-14 rounded-2xl bg-primary text-white flex items-center justify-center gap-2 hover:bg-primary/90 transition-all active:scale-95 shadow-lg shadow-primary/20"
                >
                    <span className="material-symbols-outlined text-xl">chat</span>
                    <span className="text-xs font-black uppercase tracking-widest">Message Driver</span>
                </button>
            </div>

            {/* Vehicle Details Section */}
            <div className="space-y-3 mb-8">
                <div className="flex justify-between items-end px-1">
                    <h3 className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Assigned Vehicle</h3>
                </div>

                {isLoading ? (
                    <div className="p-6 bg-zinc-800/30 rounded-2xl flex justify-center">
                        <div className="size-5 border-2 border-zinc-500 border-t-white rounded-full animate-spin"></div>
                    </div>
                ) : vehicle ? (
                    <div className="bg-zinc-800/50 border border-white/5 p-5 rounded-[2rem] relative overflow-hidden group">
                        
                        {/* Top Row: Type & Plate */}
                        <div className="flex justify-between items-start mb-4">
                            <div className="flex items-center gap-3">
                                <div className="size-10 rounded-xl bg-black/40 border border-white/5 flex items-center justify-center text-zinc-400">
                                    <span className="material-symbols-outlined text-xl">
                                        {vehicle.vehicle_type === 'SUV' ? 'airport_shuttle' : 
                                         vehicle.vehicle_type === 'Minivan' ? 'directions_bus' : 
                                         'directions_car'}
                                    </span>
                                </div>
                                <div>
                                    <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-0.5">Class</p>
                                    <p className="text-xs font-bold text-white uppercase">{vehicle.vehicle_type || 'Sedan'}</p>
                                </div>
                            </div>
                            
                            {/* License Plate Style */}
                            <div className="px-3 py-1.5 bg-white text-black font-mono font-bold text-xs rounded-lg border-2 border-zinc-300 shadow-sm tracking-wider">
                                {vehicle.plate_number}
                            </div>
                        </div>

                        {/* Middle Row: Make Model */}
                        <div className="mb-5">
                            <h4 className="text-lg font-black text-white">{vehicle.vehicle_make} {vehicle.vehicle_model}</h4>
                            <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">{vehicle.vehicle_color || 'Standard'} Exterior</p>
                        </div>

                        {/* Bottom Row: Capacity Grid */}
                        <div className="grid grid-cols-2 gap-2">
                            <div className="bg-white/5 rounded-xl p-2 flex items-center gap-2 border border-white/5">
                                <div className="size-7 rounded-lg bg-white/5 flex items-center justify-center">
                                    <span className="material-symbols-outlined text-sm text-zinc-400">group</span>
                                </div>
                                <div>
                                    <p className="text-[8px] text-zinc-500 uppercase font-black">Seats</p>
                                    <p className="text-xs font-bold text-white">{vehicle.max_pax} Pax</p>
                                </div>
                            </div>
                            <div className="bg-white/5 rounded-xl p-2 flex items-center gap-2 border border-white/5">
                                <div className="size-7 rounded-lg bg-white/5 flex items-center justify-center">
                                    <span className="material-symbols-outlined text-sm text-zinc-400">luggage</span>
                                </div>
                                <div>
                                    <p className="text-[8px] text-zinc-500 uppercase font-black">Bags</p>
                                    <p className="text-xs font-bold text-white">{vehicle.max_luggage_large} Large</p>
                                </div>
                            </div>
                        </div>
                        
                        {/* Footer Link */}
                        {vehicle.license_url && (
                            <div className="mt-4 pt-3 border-t border-white/5 flex justify-center">
                                <button onClick={() => window.open(vehicle.license_url, '_blank')} className="text-[10px] font-bold text-primary hover:text-white transition-colors flex items-center gap-1">
                                    <span className="material-symbols-outlined text-sm">visibility</span>
                                    View Driver License
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="p-6 bg-zinc-800/30 rounded-3xl border border-white/5 border-dashed text-center">
                        <span className="material-symbols-outlined text-zinc-600 text-3xl mb-2">no_crash</span>
                        <p className="text-zinc-500 text-xs font-bold">Vehicle details not added yet.</p>
                    </div>
                )}
            </div>

            {/* Danger Zone */}
            <button 
                onClick={() => onRemove && onRemove(connection.id)}
                className="w-full h-14 rounded-2xl bg-red-500/5 text-red-500 border border-red-500/10 font-black text-xs uppercase tracking-widest hover:bg-red-500/10 transition-all flex items-center justify-center gap-2 active:scale-95"
            >
                <span className="material-symbols-outlined text-lg">link_off</span>
                Disconnect Driver
            </button>

        </div>
      </div>
    </div>
  );
};

export default DriverDetailModal;
