import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import Phase1Page from '@/app/onboarding/phase1/page';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

describe('Onboarding Phase1 Page', () => {
  it('renders header and form fields', () => {
    render(<Phase1Page />);
    expect(screen.getByRole('heading', { name: /create your profile/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/first name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/last name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/age/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/city/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/gender/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continue to value rankings/i })).toBeEnabled();
  });
});