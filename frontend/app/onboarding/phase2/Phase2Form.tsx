'use client';

import { useForm } from 'react-hook-form';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Heart } from 'lucide-react';
import { apiPost, apiFetchClient } from '@/lib/net/apiFetch.client';
import { toUserMessage } from '@/lib/ui/errorUtils';
import { getErrorMessage } from '@/lib/ui/errorMap';
import {
    Phase2ProfileRequestSchema,
    Phase2ProfileResponseSchema,
    type Phase2ProfileRequest,
    type Phase2ProfileResponse,
} from '@/contracts/profile';

type ValueId = 'deen' | 'family' | 'career' | 'financialStability' | 'lifestyle';
type RankCard = { id: ValueId; label: string; description: string; rank: number };

const DEFAULT: RankCard[] = [
    { id: 'deen', label: 'Deen (Faith)', description: 'Religious commitment and growth', rank: 1 },
    { id: 'family', label: 'Family', description: 'Family bonds and values', rank: 2 },
    { id: 'career', label: 'Career', description: 'Ambition and growth', rank: 3 },
    { id: 'financialStability', label: 'Financial Stability', description: 'Security and responsibility', rank: 4 },
    { id: 'lifestyle', label: 'Lifestyle', description: 'Interests and preferences', rank: 5 },
];

export default function Phase2Page() {
    const [rankings, setRankings] = useState<RankCard[]>(DEFAULT);
    const [dragId, setDragId] = useState<ValueId | null>(null);
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const [name, setName] = useState('');
    const router = useRouter();
    const { handleSubmit } = useForm();

    useEffect(() => {
        (async () => {
            try {
                const r = await apiFetchClient('/api/profile');
                if (r.ok) {
                    const p = await r.json();
                    setName([p.firstName, p.lastName].filter(Boolean).join(' '));
                    // hydrate ranks if present
                    const m: Partial<Record<ValueId, number>> = {
                        deen: p.deenRank, family: p.familyRank, career: p.careerRank,
                        financialStability: p.financialStabilityRank, lifestyle: p.lifestyleRank,
                    };
                    const next = DEFAULT.map(x => ({ ...x, rank: m[x.id] || x.rank })).sort((a,b)=>a.rank-b.rank);
                    setRankings(next);
                }
            } catch {}
        })();
    }, []);

    const onDrop = (targetIndex: number) => {
        if (!dragId) return;
        const i = rankings.findIndex(r => r.id === dragId);
        const copy = [...rankings];
        const [item] = copy.splice(i, 1);
        if (item) copy.splice(targetIndex, 0, item);
        setRankings(copy.map((r, idx) => ({ ...r, rank: idx + 1 })));
        setDragId(null);
    };

    const submit = async () => {
        setBusy(true);
        setErr('');
        try {
            const get = (id: ValueId) =>
                rankings.find(r => r.id === id)?.rank ??
                DEFAULT.find(x => x.id === id)!.rank;
            const body: Phase2ProfileRequest = {
                deenRank: get('deen'),
                familyRank: get('family'),
                careerRank: get('career'),
                financialStabilityRank: get('financialStability'),
                lifestyleRank: get('lifestyle'),
            };

            await apiPost<Phase2ProfileRequest, Phase2ProfileResponse>(
                '/api/profile/phase2',
                body,
                Phase2ProfileResponseSchema
            );

            router.push('/dashboard');
        } catch (err) {
            setErr(toUserMessage(err, getErrorMessage('phase2_save_failed')));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-green-50">
            <div className="container mx-auto px-4 py-8">
                <div className="text-center mb-8">
                    <div className="bg-emerald-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                        <Heart className="h-8 w-8 text-emerald-600" />
                    </div>
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">Complete Your Profile</h1>
                    <p className="text-gray-600">Phase 2: Rank Your Core Values</p>
                    {name && <p className="text-emerald-600 font-medium mt-2">Welcome, {name}</p>}
                </div>

                <form onSubmit={handleSubmit(submit)} className="max-w-2xl mx-auto space-y-4">
                    {rankings.map((v, idx) => (
                        <div
                            key={v.id}
                            draggable
                            onDragStart={() => setDragId(v.id)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => onDrop(idx)}
                            className={`card cursor-move transition ${dragId === v.id ? 'opacity-60' : ''}`}
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 rounded-full bg-emerald-500 text-white grid place-content-center font-semibold">{v.rank}</div>
                                    <div>
                                        <h3 className="font-semibold text-gray-900">{v.label}</h3>
                                        <p className="text-sm text-gray-600">{v.description}</p>
                                    </div>
                                </div>
                                <div className="md:hidden flex flex-col">
                                    <button type="button" disabled={idx===0} onClick={()=>{
                                        if (idx===0) return;
                                        const copy=[...rankings]; 
                                        const current = copy[idx];
                                        const previous = copy[idx-1];
                                        if (current && previous) {
                                            copy[idx-1] = current;
                                            copy[idx] = previous;
                                        }
                                        setRankings(copy.map((r,i)=>({...r,rank:i+1})));
                                    }}>↑</button>
                                    <button type="button" disabled={idx===rankings.length-1} onClick={()=>{
                                        if (idx===rankings.length-1) return;
                                        const copy=[...rankings]; 
                                        const current = copy[idx];
                                        const next = copy[idx+1];
                                        if (current && next) {
                                            copy[idx+1] = current;
                                            copy[idx] = next;
                                        }
                                        setRankings(copy.map((r,i)=>({...r,rank:i+1})));
                                    }}>↓</button>
                                </div>
                            </div>
                        </div>
                    ))}

                    {err && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{err}</div>}

                    <div className="flex justify-center pt-4">
                        <button type="submit" disabled={busy} className="btn-primary px-8 disabled:opacity-50">
                            {busy ? 'Completing…' : 'Complete Profile'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}