'use client';

import { useForm } from 'react-hook-form';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Heart, Star, Sparkles, GripVertical } from 'lucide-react';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { getErrorMessage } from '@/lib/ui/errorMap';
import { toUserMessage } from '@/lib/ui/errorUtils';
import { IslamicCard } from '@/components/ui/IslamicCard';
import { IslamicButton } from '@/components/ui/IslamicButton';
import { getInitials } from '@/lib/utils';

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
        <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-gold-50/30 bg-islamic-pattern">
            <div className="container mx-auto px-4 py-8">
                {/* Enhanced header with Islamic greeting */}
                <div className="text-center mb-8 animate-fade-in">
                    <div className="relative mb-6">
                        <div className="bg-gradient-to-br from-rose-100 to-rose-50 p-4 rounded-2xl w-20 h-20 mx-auto mb-4 flex items-center justify-center shadow-islamic-md hover-lift">
                            <Heart className="h-10 w-10 text-rose-600 animate-breathing" />
                            <Star className="absolute -top-1 -right-1 h-6 w-6 text-gold-500 animate-pulse-soft" />
                        </div>
                    </div>
                    <h1 className="font-heading text-4xl font-bold text-gradient-islamic mb-3">
                        Complete Your Profile
                    </h1>
                    <p className="text-lg text-gray-600 mb-2">Phase 2: Rank Your Core Values</p>
                    <p className="text-emerald-600 font-medium mb-4">Drag to reorder by importance</p>
                    {name && (
                        <div className="inline-flex items-center gap-2 bg-emerald-50 px-4 py-2 rounded-full border border-emerald-200">
                            <div className="w-8 h-8 bg-emerald-500 text-white rounded-full flex items-center justify-center text-sm font-semibold">
                                {getInitials(name)}
                            </div>
                            <span className="text-emerald-700 font-medium">Welcome back, {name.split(' ')[0]}</span>
                        </div>
                    )}
                </div>

                <form onSubmit={handleSubmit(submit)} className="max-w-3xl mx-auto space-y-6">
                    {/* Instructions card */}
                    <IslamicCard variant="bordered" pattern="subtle" className="animate-slide-up text-center">
                        <div className="flex items-center justify-center gap-2 mb-3">
                            <GripVertical className="h-5 w-5 text-emerald-600" />
                            <span className="font-medium text-gray-700">Drag & Drop</span>
                            <GripVertical className="h-5 w-5 text-emerald-600" />
                        </div>
                        <p className="text-sm text-gray-600">Arrange these values in order of importance to you. The most important should be at the top.</p>
                    </IslamicCard>

                    <div className="space-y-4">
                        {rankings.map((v, idx) => (
                            <IslamicCard
                                key={v.id}
                                variant={dragId === v.id ? 'bordered' : 'elevated'}
                                pattern={v.rank <= 2 ? 'arabesque' : 'geometric'}
                                hoverable
                                className={`cursor-move transition-all duration-300 animate-slide-up ${
                                    dragId === v.id ? 'opacity-60 scale-105 shadow-islamic-glow' : 'hover:scale-[1.02]'
                                }`}
                                style={{animationDelay: `${idx * 0.1}s`}}
                                draggable
                                onDragStart={() => setDragId(v.id)}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={() => onDrop(idx)}
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className="relative">
                                            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-lg shadow-md ${
                                                v.rank === 1 ? 'bg-gradient-to-br from-gold-400 to-gold-600 text-white' :
                                                v.rank === 2 ? 'bg-gradient-to-br from-emerald-400 to-emerald-600 text-white' :
                                                v.rank === 3 ? 'bg-gradient-to-br from-blue-400 to-blue-600 text-white' :
                                                'bg-gradient-to-br from-gray-400 to-gray-600 text-white'
                                            }`}>
                                                {v.rank}
                                            </div>
                                            {v.rank === 1 && (
                                                <Star className="absolute -top-1 -right-1 h-5 w-5 text-gold-500 animate-pulse-soft" />
                                            )}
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
                                        <IslamicButton
                                            type="button" 
                                            variant="ghost"
                                            size="sm"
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
                                        </IslamicButton>
                                        <IslamicButton
                                            type="button" 
                                            variant="ghost"
                                            size="sm"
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
                                        </IslamicButton>
                                    </div>
                                </div>
                            </IslamicCard>
                        ))}
                    </div>

                    {err && (
                        <IslamicCard variant="bordered" className="border-red-200 bg-red-50 animate-scale-in">
                            <div className="flex items-center gap-3">
                                <div className="bg-red-100 p-2 rounded-lg">
                                    <svg className="h-5 w-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L4.268 18.5c-.77.833.192 2.5 1.732 2.5z" />
                                    </svg>
                                </div>
                                <div className="flex-1">
                                    <h4 className="font-medium text-red-800">Unable to save preferences</h4>
                                    <p className="text-red-700 text-sm mt-1">{err}</p>
                                </div>
                            </div>
                        </IslamicCard>
                    )}

                    <div className="flex justify-center pt-6">
                        <IslamicButton
                            type="submit"
                            disabled={busy}
                            isLoading={busy}
                            loadingText="Completing your profile..."
                            variant="success"
                            size="lg"
                            pattern
                            rightIcon={<Sparkles className="h-5 w-5" />}
                            className="px-12 animate-fade-in shadow-islamic-glow"
                        >
                            Complete Profile & Find Matches
                        </IslamicButton>
                    </div>
                </form>

                {/* Progress indicator */}
                <div className="flex justify-center mt-8">
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-emerald-500 rounded-full"></div>
                        <div className="w-8 h-1 bg-emerald-500 rounded"></div>
                        <div className="w-3 h-3 bg-emerald-500 rounded-full animate-pulse-soft"></div>
                        <div className="text-sm text-emerald-600 font-medium ml-2">Step 2 of 2</div>
                    </div>
                </div>
            </div>
        </div>
    );
}