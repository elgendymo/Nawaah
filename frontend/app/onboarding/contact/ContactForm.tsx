'use client';

import { useState, useRef, useEffect } from 'react';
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
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const abortControllerRef = useRef<AbortController | null>(null);
    const router = useRouter();
    
    useEffect(() => {
        return () => {
            // Cleanup any pending requests on unmount
            abortControllerRef.current?.abort();
        };
    }, []);

    const validateEmail = (email: string): string | null => {
        if (!email.trim()) return 'Email is required';
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email.trim())) return 'Please enter a valid email address';
        return null;
    };
    
    const validatePhone = (phone: string): string | null => {
        if (!phone.trim()) return null; // Optional field
        const phoneRegex = /^[\d\s\-+()]{10,}$/;
        if (!phoneRegex.test(phone.trim())) return 'Please enter a valid phone number';
        return null;
    };
    
    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape' && (err || Object.keys(fieldErrors).length > 0)) {
            setErr('');
            setFieldErrors({});
        }
    };
    
    const clearFieldError = (field: string) => {
        if (fieldErrors[field]) {
            setFieldErrors(prev => ({ ...prev, [field]: '' }));
        }
    };

    const onSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        setErr('');
        setFieldErrors({});
        
        // Validate fields
        const emailError = validateEmail(email);
        const phoneError = validatePhone(phone);
        
        if (emailError || phoneError) {
            const errors: Record<string, string> = {};
            if (emailError) errors.email = emailError;
            if (phoneError) errors.phone = phoneError;
            setFieldErrors(errors);
            setBusy(false);
            return;
        }

        try {
            // Create abort controller for this request
            abortControllerRef.current = new AbortController();
            
            const res = await apiPost<ContactUpsertRequest, ContactUpsertResponse>(
                '/api/onboarding/contact',
                { 
                    email: email.trim().toLowerCase(), 
                    phone: phone?.trim() || undefined 
                },
                ContactUpsertResponseSchema,
                { signal: abortControllerRef.current.signal }
            );

            // All 2xx responses are successful, navigate to next step
            router.push(ROUTE[res.next] ?? ROUTE.phase1);

        } catch (error: any) {
            // Only set error if request wasn't aborted
            if (error?.name !== 'AbortError') {
                setErr(toUserMessage(error, getErrorMessage('contact_save_failed')));
            }
        } finally {
            setBusy(false);
            abortControllerRef.current = null;
        }
    };

    return (
        <form onSubmit={onSubmit} className="card space-y-4 max-w-md mx-auto" onKeyDown={handleKeyDown} aria-describedby={err ? 'form-error' : undefined}>
            <div className="text-center mb-1">
                <h1 className="text-2xl font-semibold" role="heading" aria-level={1}>Stay in touch</h1>
                <p className="text-gray-600 text-sm">We only use your contact to update you about matches.</p>
            </div>

            <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">Email *</label>
                <input
                    id="email"
                    type="email"
                    required
                    className={`input-field ${fieldErrors.email ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : ''}`.trim()}
                    value={email}
                    onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError('email');
                    }}
                    aria-invalid={!!fieldErrors.email}
                    aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                />
                {fieldErrors.email && (
                    <p id="email-error" className="mt-1 text-sm text-red-600" role="alert">
                        {fieldErrors.email}
                    </p>
                )}
            </div>

            <div>
                <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-2">Phone (optional)</label>
                <input
                    id="phone"
                    type="tel"
                    className={`input-field ${fieldErrors.phone ? 'border-red-300 focus:border-red-500 focus:ring-red-500' : ''}`.trim()}
                    value={phone}
                    onChange={(e) => {
                        setPhone(e.target.value);
                        clearFieldError('phone');
                    }}
                    aria-invalid={!!fieldErrors.phone}
                    aria-describedby={fieldErrors.phone ? 'phone-error' : undefined}
                />
                {fieldErrors.phone && (
                    <p id="phone-error" className="mt-1 text-sm text-red-600" role="alert">
                        {fieldErrors.phone}
                    </p>
                )}
            </div>

            {err && (
                <div 
                    id="form-error"
                    role="alert" 
                    className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm"
                    aria-live="polite"
                    aria-atomic="true"
                >
                    {err}
                </div>
            )}

            <button type="submit" className="btn-primary w-full disabled:opacity-50 flex items-center justify-center gap-2" disabled={busy}>
                {busy && (
                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                )}
                {busy ? 'Saving Contact…' : 'Save & Continue'}
            </button>
        </form>
    );
}