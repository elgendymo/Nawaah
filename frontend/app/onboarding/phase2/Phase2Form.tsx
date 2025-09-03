'use client';

import { useForm } from 'react-hook-form';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Heart, Users, Briefcase, DollarSign, Palette, Building2 } from 'lucide-react';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { getErrorMessage } from '@/lib/ui/errorMap';
import { toUserMessage } from '@/lib/ui/errorUtils';
import { IslamicBackground } from '@/components/ui/IslamicPatterns';

type ValueId = 'deen' | 'family' | 'career' | 'financialStability' | 'lifestyle';
type RankCard = { id: ValueId; label: string; description: string; rank: number };

const DEFAULT: RankCard[] = [
    { id: 'deen', label: 'Deen (Faith)', description: 'Religious commitment and growth', rank: 1 },
    { id: 'family', label: 'Family', description: 'Family bonds and values', rank: 2 },
    { id: 'career', label: 'Career', description: 'Ambition and growth', rank: 3 },
    { id: 'financialStability', label: 'Financial Stability', description: 'Security and responsibility', rank: 4 },
    { id: 'lifestyle', label: 'Lifestyle', description: 'Interests and preferences', rank: 5 },
];

const getValueIcon = (id: ValueId) => {
    const iconProps = { className: "h-5 w-5 text-white" };
    switch (id) {
        case 'deen':
            return <Building2 {...iconProps} />;
        case 'family':
            return <Users {...iconProps} />;
        case 'career':
            return <Briefcase {...iconProps} />;
        case 'financialStability':
            return <DollarSign {...iconProps} />;
        case 'lifestyle':
            return <Palette {...iconProps} />;
        default:
            return <Heart {...iconProps} />;
    }
};

const getValueColor = (rank: number) => {
    switch (rank) {
        case 1: return 'bg-emerald-500 border-emerald-200';
        case 2: return 'bg-blue-500 border-blue-200';
        case 3: return 'bg-yellow-500 border-yellow-200';
        case 4: return 'bg-purple-500 border-purple-200';
        case 5: return 'bg-rose-500 border-rose-200';
        default: return 'bg-gray-500 border-gray-200';
    }
};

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
        <IslamicBackground pattern="arabesque" className="min-h-screen">
            <div className="min-h-screen container mx-auto px-4 py-8">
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
                            className={`bg-white/90 backdrop-blur-sm border-2 rounded-xl p-6 shadow-soft cursor-move transition-all duration-200 hover:shadow-md hover:scale-105 ${
                                dragId === v.id ? 'opacity-60 scale-110 shadow-lg' : ''
                            } ${getValueColor(v.rank)}`}
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-4">
                                    <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg shadow-lg ${getValueColor(v.rank)}`}>
                                        <div className="flex items-center space-x-1">
                                            {getValueIcon(v.id)}
                                            <span className="text-white text-sm">{v.rank}</span>
                                        </div>
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="font-bold text-gray-900 text-lg mb-1">{v.label}</h3>
                                        <p className="text-sm text-gray-600 leading-relaxed">{v.description}</p>
                                    </div>
                                </div>
                                <div className="flex flex-col space-y-2 md:hidden">
                                    <button 
                                        type="button" 
                                        disabled={idx === 0} 
                                        onClick={() => {
                                            if (idx === 0) return;
                                            const copy = [...rankings];
                                            const current = copy[idx];
                                            const previous = copy[idx - 1];
                                            if (current && previous) {
                                                copy[idx - 1] = current;
                                                copy[idx] = previous;
                                            }
                                            setRankings(copy.map((r, i) => ({ ...r, rank: i + 1 })));
                                        }}
                                        className="text-gray-400 hover:text-emerald-600 disabled:opacity-30 transition-colors p-1 rounded"
                                    >
                                        ↑
                                    </button>
                                    <button 
                                        type="button" 
                                        disabled={idx === rankings.length - 1} 
                                        onClick={() => {
                                            if (idx === rankings.length - 1) return;
                                            const copy = [...rankings];
                                            const current = copy[idx];
                                            const next = copy[idx + 1];
                                            if (current && next) {
                                                copy[idx + 1] = current;
                                                copy[idx] = next;
                                            }
                                            setRankings(copy.map((r, i) => ({ ...r, rank: i + 1 })));
                                        }}
                                        className="text-gray-400 hover:text-emerald-600 disabled:opacity-30 transition-colors p-1 rounded"
                                    >
                                        ↓
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}

                    {err && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{err}</div>}

                    <div className="flex justify-center pt-8">
                        <button 
                            type="submit" 
                            disabled={busy} 
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-4 px-12 rounded-xl transition-all duration-200 disabled:opacity-50 shadow-lg hover:shadow-xl hover:scale-105"
                        >
                            {busy ? 'Saving Your Preferences…' : 'Complete Profile & Find Matches'}
                        </button>
                    </div>
                </form>
            </div>
        </IslamicBackground>
    );
}