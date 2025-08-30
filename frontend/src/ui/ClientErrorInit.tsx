'use client';

import { useEffect } from 'react';
import { initClientErrorTap } from '@/lib/log/clientErrorTap';

export function ClientErrorInit() {
  useEffect(() => {
    initClientErrorTap();
  }, []);
  return null;
}
