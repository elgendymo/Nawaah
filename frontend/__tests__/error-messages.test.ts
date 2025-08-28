import { getErrorMessage } from '@/lib/errorMap';

describe('errorMap', () => {
  const cases: [string, string][] = [
    ['invalid_code', 'This access key is not recognized. Please check and try again.'],
    ['code_already_used', 'This access key was already claimed. Please use your own key or contact the organizer.'],
    ['account_suspended', 'Your account has been suspended. Contact your community manager.'],
    ['rate_limited', 'Too many attempts. Please wait a moment and try again.'],
    ['server_error', 'Something went wrong on our side. Please try again later.'],
    ['invalid_input', 'Please enter a valid email or phone number.'],
  ];

  it.each(cases)('maps %s', (code, message) => {
    expect(getErrorMessage(code)).toBe(message);
  });

  it('falls back to generic message', () => {
    expect(getErrorMessage('unknown_code')).toBe('Something went wrong');
  });
});
