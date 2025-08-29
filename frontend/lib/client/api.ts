export type VerifyAccessNext = 'collect_contact' | 'dashboard' | 'enter_email' | 'check_email';
export type VerifyAccessResult =
  | { next: VerifyAccessNext; error?: undefined; errorMessage?: undefined }
  | { error: 'invalid_code' | 'code_already_used' | 'server_error'; errorMessage: string; next?: undefined };

const baseUrl =
  process.env.NEXT_PUBLIC_BASE_URL ||
  process.env.BASE_URL ||
  process.env.LOCALHOST;

if (!baseUrl) {
  throw new Error(
    'No base URL configured for API calls. Please set NEXT_PUBLIC_BASE_URL, BASE_URL, or LOCALHOST environment variable.'
  );
}

export async function verifyAccess(code: string): Promise<VerifyAccessResult> {
  const res = await fetch(`${baseUrl}/api/access/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ code }),
  });
  const data = await res.json();
  return data as VerifyAccessResult;
}

export async function saveContact(payload: {
  email: string;
  phone?: string;
}): Promise<{ ok?: true; error?: string; errorMessage?: string }> {
  const res = await fetch(`${baseUrl}/api/onboarding/contact`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  return data;
}
