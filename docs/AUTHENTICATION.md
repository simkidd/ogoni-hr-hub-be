# Authentication

- Passwords: argon2id, 10–128 characters.
- Access token: JWT, 15 minutes, held in browser memory.
- Refresh token: random, 14 days, httpOnly SameSite=Strict cookie, SHA-256 hash stored, rotated on each use. A second use within 10 seconds is allowed (two tabs, or a reload mid-request); later reuse revokes all of that user's refresh tokens. A logged-out token gets no grace.
- Roles are read from the database on every request. Self-registration allows only ARTISAN, PROFESSIONAL, ENTREPRENEUR, EMPLOYER, DIASPORA.
- Staff (admins, officers, funding reviewers) log in only through `/auth/staff/login`; `/auth/login` refuses them. An account with a staff role and another role counts as staff. The audit log records `auth.staff_login`.
- Password reset: `/auth/forgot-password` emails a link that works once, for one hour, at most one a minute and five an hour for each account. Only a hash of it is stored (`VerificationCode`). The answer is the same for unknown emails. Setting a new password ends every session.
- Staff invitations: an admin invites by email, and the link works once, for 7 days. Only a hash of it is stored (`StaffInvitation`). Inviting the same email again cancels the earlier link. If the email cannot be sent, the API returns the token to the admin, who passes the link on.
- Session cookie: a second httpOnly cookie holding only the account's roles, signed with SESSION_COOKIE_SECRET. The frontend uses it to choose which page to show. It is reissued on every refresh and cleared on logout or when a refresh is refused. The API never accepts it.

## Frontend sessions
- `src/proxy.ts` checks the session cookie before a page loads. Guests go to `/login?next=…` (`/admin/login?next=…` for staff pages), other roles see a no-access page, and signed-in people skip the login pages. Who can open what is one list, `src/lib/access.ts`, which also builds the staff menu.
- Both apps need the same SESSION_COOKIE_SECRET. On different subdomains, set COOKIE_DOMAIN in the API.
- After a role change, the proxy uses the old roles until the next refresh. The API uses the new ones at once, and it is what enforces access.
- `SessionGuard` loads the signed-in user, and shows a login link if the session ends while a page is open.
- `useCurrentUser` restores the session after a reload. The API client refreshes an expired token once and repeats the request.
- Each role's home page is set in `src/lib/roles.ts`.

## Not built

Email/phone verification, admin assignment UI, linking officers to a centre. When the people, business and funding routes are built, they must check the role, limit registration officers to their own centre, and stop officers verifying people they registered.

SameSite=Strict requires frontend and API on the same site (for example app.example.org and api.example.org).
To make the first admin, add a UserRole row linking the user to the ADMIN role. Staff log in at `/admin/login`.
