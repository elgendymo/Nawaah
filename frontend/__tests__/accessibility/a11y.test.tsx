// tests/accessibility.test.tsx

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import '@testing-library/jest-dom';
import { AuthForm } from '@/components/AuthForm';
import { MatchCard } from '@/components/MatchCard';
import { Header } from '@/components/Header';
import {EducationLevel, Match} from '@/types';

expect.extend(toHaveNoViolations);

describe('Accessibility Tests', () => {
  test('AuthForm should be accessible', async () => {
    const { container } = render(<AuthForm />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('MatchCard should be accessible', async () => {
    const mockMatch: Match = {
      id: '1',
      compatibilityScore: 85,
      createdAt: '2025-07-31T12:00:00.000Z',
      candidate: {
        id: '1',
        firstName: 'John',
        age: 28,
        city: 'London',
        educationLevel: EducationLevel.BACHELORS,
        bio: 'A practicing Muslim',
        values: {
          deen: 3,
          family: 4,
          career: 2,
          financialStability: 5,
          lifestyle: 1,
        },
      },
    };

    const { container } = render(
        <MatchCard
            match={mockMatch}
            onDecision={jest.fn()}
            canShowInterest={false}
            matchNumber={0}
        />
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('Header navigation should be accessible', async () => {
    const { container } = render(<Header />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  test('should have proper ARIA labels', () => {
    render(<AuthForm />);

    const emailInput = screen.getByLabelText(/email/i);
    const codeInput = screen.getByLabelText(/access code/i);
    const submitButton = screen.getByRole('button', { name: /submit/i });

    expect(emailInput).toHaveAttribute('aria-describedby');
    expect(codeInput).toHaveAttribute('aria-describedby');
    expect(submitButton).toHaveAttribute('aria-label');
  });

  test('should support keyboard navigation', () => {
    render(<AuthForm />);

    const emailInput = screen.getByLabelText(/email/i);
    const codeInput = screen.getByLabelText(/access code/i);

    emailInput.focus();
    expect(document.activeElement).toBe(emailInput);

    fireEvent.keyDown(emailInput, { key: 'Tab' });
    expect(document.activeElement).toBe(codeInput);
  });
});