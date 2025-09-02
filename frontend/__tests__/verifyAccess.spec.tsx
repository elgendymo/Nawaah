import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthForm } from '../components/AuthForm';
import { VerifyAccessNext } from '../src/contracts/access';

const pushMock = jest.fn();
const replaceMock = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ 
    push: pushMock,
    replace: replaceMock 
  }),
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
    const storage: Record<string, string> = {};
    (global as any).localStorage = {
      setItem: (k: string, v: string) => { storage[k] = v; },
      getItem: (k: string) => storage[k],
    };
    const mockResponse = { ok: true, next, progress: { contact: false, phase1: false, phase2: false }, userId: '1', poolId: '1', traceId: 't', authToken: 'mock-auth-token' };
    (global.fetch as any) = jest.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        headers: {
          get: (key: string) => key === 'x-trace-id' ? 'test-trace' : null
        },
        json: () => Promise.resolve(mockResponse),
        text: () => Promise.resolve(JSON.stringify(mockResponse)),
      }) as any
    );
    render(<AuthForm />);
    fireEvent.change(screen.getByPlaceholderText(/enter your access key/i), {
      target: { value: 'ABC' },
    });
    fireEvent.click(screen.getByRole('button', { name: /begin your journey/i }));
    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith(path);
    }, { timeout: 3000 });
  });
});
