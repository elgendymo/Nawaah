import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthForm } from '@/components/AuthForm';
import { VerifyAccessNext } from '@/lib/client/api';

type FetchMock = jest.MockedFunction<typeof fetch>;

const pushMock = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

describe('AuthForm verifyAccess flow', () => {
  afterEach(() => {
    jest.resetAllMocks();
    delete process.env.NEXT_PUBLIC_APP_URL;
  });

  const cases: [VerifyAccessNext, string][] = [
    ['collect_contact', '/onboarding/contact'],
    ['dashboard', '/dashboard'],
    ['enter_email', '/onboarding/email'],
    ['check_email', '/onboarding/check-email'],
  ];

  it.each(cases)('routes to %s variant', async (next, path) => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://app.test';
    (global.fetch as FetchMock) = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ ok: true, next }),
      }) as any
    );
    render(<AuthForm />);
    fireEvent.change(screen.getByPlaceholderText(/enter your access key/i), {
      target: { value: 'ABC' },
    });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith(path);
    });
  });
});
