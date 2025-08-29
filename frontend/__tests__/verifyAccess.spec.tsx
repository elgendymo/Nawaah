import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthForm } from '@/components/AuthForm';
import { VerifyAccessNext } from '@/src/contracts/access';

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
  ];

  it.each(cases)('routes to %s variant', async (next, path) => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://app.test';
    (global.fetch as any) = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ ok: true, next, traceId: 't' }),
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
