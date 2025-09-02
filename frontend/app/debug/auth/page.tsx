'use client';
import { useEffect, useState } from 'react';
import { getProfileStatus } from '@/lib/client/api';

export default function DebugAuth() {
  const [out, setOut] = useState<any>(null);
  useEffect(() => {
    (async () => {
      try {
        const token = typeof window !== 'undefined' ? window.localStorage.getItem('auth_token') : null;
        setOut({ step:'start', tokenPreview: token?.slice(0,12) });
        const st = await getProfileStatus();
        setOut({ step:'status', st });
      } catch (e:any) {
        setOut({ step:'error', msg:String(e?.message||e) });
      }
    })();
  }, []);
  return <pre style={{padding:16,overflow:'auto'}}>{JSON.stringify(out, null, 2)}</pre>;
}
