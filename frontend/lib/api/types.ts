export type VerifyAccessNext =
  | 'enter_email'        // collect email
  | 'check_email'        // show "check your inbox"
  | 'collect_contact'    // collect email + optional phone (new)
  | 'dashboard';         // go to dashboard

export type VerifyAccessResult = {
  ok: boolean;
  next: VerifyAccessNext;
  userId?: string;
  message?: string;
  errorCode?: string; // backend error code mapping
};
