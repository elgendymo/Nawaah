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
        <IslamicBackground pattern="arabesque" className="min-h-screen">
            <div className="bg-gradient-to-br from-emerald-50 via-white to-sage-50 min-h-screen">
            <div className="container mx-auto px-4 py-8">
                {/* Clean minimal header */}
                <div className="text-center mb-8">
                    <div className="bg-emerald-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                        <User className="h-8 w-8 text-emerald-600" />
                    </div>
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">Create Your Profile</h1>
                    <p className="text-gray-600">Phase 1: Basic Information & Core Values</p>
                    {pool && <p className="text-emerald-600 font-medium mt-2">Community: {pool}</p>}
                </div>

                <form onSubmit={onSubmit} className="max-w-2xl mx-auto space-y-8">
                    {/* Basic */}
                    <div className="card">
                        <h2 className="text-xl font-semibold text-gray-900 mb-6 flex items-center">
                            <User className="h-5 w-5 mr-2 text-emerald-600" /> Basic Information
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
                    </div>

                    {/* Core */}
                    <div className="card">
                        <h2 className="text-xl font-semibold text-gray-900 mb-6 flex items-center">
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

                    {err && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{err}</div>}

                    <div className="flex justify-center">
                        <button type="submit" disabled={busy} className="btn-primary px-8 disabled:opacity-50">
                            {busy ? 'Saving…' : 'Continue to Value Rankings'}
                        </button>
                    </div>
                </form>
            </div>
            </div>
        </IslamicBackground>
    );
}

/* small presentational inputs */
function Input({
                   label, value, onChange, type = 'text', min, max,
               }: { label: React.ReactNode; value: string; onChange: (v: string) => void; type?: string; min?: number; max?: number }) {
    const id = `input-${Math.random().toString(36).substr(2, 9)}`;
    return (
        <div>
            <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
            <input id={id} className="input-field" type={type} value={value} onChange={(e) => onChange(e.target.value)} min={min} max={max} />
        </div>
    );
}
function Textarea({ label, value, onChange, rows = 3 }: { label: React.ReactNode; value: string; onChange: (v: string) => void; rows?: number }) {
    const id = `textarea-${Math.random().toString(36).substr(2, 9)}`;
    return (
        <div>
            <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
            <textarea id={id} className="input-field resize-none" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
        </div>
    );
}
function Select({
                    label, value, onChange, options,
                }: { label: React.ReactNode; value: string; onChange: (v: string) => void; options: [string, string][] }) {
    const id = `select-${Math.random().toString(36).substr(2, 9)}`;
    return (
        <div>
            <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
            <select id={id} className="input-field" value={value} onChange={(e) => onChange(e.target.value)}>
                {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
        </div>
    );
}