
import React, { useState } from 'react';
import { supabase } from '../supabase';
import { DriverProfile } from '../types';

interface DriverOnboardingProps {
  userId: string;
  onComplete: () => void;
}

const VEHICLE_TYPES = ['Sedan', 'SUV', 'Minivan', 'Van', 'Sprinter'];

const DriverOnboarding: React.FC<DriverOnboardingProps> = ({ userId, onComplete }) => {
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<Partial<DriverProfile>>({
    vehicle_type: 'Sedan',
    vehicle_make: '',
    vehicle_model: '',
    plate_number: '',
    max_pax: 4,
    max_luggage_large: 2,
    max_luggage_small: 2,
    license_url: '',
  });

  const [licenseFile, setLicenseFile] = useState<File | null>(null);

  const handleNext = () => {
    if (step === 1) {
        if (!formData.vehicle_make || !formData.vehicle_model || !formData.plate_number) {
            alert("Please fill all vehicle details.");
            return;
        }
    }
    setStep(step + 1);
  };

  const handleLicenseUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          setLicenseFile(e.target.files[0]);
      }
  };

  const handleSubmit = async (skipVerification = false) => {
      setIsSubmitting(true);
      try {
          let licenseUrl = '';
          
          // Upload License only if not skipping and file exists
          if (licenseFile && !skipVerification) {
              const fileExt = licenseFile.name.split('.').pop();
              const fileName = `license-${userId}.${fileExt}`;
              const { error: uploadError } = await supabase.storage
                  .from('documents')
                  .upload(fileName, licenseFile, { upsert: true });
              
              if (uploadError) throw uploadError;
              
              const { data } = supabase.storage.from('documents').getPublicUrl(fileName);
              licenseUrl = data.publicUrl;
          }

          // Insert Driver Profile
          const { error } = await supabase.from('driver_profiles').insert({
              id: userId,
              vehicle_type: formData.vehicle_type,
              vehicle_make: formData.vehicle_make,
              vehicle_model: formData.vehicle_model,
              plate_number: formData.plate_number,
              max_pax: formData.max_pax,
              max_luggage_large: formData.max_luggage_large,
              max_luggage_small: formData.max_luggage_small,
              license_url: licenseUrl,
              is_verified: skipVerification, // Auto-verify if skipped
              verification_status: skipVerification ? 'approved' : 'pending',
              is_active: true
          });

          if (error) throw error;

          onComplete(); // Notify parent app to switch view
      } catch (err: any) {
          console.error("Driver onboarding error:", err);
          alert("Error saving details: " + err.message);
      } finally {
          setIsSubmitting(false);
      }
  };

  return (
    <div className="min-h-screen bg-background-dark text-white flex flex-col items-center justify-center p-6 animate-view-open">
        <div className="w-full max-w-sm">
            <header className="mb-10 text-center">
                <div className="size-16 bg-accent-green/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-accent-green/30">
                    <span className="material-symbols-outlined text-3xl text-accent-green">directions_car</span>
                </div>
                <h1 className="text-2xl font-black uppercase tracking-wide mb-2">Driver Setup</h1>
                <p className="text-zinc-500 text-sm">Step {step} of 2</p>
            </header>

            {step === 1 && (
                <div className="space-y-6 animate-view-open">
                    
                    <div className="space-y-2">
                        <label className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest block ml-1">Vehicle Type</label>
                        <div className="flex flex-wrap gap-2">
                            {VEHICLE_TYPES.map(type => (
                                <button
                                    key={type}
                                    onClick={() => setFormData({...formData, vehicle_type: type})}
                                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all ${
                                        formData.vehicle_type === type
                                        ? 'bg-accent-green text-black border-accent-green shadow-lg shadow-accent-green/20'
                                        : 'bg-zinc-800 border-white/5 text-zinc-400 hover:text-white hover:bg-zinc-700'
                                    }`}
                                >
                                    {type}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-4">
                        <h3 className="text-sm font-bold text-zinc-400 uppercase tracking-widest">Details</h3>
                        <input 
                            value={formData.vehicle_make}
                            onChange={e => setFormData({...formData, vehicle_make: e.target.value})}
                            placeholder="Make (e.g. Toyota)"
                            className="input-field"
                        />
                        <input 
                            value={formData.vehicle_model}
                            onChange={e => setFormData({...formData, vehicle_model: e.target.value})}
                            placeholder="Model (e.g. Prius)"
                            className="input-field"
                        />
                        <input 
                            value={formData.plate_number}
                            onChange={e => setFormData({...formData, plate_number: e.target.value})}
                            placeholder="License Plate (e.g. AA-123-BB)"
                            className="input-field uppercase"
                        />
                    </div>

                    <div className="space-y-4">
                        <h3 className="text-sm font-bold text-zinc-400 uppercase tracking-widest">Capacity</h3>
                        <div className="flex gap-4">
                            <div className="flex-1">
                                <label className="text-[10px] text-zinc-500 font-bold mb-1 block">Passengers</label>
                                <input 
                                    type="number"
                                    value={formData.max_pax}
                                    onChange={e => setFormData({...formData, max_pax: parseInt(e.target.value)})}
                                    className="input-field"
                                />
                            </div>
                            <div className="flex-1">
                                <label className="text-[10px] text-zinc-500 font-bold mb-1 block">Large Bags</label>
                                <input 
                                    type="number"
                                    value={formData.max_luggage_large}
                                    onChange={e => setFormData({...formData, max_luggage_large: parseInt(e.target.value)})}
                                    className="input-field"
                                />
                            </div>
                        </div>
                    </div>

                    <button 
                        onClick={handleNext}
                        className="w-full h-14 bg-white text-black rounded-2xl font-black uppercase tracking-widest shadow-lg mt-6 active:scale-95 transition-all"
                    >
                        Next
                    </button>
                </div>
            )}

            {step === 2 && (
                <div className="space-y-6 animate-view-open">
                    <div className="space-y-4">
                        <h3 className="text-sm font-bold text-zinc-400 uppercase tracking-widest">Verification</h3>
                        <p className="text-xs text-zinc-500 leading-relaxed">
                            Upload a clear photo of your driver's license. Your account will be pending approval.
                        </p>
                        
                        <div className="relative h-48 w-full border-2 border-dashed border-zinc-700 rounded-3xl flex flex-col items-center justify-center bg-zinc-900 group hover:border-accent-green/50 transition-colors">
                            <input 
                                type="file" 
                                accept="image/*"
                                onChange={handleLicenseUpload}
                                className="absolute inset-0 opacity-0 cursor-pointer"
                            />
                            {licenseFile ? (
                                <div className="text-center">
                                    <span className="material-symbols-outlined text-4xl text-accent-green mb-2">check_circle</span>
                                    <p className="text-xs font-bold text-white">{licenseFile.name}</p>
                                </div>
                            ) : (
                                <div className="text-center">
                                    <span className="material-symbols-outlined text-4xl text-zinc-600 mb-2 group-hover:text-accent-green transition-colors">upload_file</span>
                                    <p className="text-xs font-bold text-zinc-500">Tap to upload License</p>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-col gap-3 mt-8">
                        <div className="flex gap-3">
                            <button 
                                onClick={() => setStep(1)}
                                className="flex-1 h-14 bg-zinc-800 text-zinc-400 rounded-2xl font-black uppercase tracking-widest"
                            >
                                Back
                            </button>
                            <button 
                                onClick={() => handleSubmit(false)}
                                disabled={isSubmitting || !licenseFile}
                                className="flex-[2] h-14 bg-accent-green text-black rounded-2xl font-black uppercase tracking-widest shadow-lg shadow-accent-green/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {isSubmitting ? 'Submitting...' : 'Finish Setup'}
                            </button>
                        </div>
                        
                        {/* Skip Button */}
                        <button 
                            onClick={() => handleSubmit(true)}
                            disabled={isSubmitting}
                            className="text-center text-[10px] font-bold text-zinc-600 uppercase tracking-widest hover:text-white transition-colors py-2 border border-dashed border-zinc-700 rounded-xl"
                        >
                            Skip Verification (Test Mode)
                        </button>
                    </div>
                </div>
            )}
        </div>
    </div>
  );
};

export default DriverOnboarding;
