import React from 'react';
import { redirect } from 'next/navigation';
import { apiFetch } from '@/lib/net/apiFetch';
import { SuspendedScreen } from '@/components/SuspendedScreen';

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
    // trust server to determine auth via cookie set at /api/auth/session
    const meRes = await apiFetch('/api/me');

    if (!meRes.ok) {
        // unauthenticated → login
        redirect('/login');
    }

    const me = await meRes.json();

    if (me?.active === false) {
        return <SuspendedScreen />;
    }

    // let each step page decide its own next routing; keep layout simple
    return <>{children}</>;
}