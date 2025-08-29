import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import Phase2Page from '@/app/onboarding/phase2/page';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

describe('Onboarding Phase2 Page', () => {
  it('renders header and ranking fields', () => {
    render(<Phase2Page />);
    expect(screen.getByRole('heading', { name: /rankings & values/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/religious practice/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/family orientation/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/career focus/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/financial stability/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/lifestyle compatibility/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /complete setup/i })).toBeEnabled();
  });
});