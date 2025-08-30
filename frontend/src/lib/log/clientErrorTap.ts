'use client';

import { log } from './';

export function initClientErrorTap() {
  if (typeof window === 'undefined' || process.env.NODE_ENV !== 'development') {
    return;
  }

  const attach = () => {
    const traceId = self.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);

    window.onerror = (message, _, __, ___, error) => {
      log.error(String(message), {
        traceId,
        meta: { stack: error?.stack },
        route: window.location.pathname,
      });
    };

    window.addEventListener('unhandledrejection', event => {
      log.error('unhandledrejection', {
        traceId,
        meta: { reason: event.reason },
        route: window.location.pathname,
      });
    });
  };

  if (document.readyState === 'complete') {
    attach();
  } else {
    window.addEventListener('load', attach);
  }
}
