# API reference

Interactive OpenAPI docs: `http://127.0.0.1:8000/docs`.

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Process liveness |
| GET | `/health/ready` | Public | Database readiness |
| POST | `/api/v1/auth/register` | Public | Create customer account and session |
| POST | `/api/v1/auth/login` | Public | Authenticate and issue tokens |
| POST | `/api/v1/auth/refresh` | HttpOnly cookie | Rotate refresh token and issue access token |
| POST | `/api/v1/auth/logout` | Cookie | Revoke current refresh token |
| POST | `/api/v1/auth/logout-all` | Bearer | Revoke all refresh sessions |
| GET | `/api/v1/auth/me` | Bearer | Return safe authenticated user fields |
| GET | `/api/v1/catalog/meals` | Public | Read meals with ordered ingredients |
| GET | `/api/v1/catalog/groceries` | Public | Read grocery catalog |

Refresh token values are stored only as SHA-256 digests in PostgreSQL and delivered to browsers in a scoped HttpOnly cookie. Access tokens are HS256 JWTs with issuer, audience, expiry, issue time, subject, and type claims. Registration/login response bodies contain the access token and safe user object; refresh token rotation is cookie based. The frontend keeps access tokens in tab-scoped `sessionStorage`; they are still readable by same-origin JavaScript and should be paired with strong XSS prevention.

Login failures are tracked for 15 minutes by an HMAC of the client IP; five failures return HTTP 429. The database stores no raw IP. Configure trusted proxy forwarding carefully in production so the client address cannot be forged.

Cookie-backed refresh and logout require an `Origin` matching the configured CORS allowlist, which provides CSRF protection for those requests. Keep production origins exact and HTTPS only.

Marketplace checkout/order CRUD, customer profile, saved grocery list, subscriptions, chef inventory/listing mutations, supplier operations, delivery operations, and admin operations are not yet backed by API endpoints.
