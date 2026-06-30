
import React, { useState } from 'react';
import { CompanyDriverConnection } from '../types';

interface AssignDriverModalProps {
  isOpen: boolean;
  onClose: () => void;
  drivers: CompanyDriverConnection[];
  onAssign: (driverId: string) => void;
  jobTitle?: string;
}

const AssignDriverModal: React.FC<AssignDriverModalProps> = ({ isOpen, onClose, drivers, onAssign, jobTitle }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);

  if (!isOpen) return null;

  const filteredDrivers = drivers.filter(d => {
    const driverName = d.driver?.full_name?.toLowerCase() || '';
    const vehicle = (d as any).vehicle;
    const vehicleModel = vehicle?.vehicle_model?.toLowerCase() || '';
    const query = searchQuery.toLowerCase();
    return driverName.includes(query) || vehicleModel.includes(query);
  });

  const handleAssign = () => {
      if (selectedDriverId) {
          onAssign(selectedDriverId);
          onClose();
      }
  };

  const handleDriverClick = (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      setSelectedDriverId(id);
  };

  return (
    <div className="fixed inset-0 z-[7000] bg-black/80 backdrop-blur-md flex items-center justify-center p-6 animate-view-open" onClick={onClose}>
      <div className="bg-surface-dark border border-white/10 w-full max-w-md rounded-[2.5rem] p-6 shadow-2xl relative overflow-hidden flex flex-col max-h-[85vh]" onClick={e => e.stopPropagation()}>
        
        {/* Header */}
        <div className="flex justify-between items-center mb-6 shrink-0">
            <div>
                <h3 className="text-xl font-black text-white">Assign Driver</h3>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest truncate max-w-[200px]">
                    {jobTitle || 'Select Driver for Job'}
                </p>
            </div>
            <button onClick={onClose} className="size-9 rounded-full bg-white/5 flex items-center justify-center text-zinc-400 hover:text-white transition-all active:scale-90">
                <span className="material-symbols-outlined text-lg">close</span>
            </button>
        </div>

        {/* Search */}
        <div className="relative mb-6 shrink-0">
            <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500">search</span>
            <input 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-12 bg-zinc-900 border border-white/5 rounded-2xl pl-12 pr-4 text-white text-sm focus:ring-1 focus:ring-primary/50 outline-none transition-all placeholder:text-zinc-600 font-medium"
                placeholder="Search by name or vehicle..."
            />
        </div>

        {/* Drivers List */}
        <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pr-1 mb-4">
            {filteredDrivers.map(conn => {
                const vehicle = (conn as any).vehicle;
                const isSelected = selectedDriverId === conn.driver_id;

                return (
                    <div 
                        key={conn.id} 
                        onClick={(e) => handleDriverClick(conn.driver_id, e)}
                        className={`relative flex items-center gap-4 p-4 rounded-[1.5rem] border transition-all cursor-pointer group ${
                            isSelected 
                            ? 'bg-primary/5 border-primary shadow-[0_0_20px_rgba(41,122,118,0.15)]' 
                            : 'bg-zinc-900/40 border-white/5 hover:bg-zinc-800/60 hover:border-white/10'
                        }`}
                    >
                        {/* Avatar */}
                        <div className="relative size-14 shrink-0">
                            <div className={`size-full rounded-2xl overflow-hidden border-2 bg-zinc-800 flex items-center justify-center ${isSelected ? 'border-primary' : 'border-white/5'} shadow-lg transition-colors`}>
                                {conn.driver?.avatar_url ? (
                                    <img src={conn.driver.avatar_url} className="w-full h-full object-cover" alt="Driver" />
                                ) : (
                                    <span className="material-symbols-outlined text-zinc-500 text-2xl">person</span>
                                )}
                            </div>
                            {/* Online Dot */}
                            <div className="absolute -bottom-1 -right-1 bg-zinc-900 rounded-full p-0.5">
                                <div className="size-3 bg-accent-green rounded-full border-2 border-zinc-900"></div>
                            </div>
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-center mb-1">
                                <h4 className={`text-sm font-bold truncate ${isSelected ? 'text-white' : 'text-zinc-200'}`}>
                                    {conn.driver?.full_name}
                                </h4>
                            </div>

                            {vehicle ? (
                                <>
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="text-xs font-medium text-zinc-400 truncate">
                                            {vehicle.vehicle_make} {vehicle.vehicle_model}
                                        </span>
                                        <span className="text-[9px] font-mono text-zinc-500 bg-white/5 px-1.5 py-0.5 rounded border border-white/5">
                                            {vehicle.plate_number}
                                        </span>
                                    </div>
                                    <div className="flex gap-2">
                                        <span className="flex items-center gap-1 text-[9px] font-bold text-zinc-500 bg-black/20 px-2 py-1 rounded-lg border border-white/5">
                                            <span className="material-symbols-outlined text-[12px]">group</span>
                                            {vehicle.max_pax}
                                        </span>
                                        <span className="flex items-center gap-1 text-[9px] font-bold text-zinc-500 bg-black/20 px-2 py-1 rounded-lg border border-white/5">
                                            <span className="material-symbols-outlined text-[12px]">luggage</span>
                                            {vehicle.max_luggage_large}
                                        </span>
                                    </div>
                                </>
                            ) : (
                                <p className="text-[10px] text-zinc-600 italic mt-1 flex items-center gap-1">
                                    <span className="material-symbols-outlined text-[12px]">no_crash</span>
                                    No vehicle details
                                </p>
                            )}
                        </div>

                        {/* Selection Checkbox */}
                        <div className={`size-6 shrink-0 rounded-full border-2 flex items-center justify-center transition-all ${
                            isSelected
                                ? 'bg-primary border-primary text-white scale-110 shadow-lg'
                                : 'border-zinc-700 text-transparent'
                        }`}>
                            <span className="material-symbols-outlined text-sm font-bold">check</span>
                        </div>
                    </div>
                );
            })}
            
            {filteredDrivers.length === 0 && (
                <div className="py-12 text-center opacity-50">
                    <span className="material-symbols-outlined text-4xl mb-2 text-zinc-600">person_search</span>
                    <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest">No drivers found</p>
                </div>
            )}
        </div>

        {/* Footer Action */}
        <button 
            onClick={handleAssign}
            disabled={!selectedDriverId}
            className="w-full h-14 bg-primary text-white rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 transition-all flex items-center justify-center gap-2 shrink-0 group"
        >
            <span>Confirm Assignment</span>
            <span className="material-symbols-outlined text-lg group-hover:translate-x-1 transition-transform">assignment_return</span>
        </button>

      </div>
    </div>
  );
};

export default AssignDriverModal;
