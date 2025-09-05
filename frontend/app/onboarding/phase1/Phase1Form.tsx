'use client';

import { useState, useEffect, useId } from 'react';
import { useRouter } from 'next/navigation';
import { apiPost, apiFetchClient } from '@/lib/net/apiFetch.client';
import {
    Phase1ProfileRequestSchema,
    Phase1ProfileResponseSchema,
    type Phase1ProfileRequest,
    type Phase1ProfileResponse,
} from '@/contracts/profile';
import { getErrorMessage } from '@/lib/ui/errorMap';
import { toUserMessage } from '@/lib/ui/errorUtils';
import { User, MapPin, BookOpen, Heart, Home, Baby } from 'lucide-react';
import { IslamicBackground } from '@/components/ui/IslamicPatterns';

export default function Phase1Form() {
    const [form, setForm] = useState({
        firstName: '',
        lastName: '',
        age: '',
        city: '',
        gender: '',
        bio: '',
        willingToRelocate: '',
        prayerFrequency: '',
        hijabView: '',
        educationLevel: '',
        smokingView: '',
        hasChildren: '',
        wantsChildren: '',
    });
    const [pool, setPool] = useState('');
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const router = useRouter();

    useEffect(() => {
        const abortController = new AbortController();
        
        (async () => {
            try {
                const r = await apiFetchClient('/api/community/my-pool', {
                    signal: abortController.signal
                });
                if (r.ok) {
                    const j = await r.json();
                    setPool(j?.name || '');
                }
            } catch (error: any) {
                // Only log non-abort errors
                if (error?.name !== 'AbortError') {
                    console.warn('Failed to fetch community pool:', error);
                }
            }
        })();
        
        return () => abortController.abort();
    }, []);

    const update = (k: string, v: string) => {
        setForm((s) => ({ ...s, [k]: v }));
        // Clear field error when user starts typing
        if (fieldErrors[k]) {
            setFieldErrors(prev => ({ ...prev, [k]: '' }));
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        // Allow Escape to clear errors
        if (e.key === 'Escape' && err) {
            setErr('');
        }
    };

    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        setErr('');

        try {
            const payload: Phase1ProfileRequest = {
                firstName: form.firstName.trim(),
                lastName: form.lastName.trim(),
                age: parseInt(form.age, 10),
                city: form.city.trim(),
                gender: form.gender as 'male' | 'female',
                bio: form.bio || undefined,
                willingToRelocate: form.willingToRelocate as 'yes' | 'no' | 'maybe',
                prayerFrequency: form.prayerFrequency as any,
                hijabView: form.hijabView as any,
                educationLevel: form.educationLevel as any,
                smokingView: form.smokingView as any,
                hasChildren: form.hasChildren === 'true',
                wantsChildren: form.wantsChildren === 'true',
            };

            const valid = Phase1ProfileRequestSchema.safeParse(payload);
            if (!valid.success) {
                // Map validation errors to specific fields if possible
                const newFieldErrors: Record<string, string> = {};
                valid.error.errors.forEach(err => {
                    const fieldName = err.path[0];
                    if (fieldName) {
                        newFieldErrors[fieldName as string] = err.message;
                    }
                });
                
                if (Object.keys(newFieldErrors).length > 0) {
                    setFieldErrors(newFieldErrors);
                } else {
                    setErr(getErrorMessage('invalid_input'));
                }
                setBusy(false);
                return;
            }

            const res = await apiPost<Phase1ProfileRequest, Phase1ProfileResponse>(
                '/api/profile/phase1',
                payload,
                Phase1ProfileResponseSchema
            );

            if (res.message) {
                setErr(getErrorMessage('phase1_save_failed'));
                setBusy(false);
                return;
            }

            router.push('/onboarding/phase2');
        } catch (err) {
            setErr(toUserMessage(err, getErrorMessage('server_error')));
        } finally {
            setBusy(false);
        }
    };

    return (
        <IslamicBackground pattern="arabesque" className="min-h-screen">
            <div className="min-h-screen container mx-auto px-4 py-8">
                {/* Clean minimal header */}
                <div className="text-center mb-8">
                    <div className="bg-emerald-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                        <User className="h-8 w-8 text-emerald-600" />
                    </div>
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">Create Your Profile</h1>
                    <p className="text-gray-600">Phase 1: Basic Information & Core Values</p>
                    {pool && <p className="text-emerald-600 font-medium mt-2">Community: {pool}</p>}
                </div>

                <form onSubmit={onSubmit} className="max-w-2xl mx-auto space-y-8" aria-describedby={err ? 'form-error' : undefined} onKeyDown={handleKeyDown}>
                    {/* Basic */}
                    <div className="card">
                        <h2 className="text-xl font-semibold text-gray-900 mb-6 flex items-center" role="heading" aria-level={2}>
                            <User className="h-5 w-5 mr-2 text-emerald-600" /> Basic Information
                        </h2>
                        <div className="grid md:grid-cols-2 gap-6">
                            <Input label="First Name *" value={form.firstName} onChange={(v) => update('firstName', v)} error={fieldErrors.firstName} />
                            <Input label="Last Name *" value={form.lastName} onChange={(v) => update('lastName', v)} error={fieldErrors.lastName} />
                            <Input label="Age *" type="number" value={form.age} onChange={(v) => update('age', v)} min={18} max={100} error={fieldErrors.age} />
                            <Select
                                label="Gender *"
                                value={form.gender}
                                onChange={(v) => update('gender', v)}
                                options={[['', 'Select gender'], ['male', 'Male'], ['female', 'Female']]}
                                error={fieldErrors.gender}
                            />
                            <div className="md:col-span-2">
                                <Input label={<><MapPin className="inline h-4 w-4 mr-1" />City *</>} value={form.city} onChange={(v) => update('city', v)} error={fieldErrors.city} />
                            </div>
                            <div className="md:col-span-2">
                                <Textarea label="Brief Introduction" value={form.bio} onChange={(v) => update('bio', v)} rows={3} />
                            </div>
                        </div>
                    </div>

                    {/* Core */}
                    <div className="card">
                        <h2 className="text-xl font-semibold text-gray-900 mb-6 flex items-center" role="heading" aria-level={2}>
                            <Heart className="h-5 w-5 mr-2 text-emerald-600" /> Core Values & Preferences
                        </h2>
                        <div className="space-y-6">
                            <Select
                                label="Willing to Relocate? *"
                                value={form.willingToRelocate}
                                onChange={(v) => update('willingToRelocate', v)}
                                options={[['', 'Select preference'], ['yes', 'Yes, anywhere'], ['maybe', 'Within my country'], ['no', 'No, I cannot relocate']]}
                            />
                            <Select
                                label="Prayer Frequency *"
                                value={form.prayerFrequency}
                                onChange={(v) => update('prayerFrequency', v)}
                                options={[['', 'Select frequency'], ['5_times','5 times daily'], ['4_times','Regularly'], ['3_times','Sometimes'], ['irregular','Rarely']]}
                            />
                            <Select
                                label="View on Hijab *"
                                value={form.hijabView}
                                onChange={(v) => update('hijabView', v)}
                                options={[['', 'Select view'], ['required','Obligatory'], ['preferred','Recommended'], ['optional','Personal choice'], ['not_required','Unimportant']]}
                            />
                            <Select
                                label={<><BookOpen className="inline h-4 w-4 mr-1" />Education Level *</>}
                                value={form.educationLevel}
                                onChange={(v) => update('educationLevel', v)}
                                options={[
                                    ['', 'Select education level'],
                                    ['high_school','High School'],
                                    ['bachelors',"Bachelor's Degree"],
                                    ['masters',"Master's Degree"],
                                    ['phd','PhD'],
                                    ['trade_school','Vocational Training'],
                                    ['some_college','Other'],
                                ]}
                            />
                            <Select
                                label="View on Smoking *"
                                value={form.smokingView}
                                onChange={(v) => update('smokingView', v)}
                                options={[
                                    ['', 'Select view'],
                                    ['never','Never acceptable'],
                                    ['socially','Socially acceptable'],
                                    ['regularly','No preference'],
                                    ['rarely','No strong preference'],
                                ]}
                            />
                            <div className="grid md:grid-cols-2 gap-6">
                                <Select
                                    label={<><Baby className="inline h-4 w-4 mr-1" />Do you have children? *</>}
                                    value={form.hasChildren}
                                    onChange={(v) => update('hasChildren', v)}
                                    options={[['', 'Select option'], ['true','Yes'], ['false','No']]}
                                />
                                <Select
                                    label={<><Home className="inline h-4 w-4 mr-1" />Do you want children? *</>}
                                    value={form.wantsChildren}
                                    onChange={(v) => update('wantsChildren', v)}
                                    options={[['', 'Select option'], ['true','Yes'], ['false','No']]}
                                />
                            </div>
                        </div>
                    </div>

                    {err && (
                        <div 
                            id="form-error"
                            className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm"
                            role="alert"
                            aria-live="polite"
                            aria-atomic="true"
                        >
                            {err}
                        </div>
                    )}

                    <div className="flex justify-center">
                        <button type="submit" disabled={busy} className="btn-primary px-8 disabled:opacity-50 flex items-center gap-2">
                            {busy && (
                                <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                            )}
                            {busy ? 'Saving Profile…' : 'Continue to Value Rankings'}
                        </button>
                    </div>
                </form>
            </div>
        </IslamicBackground>
    );
}

/* small presentational inputs */
function Input({
                   label, value, onChange, type = 'text', min, max, error,
               }: { label: React.ReactNode; value: string; onChange: (v: string) => void; type?: string; min?: number; max?: number; error?: string }) {
    const id = useId();
    const errorId = `${id}-error`;
    const hasError = !!error;
    
    return (
        <div>
            <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
            <input 
                id={id} 
                className={`input-field ${hasError ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : ''}`.trim()}
                type={type} 
                value={value} 
                onChange={(e) => onChange(e.target.value)} 
                min={min} 
                max={max}
                aria-invalid={hasError}
                aria-describedby={hasError ? errorId : undefined}
                required={label?.toString().includes('*')}
            />
            {hasError && (
                <p id={errorId} className="mt-1 text-sm text-red-600" role="alert">
                    {error}
                </p>
            )}
        </div>
    );
}
function Textarea({ label, value, onChange, rows = 3 }: { label: React.ReactNode; value: string; onChange: (v: string) => void; rows?: number }) {
    const id = useId();
    return (
        <div>
            <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
            <textarea 
                id={id} 
                className="input-field resize-none" 
                rows={rows} 
                value={value} 
                onChange={(e) => onChange(e.target.value)}
                aria-invalid={false}
            />
        </div>
    );
}
function Select({
                    label, value, onChange, options, error,
                }: { label: React.ReactNode; value: string; onChange: (v: string) => void; options: [string, string][]; error?: string }) {
    const id = useId();
    const errorId = `${id}-error`;
    const hasError = !!error;
    const isRequired = label?.toString().includes('*');
    
    return (
        <div>
            <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
            <select 
                id={id} 
                className={`input-field ${hasError ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : ''}`.trim()}
                value={value} 
                onChange={(e) => onChange(e.target.value)}
                aria-invalid={hasError || (!value && isRequired)}
                aria-describedby={hasError ? errorId : undefined}
                required={isRequired}
            >
                {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
            {hasError && (
                <p id={errorId} className="mt-1 text-sm text-red-600" role="alert">
                    {error}
                </p>
            )}
        </div>
    );
}