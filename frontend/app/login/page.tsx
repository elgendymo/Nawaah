'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { verifyAccess } from '@/lib/client/api';

export default function LoginPage() {
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();

  return (
    <main className="max-w-md mx-auto p-6">
      <h1 className="text-xl font-semibold mb-4">Enter your access code</h1>
      <input
        value={code}
        onChange={e => setCode(e.target.value)}
        placeholder="e.g. 1a2b3c4d5e"
        className="border rounded w-full p-2 mb-3"
      />
      <button
        className="bg-black text-white px-4 py-2 rounded"
        onClick={async () => {
          setErr(null);
          const res = await verifyAccess(code);
          if ('error' in res) { setErr(res.errorMessage || "An unknown error occurred."); return; }
          switch (res.next) {
            case 'collect_contact': router.push('/onboarding/contact'); break;
            case 'dashboard': router.push('/dashboard'); break;
            case 'enter_email': router.push('/onboarding/contact'); break;
            case 'check_email': router.push('/onboarding/contact'); break;
            default: router.push('/dashboard'); break;
          }
        }}
      >
        Continue
      </button>
      {err && <p className="text-red-600 mt-3">{err}</p>}
      <p className="text-sm text-gray-500 mt-4">
        Your email/phone are used only for organizer communications. No marketing.
      </p>
    </main>
  );
}
