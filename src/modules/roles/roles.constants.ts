export const SELF_SERVICE_ROLES = ['ARTISAN', 'PROFESSIONAL', 'ENTREPRENEUR', 'EMPLOYER', 'DIASPORA'] as const;
export const ROLES = {
  ...Object.fromEntries(SELF_SERVICE_ROLES.map((r) => [r, r])),
  REGISTRATION_OFFICER: 'REGISTRATION_OFFICER', VERIFICATION_OFFICER: 'VERIFICATION_OFFICER', FUNDING_REVIEWER: 'FUNDING_REVIEWER', ADMIN: 'ADMIN',
} as Record<string, string>;
/** These accounts use the staff login. An account with a staff role and another role counts as staff. */
export const STAFF_ROLES = [ROLES.REGISTRATION_OFFICER, ROLES.VERIFICATION_OFFICER, ROLES.FUNDING_REVIEWER, ROLES.ADMIN];
