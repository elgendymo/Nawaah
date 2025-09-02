/**
 * Shared progress tracking helper for onboarding flow
 * Provides consistent logic across both SQLite and Supabase implementations
 */

import { ProfileData } from './types';

export interface OnboardingProgress {
  contact: boolean;
  phase1: boolean;
  phase2: boolean;
}

export type OnboardingPhase = 'collect_contact' | 'phase1' | 'phase2' | 'dashboard';

/**
 * Determines user's progress through onboarding flow
 * @param userEmail - User's email address
 * @param profile - User's profile data (if available)
 * @returns Progress object indicating completion status of each phase
 */
export function calculateProgress(userEmail: string | null, profile: ProfileData | null): OnboardingProgress {
  // Phase 1: Contact collection - check for real email (not temporary)
  const hasRealEmail = !!(userEmail && !userEmail.includes('@nawaah.local'));

  // Phase 2: Core profile data - essential fields for matching
  const hasPhase1Core = !!(
    profile?.firstName &&
    profile.lastName &&
    profile.age &&
    profile.city &&
    profile.gender
  );

  // Phase 3: Complete profile - all ranking data present
  const hasPhase2Complete = !!profile?.isComplete;

  return {
    contact: hasRealEmail,
    phase1: hasPhase1Core,
    phase2: hasPhase2Complete,
  };
}

/**
 * Determines next phase user should complete
 * @param progress - Current onboarding progress
 * @returns Next phase to redirect user to
 */
export function getNextPhase(progress: OnboardingProgress): OnboardingPhase {
  if (!progress.contact) {
    return 'collect_contact';
  } else if (progress.phase2) {
    return 'dashboard';
  } else if (!progress.phase1) {
    return 'phase1';
  } else {
    return 'phase2';
  }
}

/**
 * Validates if user can access a specific phase
 * @param targetPhase - Phase user is trying to access
 * @param progress - Current onboarding progress
 * @returns True if user can access the phase
 */
export function canAccessPhase(targetPhase: OnboardingPhase, progress: OnboardingProgress): boolean {
  switch (targetPhase) {
    case 'collect_contact':
      return true; // Always accessible
    case 'phase1':
      return progress.contact;
    case 'phase2':
      return progress.contact && progress.phase1;
    case 'dashboard':
      return progress.contact && progress.phase1 && progress.phase2;
    default:
      return false;
  }
}

/**
 * Gets user-friendly labels for each phase
 */
export const PHASE_LABELS = {
  collect_contact: 'Contact Information',
  phase1: 'Basic Profile',
  phase2: 'Preferences & Priorities',
  dashboard: 'Complete Profile',
} as const;

/**
 * Progress percentage calculation
 * @param progress - Current onboarding progress
 * @returns Percentage completion (0-100)
 */
export function getProgressPercentage(progress: OnboardingProgress): number {
  const completed = [progress.contact, progress.phase1, progress.phase2].filter(Boolean).length;
  return Math.round((completed / 3) * 100);
}