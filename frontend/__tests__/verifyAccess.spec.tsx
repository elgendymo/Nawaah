import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AuthForm } from '@/components/AuthForm';

type FetchMock = jest.MockedFunction<typeof fetch>;

const pushMock = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

describe('AuthForm verifyAccess flow', () => {
  beforeEach(() => {
    (global.fetch as FetchMock) = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ ok: true, next: 'collect_contact' }),
      }) as any
    );
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('routes to contact onboarding when collect_contact', async () => {
    render(<AuthForm />);
    fireEvent.change(screen.getByPlaceholderText(/enter your access key/i), {
      target: { value: 'ABC' },
    });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith('/onboarding/contact');
    });
  });
});
