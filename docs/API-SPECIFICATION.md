# API (base `/api/v1`, Swagger at `/api/docs` outside production)

Success: `{ "success": true, "statusCode", "message", "data", "meta?", "timestamp" }`. `meta` is only on paginated lists: `{ "page", "limit", "total", "totalPages" }`.
Error: `{ "success": false, "statusCode", "message", "error": { "code", "details?" }, "timestamp" }`
Codes: VALIDATION_ERROR 400, UNAUTHENTICATED 401, FORBIDDEN 403, NOT_FOUND 404, CONFLICT 409, PAYLOAD_TOO_LARGE 413, RATE_LIMITED 429, INTERNAL_ERROR 500.

| Method | Path             | Access         | Body                                          |
| ------ | ---------------- | -------------- | --------------------------------------------- |
| GET    | /health          | public         |                                               |
| POST   | /auth/register   | public         | fullName, phone, email, password, accountType |
| POST   | /auth/login      | public         | email, password                               |
| POST   | /auth/staff/login | public        | email, password                               |
| POST   | /auth/forgot-password | public    | email                                         |
| POST   | /auth/reset-password  | public    | token, password                               |
| POST   | /auth/refresh    | refresh cookie |                                               |
| POST   | /auth/logout     | refresh cookie |                                               |
| GET    | /auth/me         | signed in      |                                               |
| GET    | /users?page=1    | ADMIN          |                                               |
| GET    | /roles           | ADMIN          |                                               |
| GET    | /database/status | Public         |                                               |
| GET    | /storage/status  | ADMIN          |                                               |

## Feature routes

Every route, with its fields, is in Swagger at `/api/docs`. "Public" needs no login. Lists take `page` and `limit` (up to 50).

| Area               | Public                                         | Members                                                                 | Staff                                                                         |
| ------------------ | ---------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| /locations, /skills | GET                                           |                                                                         |                                                                               |
| /talent            | GET list, /filters, /:id                       |                                                                         |                                                                               |
| /profiles/me       |                                                | GET; PUT /personal, /work (ARTISAN, PROFESSIONAL), /diaspora (DIASPORA) |                                                                               |
| /documents         |                                                | GET /mine, POST, GET /:id/link, DELETE /:id                             | POST /:id/review (ADMIN, VERIFICATION_OFFICER)                                |
| /verifications     |                                                |                                                                         | GET, POST /:id/review (ADMIN, VERIFICATION_OFFICER)                           |
| /people            |                                                |                                                                         | GET, GET /:id, POST (ADMIN, REGISTRATION_OFFICER; reading also VERIFICATION_OFFICER) |
| /centres           | GET                                            |                                                                         | GET /mine (REGISTRATION_OFFICER); /manage, POST, PATCH, officers (ADMIN)      |
| /businesses        | GET list, /filters, /:id                       | GET /mine, POST, PATCH /:id (ENTREPRENEUR)                              | GET /manage, POST /register                                                   |
| /employers         |                                                | GET /mine, PUT /mine (EMPLOYER)                                         | GET (ADMIN)                                                                   |
| /jobs              | GET list, /filters, /:id                       | Apply, withdraw (ARTISAN, PROFESSIONAL); manage jobs and applicants (EMPLOYER) |                                                                        |
| /funding           | GET /programmes, /programmes/filters, /programmes/:id | Draft, edit and submit /applications (ENTREPRENEUR)              | Review applications (ADMIN, FUNDING_REVIEWER); programmes (ADMIN)             |
| /training, /scholarships | GET list, /:id                           | Apply, withdraw                                                         | GET /manage, POST, PUT /:id, GET /:id/applications, decide (ADMIN)            |
| /mentorship        |                                                | GET /mentors, own profile, requests                                     |                                                                               |
| /enquiries         | POST                                           | GET /mine, PATCH /:id                                                   | GET (ADMIN), for messages to the hub                                          |
| /saved-items       |                                                | GET, POST, DELETE /:id                                                  |                                                                               |
| /summit            |                                                |                                                                         | ADMIN                                                                         |
| /reports           | GET /public                                    |                                                                         | GET /summary (ADMIN), /waiting (ADMIN, VERIFICATION_OFFICER, FUNDING_REVIEWER) |
| /audit, /staff-invitations |                                        |                                                                         | ADMIN; accepting an invitation is public                                      |
| /users/:id/status  |                                                |                                                                         | PATCH (ADMIN)                                                                 |

A decision on `/verifications/:id/review` is emailed to the person, the business owner or the people of the company, with the note. A funding applicant is emailed when an application is shortlisted, approved or rejected. `POST /enquiries` emails the reader once a day until they have read their messages, without the sender or the text, because guests can send them. A job application emails the employer once a day for each job.

`phone` accepts `0XXXXXXXXXX` or `+234XXXXXXXXXX` and is always stored and returned as `+234XXXXXXXXXX`.

`/auth/login` refuses staff accounts and `/auth/staff/login` refuses all others. Staff are ADMIN, REGISTRATION_OFFICER, VERIFICATION_OFFICER and FUNDING_REVIEWER. Both answer 401 with the same message as a wrong password.

`/auth/me` includes `roles`, a list of role names.
