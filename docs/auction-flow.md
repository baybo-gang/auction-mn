# Auction app flow: current contract and migration notes

## Current implementation

- Mobile/web screens are registered in `App.js`: Marketplace, Product Detail, Listing Editor, My Listings, Profile, Activity, Watchlist, Notifications, Login, and Register.
- `AuctionContext` owns the client reducer and auction lifecycle. The UI currently uses `pending`, `scheduled`, `approved`, `ended`, `sold`, `expired`, `payment_expired`, and `rejected` product statuses.
- `src/database/db.js` calls the REST API. The backend is Express + MongoDB, not MySQL. Collections use generic `{ id, data: Mixed }` documents.
- Auth uses JWT access tokens. Login/register now return a refresh token too; the client validates `/api/auth/me` on startup and refreshes the access token once after a 401.
- There is no WebSocket connection or live auction room in the repository. Bids are currently reduced on the client and the client posts a whole state snapshot to `/api/state`.

## REST API contract

Existing routes are retained:

| Method | Route | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | No | Login; returns `token`, `refreshToken`, `user` |
| POST | `/api/auth/register` | No | Register; same response shape |
| GET | `/api/auth/me` | Access JWT | Validate current session and return user |
| POST | `/api/auth/refresh` | Refresh token in body | Rotate both JWTs |
| GET | `/api/health` | No | API and Mongo health |
| GET | `/api/meta/seeded` | No | Seed state indicator |
| GET/POST | `/api/state` | GET public; POST access JWT | Legacy state hydration/persistence |
| POST | `/api/seed` | No | Initial seed state |
| GET/POST/PUT | `/api/products...` | Access JWT | Existing product endpoints |

The client now writes access/refresh tokens to AsyncStorage, clears both on logout, and restores the user at startup. Server errors remain Mongolian text in the existing `{ error }` response shape.

## Target auction state machine

The desired domain states are `UPCOMING → LIVE → ENDED → SETTLED`. The current UI values map as follows:

| Domain state | Current product status |
| --- | --- |
| UPCOMING | `scheduled` |
| LIVE | `approved` |
| ENDED | `ended` or `expired` |
| SETTLED | `sold` |

Payments can also time out and move an ended sale to `payment_expired`, after which the next bidder may be offered the item. The current lifecycle is still advanced by a client timer and persisted through `/api/state`; it is not yet server authoritative.

## Important limits before real multi-user use

- MongoDB is the existing database and remains unchanged; this work does not migrate data to MySQL.
- There is no WebSocket transport, server-time offset, reconnection flow, or live room.
- Bid/join/payment mutations are still client reducer actions. The whole-state endpoint is not a substitute for atomic, server-authoritative auction commands. A multi-user bid race cannot be made safe by client validation alone.
- `GET /api/state` now omits other users' contact and payment-profile fields. Non-admin state sync also preserves server-owned account fields. Product, bid, and payment records still need dedicated authorized endpoints before the API is suitable for untrusted production clients.
- The rule tests cover minimum bid, registration, lifecycle transition, and idempotent join detection. They do not simulate Mongo concurrency or WebSocket reconnects because those server features do not exist yet.
