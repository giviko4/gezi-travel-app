import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { TransportListing } from '../types';
import { Car, Clock, Settings, Trash2, Users, MoreVertical, Eye, Edit, Plus } from 'lucide-react';
import CreateDriverListingWizard from './CreateDriverListingWizard';

interface DriverListingsViewProps {
    driverId: string;
    onViewListing?: (listing: any) => void;
}

const DriverListingsView: React.FC<DriverListingsViewProps> = ({ driverId, onViewListing }) => {
    const [listings, setListings] = useState<TransportListing[]>([]);
    const [loading, setLoading] = useState(true);
    const [editingListing, setEditingListing] = useState<TransportListing | null>(null);
    const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
    const [listingToDelete, setListingToDelete] = useState<TransportListing | null>(null);

    const fetchListings = async () => {
        const { data, error } = await supabase
            .from('tours')
            .select('id, guide_id, title, description, price, status, max_participants, image, vehicle_type, vehicle_model, vehicle_description, city, region, category, listing_category, cancellation_policy, luggage_quantity, availability_data, tasting_flight')
            .eq('category', 'Transport')
            .eq('guide_id', driverId)
            .limit(50);
        
        if (data) {
            const normalizedData = data.map((item: any) => {
                const backup = item.tasting_flight && typeof item.tasting_flight === 'object' ? item.tasting_flight : {};
                return {
                    ...item,
                    ...backup,
                    id: item.id,
                    vehicle_model: item.vehicle_model || backup.vehicle_model,
                    vehicle_make: backup.vehicle_make || '',
                    description: item.description || backup.description || item.vehicle_description || backup.vehicle_description || ''
                };
            });
            setListings(normalizedData);
            console.log('My Listings Count:', normalizedData.length, { driverId, dataCount: normalizedData.length });
        } else if (error) {
            console.error('Error fetching listings:', error.message);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchListings();
    }, [driverId]);

    if (loading) return <div className="p-6 text-zinc-900 dark:text-white">Loading...</div>;

    return (
        <div className="animate-view-open pb-32 p-6 max-w-xl mx-auto">
            <div className="flex justify-between items-center mb-8">
                <h1 className="text-3xl font-black text-zinc-900 dark:text-white uppercase tracking-tight">My Listings</h1>
                <button 
                    onClick={() => setEditingListing({} as any)} 
                    className="size-12 bg-zinc-900 dark:bg-zinc-50 text-white dark:text-black rounded-full flex items-center justify-center shadow-xl active:scale-95 transition-all"
                >
                    <Plus className="size-6" />
                </button>
            </div>
            <div className="space-y-8">
                {listings.map(listing => (
                    <div key={listing.id} className="bg-white dark:bg-zinc-900/50 border border-zinc-200 dark:border-white/5 rounded-[2.5rem] overflow-hidden shadow-2xl animate-view-open relative group transition-all hover:border-zinc-300 dark:hover:border-white/10">
                        {/* Image Section */}
                        <div className="relative aspect-video w-full overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                            {listing.photos && listing.photos[0] ? (
                                <img 
                                    src={listing.photos[0]} 
                                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" 
                                    alt={listing.vehicle_model} 
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-zinc-700">
                                    <Car className="size-16" />
                                </div>
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
                            
                            {/* Status Badge */}
                            <div className="absolute top-4 right-4 bg-black/40 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                                <span className={`text-[9px] font-black uppercase tracking-widest ${listing.status === 'published' ? 'text-white' : 'text-zinc-500'}`}>
                                    {listing.status || 'DRAFT'}
                                </span>
                            </div>
                        </div>

                        {/* Content Section */}
                        <div className="p-6">
                            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">
                                Transport Listing • #{listing.id.substring(0, 6).toUpperCase()}
                            </p>

                            <h2 className="text-xl font-black text-zinc-900 dark:text-white leading-tight mb-6">{listing.vehicle_model}</h2>

                            {/* Details Grid */}
                            <div className="grid grid-cols-2 gap-y-4 gap-x-6 mb-6">
                                <div className="flex items-start gap-3">
                                    <div className="mt-0.5 text-zinc-900 dark:text-white">
                                        <Car className="size-4" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-0.5">Type</p>
                                        <p className="text-xs font-bold text-zinc-900 dark:text-white">{listing.vehicle_type}</p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <div className="mt-0.5 text-zinc-900 dark:text-white">
                                        <Users className="size-4" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-0.5">Capacity</p>
                                        <p className="text-xs font-bold text-zinc-900 dark:text-white">{listing.capacity_pax} Pax</p>
                                    </div>
                                </div>
                            </div>

                            {/* Action Row */}
                            <div className="flex gap-3 items-center pt-4 border-t border-zinc-200 dark:border-white/5 relative">
                                <div className="flex-1">
                                    <p className="text-[10px] font-black text-zinc-400 dark:text-zinc-600 uppercase tracking-widest">Listing Actions</p>
                                </div>
                                <div className="relative">
                                    <button 
                                        onClick={() => setActiveMenuId(activeMenuId === listing.id ? null : listing.id)}
                                        className="size-12 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-white/10 text-zinc-900 dark:text-white hover:bg-zinc-200 dark:hover:bg-white/5 flex items-center justify-center transition-all"
                                    >
                                        <MoreVertical className="size-5" />
                                    </button>
                                    
                                    {activeMenuId === listing.id && (
                                        <div className="absolute bottom-full right-0 mb-2 w-48 bg-white dark:bg-[#1a1a1c] border border-zinc-200 dark:border-white/10 rounded-2xl shadow-2xl overflow-hidden z-10 animate-view-open">
                                            <button 
                                                onClick={() => {
                                                    onViewListing?.(listing);
                                                    setActiveMenuId(null);
                                                }}
                                                className="w-full px-4 py-3 text-left text-zinc-900 dark:text-white hover:bg-zinc-100 dark:hover:bg-white/5 flex items-center gap-3 transition-all border-b border-zinc-200 dark:border-white/5"
                                            >
                                                <Eye className="size-4" />
                                                <span className="text-sm font-bold">View as Tourist</span>
                                            </button>
                                            <button 
                                                onClick={() => {
                                                    setEditingListing(listing);
                                                    setActiveMenuId(null);
                                                }}
                                                className="w-full px-4 py-3 text-left text-zinc-900 dark:text-white hover:bg-zinc-100 dark:hover:bg-white/5 flex items-center gap-3 transition-all border-b border-zinc-200 dark:border-white/5"
                                            >
                                                <Edit className="size-4" />
                                                <span className="text-sm font-bold">Edit Listing</span>
                                            </button>
                                            <button 
                                                onClick={() => {
                                                    setListingToDelete(listing);
                                                    setActiveMenuId(null);
                                                }}
                                                className="w-full px-4 py-3 text-left text-red-500 hover:bg-red-50 dark:hover:bg-white/5 flex items-center gap-3 transition-all"
                                            >
                                                <Trash2 className="size-4" />
                                                <span className="text-sm font-bold">Delete Listing</span>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {editingListing && (
                <CreateDriverListingWizard 
                    onClose={() => setEditingListing(null)} 
                    onSuccess={() => { setEditingListing(null); fetchListings(); }} 
                    driverId={driverId}
                    existingListing={editingListing}
                />
            )}

            {/* Delete Confirmation Modal */}
            {listingToDelete && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-view-open">
                    <div className="bg-white dark:bg-[#141416] border border-zinc-200 dark:border-white/10 rounded-[2rem] p-8 max-w-md w-full shadow-2xl">
                        <div className="size-16 rounded-full bg-red-500/20 text-red-500 flex items-center justify-center mb-6 mx-auto">
                            <Trash2 className="size-8" />
                        </div>
                        <h3 className="text-2xl font-black text-zinc-900 dark:text-white text-center mb-2">Delete Listing?</h3>
                        <p className="text-zinc-500 dark:text-zinc-400 text-center mb-8">
                            Are you sure you want to delete "{listingToDelete.vehicle_model}"? This action cannot be undone.
                        </p>
                        <div className="flex gap-4">
                            <button 
                                onClick={() => setListingToDelete(null)}
                                className="flex-1 py-4 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white font-bold hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-all"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={async () => {
                                    const { error } = await supabase
                                        .from('tours')
                                        .delete()
                                        .eq('id', listingToDelete.id);
                                    
                                    if (!error) {
                                        fetchListings();
                                        setListingToDelete(null);
                                    } else {
                                        console.error('Error deleting listing:', error.message);
                                    }
                                }}
                                className="flex-1 py-4 rounded-2xl bg-red-500 text-white font-bold hover:bg-red-600 transition-all"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DriverListingsView;
