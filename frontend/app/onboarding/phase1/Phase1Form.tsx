'use client';

import { useState, useEffect } from 'react';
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
import { User, MapPin, BookOpen, Heart, Home, Baby, Sparkles } from 'lucide-react';
import { IslamicCard } from '@/components/ui/IslamicCard';
import { IslamicButton } from '@/components/ui/IslamicButton';
import { getIslamicGreeting } from '@/lib/utils';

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
    const router = useRouter();

    useEffect(() => {
        (async () => {
            try {
                const r = await apiFetchClient('/api/community/my-pool');
                if (r.ok) {
                    const j = await r.json();
                    setPool(j?.name || '');
                }
            } catch {}
        })();
    }, []);

    const update = (k: string, v: string) => setForm((s) => ({ ...s, [k]: v }));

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
                setErr(getErrorMessage('invalid_input'));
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
        <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-gold-50/30 bg-islamic-pattern">
            <div className="container mx-auto px-4 py-8">
                {/* Header with Islamic greeting */}
                <div className="text-center mb-8 animate-fade-in">
                    <div className="relative mb-6">
                        <div className="bg-gradient-to-br from-emerald-100 to-emerald-50 p-4 rounded-2xl w-20 h-20 mx-auto mb-4 flex items-center justify-center shadow-islamic-md hover-lift">
                            <User className="h-10 w-10 text-emerald-600 animate-breathing" />
                            <Sparkles className="absolute -top-1 -right-1 h-6 w-6 text-gold-500 animate-pulse-soft" />
                        </div>
                    </div>
                    <h1 className="font-heading text-4xl font-bold text-gradient-islamic mb-3">
                        Create Your Profile
                    </h1>
                    <p className="text-lg text-gray-600 mb-2">{getIslamicGreeting()}</p>
                    <p className="text-emerald-600 font-medium">Phase 1: Basic Information & Core Values</p>
                    {pool && (
                        <div className="mt-4 inline-flex items-center gap-2 bg-emerald-50 px-4 py-2 rounded-full border border-emerald-200">
                            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse-soft"></div>
                            <span className="text-emerald-700 font-medium">Community: {pool}</span>
                        </div>
                    )}
                </div>

                <form onSubmit={onSubmit} className="max-w-2xl mx-auto space-y-8">
                    {/* Basic Information Card */}
                    <IslamicCard variant="gradient" pattern="subtle" className="animate-slide-up">
                        <h2 className="text-2xl font-semibold text-gray-900 mb-6 flex items-center">
                            <div className="bg-emerald-100 p-2 rounded-xl mr-3">
                                <User className="h-6 w-6 text-emerald-600" />
                            </div>
                            Basic Information
                        </h2>
                        <div className="grid md:grid-cols-2 gap-6">
                            <Input label="First Name *" value={form.firstName} onChange={(v) => update('firstName', v)} />
                            <Input label="Last Name *" value={form.lastName} onChange={(v) => update('lastName', v)} />
                            <Input label="Age *" type="number" value={form.age} onChange={(v) => update('age', v)} min={18} max={100} />
                            <Select
                                label="Gender *"
                                value={form.gender}
                                onChange={(v) => update('gender', v)}
                                options={[['', 'Select gender'], ['male', 'Male'], ['female', 'Female']]}
                            />
                            <div className="md:col-span-2">
                                <Input label={<><MapPin className="inline h-4 w-4 mr-1" />City *</>} value={form.city} onChange={(v) => update('city', v)} />
                            </div>
                            <div className="md:col-span-2">
                                <Textarea label="Brief Introduction" value={form.bio} onChange={(v) => update('bio', v)} rows={3} />
                            </div>
                        </div>
                    </IslamicCard>

                    {/* Core Values Card */}
                    <IslamicCard variant="elevated" pattern="arabesque" className="animate-slide-up" style={{animationDelay: '0.1s'}}>
                        <h2 className="text-2xl font-semibold text-gray-900 mb-6 flex items-center">
                            <div className="bg-rose-100 p-2 rounded-xl mr-3">
                                <Heart className="h-6 w-6 text-rose-600 animate-breathing" />
                            </div>
                            Core Values & Preferences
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
                    </IslamicCard>

                    {err && (
                        <IslamicCard variant="bordered" className="border-red-200 bg-red-50 animate-scale-in">
                            <div className="flex items-center gap-3">
                                <div className="bg-red-100 p-2 rounded-lg">
                                    <svg className="h-5 w-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L4.268 18.5c-.77.833.192 2.5 1.732 2.5z" />
                                    </svg>
                                </div>
                                <div className="flex-1">
                                    <h4 className="font-medium text-red-800">Please check the following:</h4>
                                    <p className="text-red-700 text-sm mt-1">{err}</p>
                                </div>
                            </div>
                        </IslamicCard>
                    )}

                    <div className="flex justify-center pt-4">
                        <IslamicButton
                            type="submit"
                            disabled={busy}
                            isLoading={busy}
                            loadingText="Saving your profile..."
                            variant="primary"
                            size="lg"
                            pattern
                            rightIcon={<Sparkles className="h-5 w-5" />}
                            className="px-12 animate-fade-in"
                        >
                            Continue to Value Rankings
                        </IslamicButton>
                    </div>
                </form>
            </div>
        </div>
    );
}

/* Enhanced input components with Islamic styling */
function Input({
                   label, value, onChange, type = 'text', min, max,
               }: { label: React.ReactNode; value: string; onChange: (v: string) => void; type?: string; min?: number; max?: number }) {
    const id = `input-${Math.random().toString(36).substr(2, 9)}`;
    return (
        <div className="space-y-2">
            <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-1">
                {label}
            </label>
            <input 
                id={id} 
                className="w-full px-4 py-3 border border-gray-200 rounded-xl bg-white/50 backdrop-blur-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-300 hover:border-emerald-300" 
                type={type} 
                value={value} 
                onChange={(e) => onChange(e.target.value)} 
                min={min} 
                max={max} 
            />
        </div>
    );
}
function Textarea({ label, value, onChange, rows = 3 }: { label: React.ReactNode; value: string; onChange: (v: string) => void; rows?: number }) {
    const id = `textarea-${Math.random().toString(36).substr(2, 9)}`;
    return (
        <div className="space-y-2">
            <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
            <textarea 
                id={id} 
                className="w-full px-4 py-3 border border-gray-200 rounded-xl bg-white/50 backdrop-blur-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-300 hover:border-emerald-300 resize-none" 
                rows={rows} 
                value={value} 
                onChange={(e) => onChange(e.target.value)} 
                placeholder="Tell us about yourself..." 
            />
        </div>
    );
}
function Select({
                    label, value, onChange, options,
                }: { label: React.ReactNode; value: string; onChange: (v: string) => void; options: [string, string][] }) {
    const id = `select-${Math.random().toString(36).substr(2, 9)}`;
    return (
        <div className="space-y-2">
            <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-1">
                {label}
            </label>
            <select 
                id={id} 
                className="w-full px-4 py-3 border border-gray-200 rounded-xl bg-white/50 backdrop-blur-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-300 hover:border-emerald-300 appearance-none cursor-pointer"
                value={value} 
                onChange={(e) => onChange(e.target.value)}
                style={{
                    backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`,
                    backgroundPosition: 'right 0.5rem center',
                    backgroundRepeat: 'no-repeat',
                    backgroundSize: '1.5em 1.5em'
                }}
            >
                {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
        </div>
    );
}