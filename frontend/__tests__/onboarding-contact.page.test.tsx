import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import ContactPage from '@/app/onboarding/contact/page';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

describe('Onboarding Contact Page', () => {
  it('renders header and form fields', () => {
    render(<ContactPage />);
    expect(screen.getByRole('heading', { name: /contact details/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save & continue/i })).toBeEnabled();
  });
});

