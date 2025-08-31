import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import Phase2Page from '@/app/onboarding/phase2/page';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

describe('Onboarding Phase2 Page', () => {
  it('renders header and ranking cards', () => {
    render(<Phase2Page />);
    expect(screen.getByRole('heading', { name: /complete your profile/i })).toBeInTheDocument();
    expect(screen.getByText(/deen \(faith\)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/family/i)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/career/i)[0]).toBeInTheDocument(); 
    expect(screen.getAllByText(/financial stability/i)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/lifestyle/i)[0]).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /complete profile/i })).toBeEnabled();
  });
});