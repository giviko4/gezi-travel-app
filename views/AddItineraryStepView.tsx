import React, { useState } from 'react';
import { uploadImageToStorage } from '../services/imageUtils';

interface AddItineraryStepViewProps {
    onSave: (step: { time: string; title: string; description: string; image: string }) => void;
    onCancel: () => void;
}

const AddItineraryStepView: React.FC<AddItineraryStepViewProps> = ({ onSave, onCancel }) => {
    const [title, setTitle] = useState('');
    const [time, setTime] = useState('');
    const [duration, setDuration] = useState('');
    const [description, setDescription] = useState('');
    const [image, setImage] = useState('');

    const handleSave = () => {
        onSave({
            time: `${time} - ${duration} mins`,
            title,
            description,
            image
        });
    };

    return (
        <div className="bg-zinc-950 min-h-screen text-white p-6">
            <h1 className="text-2xl font-black mb-8">New Itinerary Step</h1>
            
            <div className="space-y-6">
                <div>
                    <label className="block text-xs font-bold text-zinc-500 uppercase mb-2">Activity Title</label>
                    <input value={title} onChange={e => setTitle(e.target.value)} className="w-full bg-zinc-900 border border-white/10 rounded-xl p-4" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-bold text-zinc-500 uppercase mb-2">Start Time</label>
                        <input value={time} onChange={e => setTime(e.target.value)} className="w-full bg-zinc-900 border border-white/10 rounded-xl p-4" />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-zinc-500 uppercase mb-2">Duration (mins)</label>
                        <input value={duration} onChange={e => setDuration(e.target.value)} className="w-full bg-zinc-900 border border-white/10 rounded-xl p-4" />
                    </div>
                </div>
                <div>
                    <label className="block text-xs font-bold text-zinc-500 uppercase mb-2">Description</label>
                    <textarea value={description} onChange={e => setDescription(e.target.value)} className="w-full bg-zinc-900 border border-white/10 rounded-xl p-4 h-32" />
                </div>
                <div>
                    <label className="block text-xs font-bold text-zinc-500 uppercase mb-2">Step Image Upload</label>
                    <input type="file" accept="image/*" onChange={async e => {
                        const file = e.target.files?.[0];
                        if (file) {
                            const uploadedUrl = await uploadImageToStorage(file, 'itinerary', undefined, 1000, 0.75);
                            setImage(uploadedUrl);
                        }
                    }} className="w-full bg-zinc-900 border border-white/10 rounded-xl p-4" />
                </div>
                
                <div className="flex gap-4 pt-6">
                    <button onClick={onCancel} className="flex-1 py-4 rounded-xl bg-zinc-800 font-bold">Cancel</button>
                    <button onClick={handleSave} className="flex-1 py-4 rounded-xl bg-[#14b8a6] font-bold text-white">Save Step</button>
                </div>
            </div>
        </div>
    );
};

export default AddItineraryStepView;
