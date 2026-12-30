# Security

In place: helmet, CORS allow-list, strict DTO whitelist, rate limits (120/min, auth 10/min, in memory), safe error messages, hashed passwords and refresh tokens, service-role key on the server only, upload type/size/signature checks in the storage service, row-level security on every table with no policies (so Supabase's own API can read nothing; each new table must enable it in its migration).

To do before production: verification flows, account lockout, shared rate-limit store, proxy trust setting, malware scanning, data protection review under the Nigeria Data Protection Act, dependency audit.

`proxy.ts` in the frontend keeps signed-in pages from guests and other roles, but it is a first check only: the API must check every request. Load private data from the API; never write it into a page.
