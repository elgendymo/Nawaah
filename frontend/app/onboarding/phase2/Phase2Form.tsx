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
    const iconProps = { className: "h-4 w-4 text-white" };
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

export default function Phase2Page() {
    const [rankings, setRankings] = useState<RankCard[]>(DEFAULT);
    const [dragId, setDragId] = useState<ValueId | null>(null);
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const [name, setName] = useState('');
    const router = useRouter();
    const { handleSubmit } = useForm();

    useEffect(() => {
        const abortController = new AbortController();
        
        (async () => {
            try {
                const r = await apiFetchClient('/api/profile', { 
                    signal: abortController.signal 
                });
                if (r.ok) {
                    const p = await r.json();
                    if (!abortController.signal.aborted) {
                        setName([p.firstName, p.lastName].filter(Boolean).join(' '));
                        // hydrate ranks if present
                        const m: Partial<Record<ValueId, number>> = {
                            deen: p.deenRank, family: p.familyRank, career: p.careerRank,
                            financialStability: p.financialStabilityRank, lifestyle: p.lifestyleRank,
                        };
                        const next = DEFAULT.map(x => ({ ...x, rank: m[x.id] || x.rank })).sort((a,b)=>a.rank-b.rank);
                        setRankings(next);
                    }
                }
            } catch (error: any) {
                if (error?.name !== 'AbortError') {
                    // Only log non-abort errors
                }
            }
        })();
        
        return () => abortController.abort();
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

    const moveItem = (fromIndex: number, toIndex: number) => {
        if (fromIndex < 0 || toIndex < 0 || fromIndex >= rankings.length || toIndex >= rankings.length) {
            return;
        }
        
        const newRankings = [...rankings];
        const itemToMove = newRankings[fromIndex];
        const itemToSwap = newRankings[toIndex];
        
        if (itemToMove && itemToSwap) {
            newRankings[fromIndex] = itemToSwap;
            newRankings[toIndex] = itemToMove;
            setRankings(newRankings.map((r, i) => ({ ...r, rank: i + 1 })));
        }
    };

    const handleKeyboardReorder = (e: React.KeyboardEvent, currentIndex: number) => {
        if (e.key === 'ArrowUp' && currentIndex > 0) {
            e.preventDefault();
            moveItem(currentIndex, currentIndex - 1);
        } else if (e.key === 'ArrowDown' && currentIndex < rankings.length - 1) {
            e.preventDefault();
            moveItem(currentIndex, currentIndex + 1);
        }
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

                <form 
                    onSubmit={handleSubmit(submit)} 
                    className="max-w-2xl mx-auto space-y-4"
                    role="list"
                    aria-label="Drag to reorder your values"
                >
                    {rankings.map((v, idx) => (
                        <div
                            key={v.id}
                            draggable
                            onDragStart={() => setDragId(v.id)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => onDrop(idx)}
                            onKeyDown={(e) => handleKeyboardReorder(e, idx)}
                            tabIndex={0}
                            role="listitem"
                            aria-label={`${v.label}, rank ${v.rank} of ${rankings.length}. Press arrow keys to reorder`}
                            className={`card cursor-move transition ${dragId === v.id ? 'opacity-60' : ''} focus:outline-none focus:ring-2 focus:ring-emerald-500`}
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <div 
                                        aria-hidden="true"
                                        className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-white ${
                                        v.rank === 1 ? 'bg-emerald-500' :
                                        v.rank === 2 ? 'bg-blue-500' :
                                        v.rank === 3 ? 'bg-yellow-500' :
                                        v.rank === 4 ? 'bg-purple-500' :
                                        'bg-gray-500'
                                    }`}>
                                        <div className="flex items-center justify-center">
                                            {getValueIcon(v.id)}
                                        </div>
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-gray-900">{v.label}</h3>
                                        <p className="text-sm text-gray-600">{v.description}</p>
                                    </div>
                                </div>
                                <div className="md:hidden flex flex-col">
                                    <button 
                                        type="button" 
                                        disabled={idx === 0} 
                                        aria-label={`Move ${v.label} up`}
                                        onClick={() => moveItem(idx, idx - 1)}
                                        className="p-1 hover:bg-gray-100 rounded disabled:opacity-30"
                                    >↑</button>
                                    <button 
                                        type="button" 
                                        disabled={idx === rankings.length - 1} 
                                        aria-label={`Move ${v.label} down`}
                                        onClick={() => moveItem(idx, idx + 1)}
                                        className="p-1 hover:bg-gray-100 rounded disabled:opacity-30"
                                    >↓</button>
                                </div>
                            </div>
                        </div>
                    ))}

                    {err && (
                        <div 
                            role="alert"
                            aria-live="polite"
                            className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm"
                        >
                            {err}
                        </div>
                    )}

                    <div className="flex justify-center pt-6">
                        <button 
                            type="submit" 
                            disabled={busy} 
                            aria-busy={busy}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-3 px-8 rounded-xl transition-colors duration-200 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500"
                        >
                            {busy ? (
                                <span className="flex items-center justify-center">
                                    <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full mr-2" aria-hidden="true"></span>
                                    Saving…
                                </span>
                            ) : (
                                'Complete Profile & Find Matches'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </IslamicBackground>
    );
}