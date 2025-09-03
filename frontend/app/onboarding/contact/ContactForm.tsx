'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiPost } from '@/lib/net/apiFetch.client';
import {
    ContactUpsertResponseSchema,
    type ContactUpsertRequest,
    type ContactUpsertResponse,
} from '@/contracts/contact';
import { toUserMessage } from '@/lib/ui/errorUtils';
import { getErrorMessage } from '@/lib/ui/errorMap';

const ROUTE = {
    collect_contact: '/onboarding/contact',
    phase1: '/onboarding/phase1',
    phase2: '/onboarding/phase2',
    dashboard: '/dashboard',
} as const;

export default function ContactForm() {
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [err, setErr] = useState('');
    const [busy, setBusy] = useState(false);
    const router = useRouter();

    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        setErr('');

        const valid = /\S+@\S+\.\S+/.test(email);
        if (!valid) {
            setErr(getErrorMessage('invalid_email'));
            setBusy(false);
            return;
        }

        try {
            const res = await apiPost<ContactUpsertRequest, ContactUpsertResponse>(
                '/api/onboarding/contact',
                { email: email.trim().toLowerCase(), phone: phone?.trim() || undefined },
                ContactUpsertResponseSchema
            );

            // All 2xx responses are successful, navigate to next step
            router.push(ROUTE[res.next] ?? ROUTE.phase1);

        } catch (error) {
            setErr(toUserMessage(error, getErrorMessage('contact_save_failed')));
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={onSubmit} className="card space-y-4 max-w-md mx-auto">
            <div className="text-center mb-1">
                <h1 className="text-2xl font-semibold">Stay in touch</h1>
                <p className="text-gray-600 text-sm">We only use your contact to update you about matches.</p>
            </div>

            <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">Email *</label>
                <input
                    id="email"
                    type="email"
                    required
                    className="input-field"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />
            </div>

            <div>
                <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-2">Phone (optional)</label>
                <input
                    id="phone"
                    type="tel"
                    className="input-field"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                />
            </div>

            {err && (
                <div role="alert" className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
                    {err}
                </div>
            )}

            <button type="submit" className="btn-primary w-full disabled:opacity-50" disabled={busy}>
                {busy ? 'Saving…' : 'Save & Continue'}
            </button>
        </form>
    );
}