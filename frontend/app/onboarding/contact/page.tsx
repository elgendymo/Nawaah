'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { saveContact } from '@/lib/client/api';

export default function ContactPage() {
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();

  return (
    <main className="max-w-md mx-auto p-6">
      <h1 className="text-xl font-semibold mb-2">Contact details</h1>
      <p className="text-sm text-gray-500 mb-4">
        Used only for communication about your matches. No marketing. Optional phone helps organizers reach you faster.
      </p>
      <input className="border rounded w-full p-2 mb-3" placeholder="Email"
        value={email} onChange={e => setEmail(e.target.value)} />
      <input className="border rounded w-full p-2 mb-3" placeholder="Phone (optional)"
        value={phone} onChange={e => setPhone(e.target.value)} />
      <button
        className="bg-black text-white px-4 py-2 rounded"
        onClick={async () => {
          setErr(null);
          const res = await saveContact({ email, phone });
          if (res.error) { setErr(res.errorMessage || "An unknown error occurred."); return; }
          router.push('/dashboard');
        }}
      >
        Save & Continue
      </button>
      {err && <p className="text-red-600 mt-3">{err}</p>}
    </main>
  );
}
