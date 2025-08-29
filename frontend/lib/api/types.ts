export type VerifyAccessNext =
  | 'collect_contact'    // collect email + optional phone
  | 'phase1'             // collect core info (name, age, city, gender)
  | 'phase2'             // collect rankings/values
  | 'dashboard';         // go to dashboard

export type VerifyAccessResult = {
  ok: boolean;
  next: VerifyAccessNext;
  userId?: string;
  message?: string;
  errorCode?: string; // backend error code mapping
};
