'use client';

import { useForm } from 'react-hook-form';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Heart, GripVertical } from 'lucide-react';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { getErrorMessage } from '@/lib/ui/errorMap';
import { toUserMessage } from '@/lib/ui/errorUtils';

type ValueId = 'deen' | 'family' | 'career' | 'financialStability' | 'lifestyle';
type RankCard = { id: ValueId; label: string; description: string; rank: number };

const DEFAULT: RankCard[] = [
    { id: 'deen', label: 'Deen (Faith)', description: 'Religious commitment and spiritual growth', rank: 1 },
    { id: 'family', label: 'Family', description: 'Family bonds, values, and relationships', rank: 2 },
    { id: 'career', label: 'Career', description: 'Professional ambitions and achievements', rank: 3 },
    { id: 'financialStability', label: 'Financial Stability', description: 'Economic security and responsibility', rank: 4 },
    { id: 'lifestyle', label: 'Lifestyle', description: 'Personal interests and life preferences', rank: 5 },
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
            const get = (id: ValueId) => rankings.find(r => r.id === id)?.rank ?? DEFAULT.find(x=>x.id===id)!.rank;
            const body = {
                deenRank: get('deen'),
                familyRank: get('family'),
                careerRank: get('career'),
                financialStabilityRank: get('financialStability'),
                lifestyleRank: get('lifestyle'),
            };

            const r = await apiFetchClient('/api/profile/phase2', { method: 'POST', body });
            if (!r.ok) {
                const j = await r.json().catch(() => ({}));
                throw new Error(j?.message || 'phase2_save_failed');
            }
            router.push('/dashboard');
        } catch (err) {
            setErr(toUserMessage(err, getErrorMessage('phase2_save_failed')));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-sage-50">
            <div className="container mx-auto px-4 py-8">
                <div className="text-center mb-8">
                    <div className="bg-emerald-100 p-3 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                        <Heart className="h-8 w-8 text-emerald-600" />
                    </div>
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">
                        Complete Your Profile
                    </h1>
                    <p className="text-lg text-gray-600 mb-2">Phase 2: Rank Your Core Values</p>
                    <p className="text-emerald-600 font-medium mb-4">Drag to reorder by importance</p>
                    {name && <p className="text-emerald-600 font-medium mt-2">Welcome back, {name.split(' ')[0]}</p>}
                </div>

                <form onSubmit={handleSubmit(submit)} className="max-w-3xl mx-auto space-y-6">
                    <div className="card text-center">
                        <div className="flex items-center justify-center gap-2 mb-3">
                            <GripVertical className="h-5 w-5 text-emerald-600" />
                            <span className="font-medium text-gray-700">Drag & Drop</span>
                            <GripVertical className="h-5 w-5 text-emerald-600" />
                        </div>
                        <p className="text-sm text-gray-600">Arrange these values in order of importance to you. The most important should be at the top.</p>
                    </div>

                    <div className="space-y-4">
                        {rankings.map((v, idx) => (
                            <div
                                key={v.id}
                                className={`card cursor-move transition-all duration-200 ${
                                    dragId === v.id ? 'opacity-60 scale-105 shadow-glow' : 'hover:shadow-glow'
                                }`}
                                draggable
                                onDragStart={() => setDragId(v.id)}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={() => onDrop(idx)}
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className="relative">
                                            <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${
                                                v.rank === 1 ? 'bg-emerald-100 text-emerald-600' :
                                                v.rank === 2 ? 'bg-emerald-100 text-emerald-600' :
                                                v.rank === 3 ? 'bg-gray-100 text-gray-600' :
                                                'bg-gray-100 text-gray-600'
                                            }`}>
                                                {v.rank}
                                            </div>
                                        </div>
                                        <div className="flex-1">
                                            <h3 className="font-semibold text-gray-900 text-lg flex items-center gap-2">
                                                {v.label}
                                                <GripVertical className="h-4 w-4 text-gray-400 opacity-50" />
                                            </h3>
                                            <p className="text-sm text-gray-600 mt-1">{v.description}</p>
                                        </div>
                                    </div>
                                    <div className="md:hidden flex flex-col gap-1">
                                        <button
                                            type="button" 
                                            className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30"
                                            disabled={idx===0} 
                                            onClick={()=>{
                                                if (idx===0) return;
                                                const copy=[...rankings]; 
                                                const current = copy[idx];
                                                const previous = copy[idx-1];
                                                if (current && previous) {
                                                    copy[idx-1] = current;
                                                    copy[idx] = previous;
                                                }
                                                setRankings(copy.map((r,i)=>({...r,rank:i+1})));
                                            }}
                                        >
                                            ↑
                                        </button>
                                        <button
                                            type="button" 
                                            className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30"
                                            disabled={idx===rankings.length-1} 
                                            onClick={()=>{
                                                if (idx===rankings.length-1) return;
                                                const copy=[...rankings]; 
                                                const current = copy[idx];
                                                const next = copy[idx+1];
                                                if (current && next) {
                                                    copy[idx+1] = current;
                                                    copy[idx] = next;
                                                }
                                                setRankings(copy.map((r,i)=>({...r,rank:i+1})));
                                            }}
                                        >
                                            ↓
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {err && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{err}</div>}

                    <div className="flex justify-center pt-6">
                        <button type="submit" disabled={busy} className="btn-primary px-8 disabled:opacity-50">
                            {busy ? 'Completing Profile...' : 'Complete Profile & Find Matches'}
                        </button>
                    </div>
                </form>

                <div className="flex justify-center mt-8">
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-emerald-500 rounded-full"></div>
                        <div className="w-8 h-1 bg-emerald-500 rounded"></div>
                        <div className="w-3 h-3 bg-emerald-500 rounded-full"></div>
                        <div className="text-sm text-emerald-600 font-medium ml-2">Step 2 of 2</div>
                    </div>
                </div>
            </div>
        </div>
    );
}