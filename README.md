# PassportAssist — Passport Application, Map Jurisdiction, DigiLocker & PhonePe PG

Full-stack passport application workflow platform featuring **session-isolated Citizen & Officer authentication**, **interactive map & Google Maps verified local Police Station pinning**, **dual-mode MeriPehchaan DigiLocker OAuth 2.0 + PKCE (`e-Aadhaar` XML verification)**, **PhonePe Standard Checkout v1 + dynamic scannable UPI QR payments**, **AI Forensic Cross-Verification**, and an **append-only SHA-256 Audit Ledger**.

---

## Core Capabilities

| Module | Implementation Highlights |
| :--- | :--- |
| **Citizen & Officer Auth** | `scrypt` password hashing, timing-safe verification, and HMAC-SHA256 signed HTTP-only `pp_session` cookies (`/api/auth/register`, `/login`, `/logout`, `/me`). Newly signed-up citizens start in an isolated empty workspace showing only their own applications. |
| **Map & Police Station Geo-Verification** | Interactive Leaflet pin map + OpenStreetMap Nominatim search + Browser GPS detection + Overpass nearby Police Station discovery (`/api/geo/search`, `/api/geo/police-stations`). Calculates exact Haversine distance (`km`), renders direct **Google Maps View & Directions**, and enforces `LOCATION_GEO_VERIFIED` prior to application submission. |
| **PhonePe PG v1 + Scannable UPI QR** | NPCI `upi://pay` deep link & ISO/IEC 18004 scannable PNG QR generator (`qrcode`) + PhonePe Standard Checkout (`/pg/v1/pay`, `/pg/v1/status`, and timing-safe S2S `X-VERIFY` webhook `/api/payments/phonepe/callback`). Works in Sandbox out of the box and goes live automatically when `.env.local` keys are added. |
| **DigiLocker OAuth 2.0 + PKCE** | Dual-mode adapter factory (`LiveMeriPehchaanAdapter` + `MockDigiLockerAdapter`). Supports RFC 7636 `S256` PKCE `/api/digilocker/authorize` + `/api/digilocker/callback`, parses UIDAI `<KycRes><UidData>` e-Aadhaar XML, verifies SHA-256 digests & HMAC consent artifacts, and revokes tokens cleanly. |
| **AI Forensic Pre-Verification** | Evaluates fuzzy Indian name similarity (including customary middle-name expansions), DOB consistency, signature validity, consent integrity, and geo-verified police jurisdiction distance. |
| **10-State Workflow FSM & Audit Ledger** | Finite state machine (`DRAFT` → `DOCUMENTS_PENDING` → `CONSENT_GRANTED` → `DOCUMENTS_FETCHED` → `SUBMITTED` → `UNDER_OPERATOR_REVIEW` → `APPROVED` / `ADDITIONAL_INFO_REQUESTED` / `REJECTED` → simulated Police / Print / Dispatch) backed by SHA-256 chained audit logs and tamper simulator. |

---

## Environment Setup (Plug-and-Play Live Gateways)

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Configure only what you want to run in live mode — **if gateway keys are omitted, both UPI QR checkout and DigiLocker consent verification continue working seamlessly in Sandbox Mode**:

```env
# Public App URL (used for PhonePe & DigiLocker callbacks)
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Cookie Signing Secret
SESSION_SECRET=your-random-32-character-secret

# PhonePe Standard Checkout v1 (PG Pay API + Status + S2S Callback)
PHONEPE_MERCHANT_ID=
PHONEPE_SALT_KEY=
PHONEPE_SALT_INDEX=1
PHONEPE_ENV=SANDBOX
MERCHANT_UPI_VPA=your-merchant@ybl
MERCHANT_UPI_NAME=PassportAssist Seva

# MeriPehchaan / DigiLocker Partner OAuth 2.0 + PKCE
DIGILOCKER_CLIENT_ID=
DIGILOCKER_CLIENT_SECRET=
DIGILOCKER_REDIRECT_URI=http://localhost:3000/api/digilocker/callback
DIGILOCKER_BASE_URL=https://digilocker.meripehchaan.gov.in
```

### Live Gateway Endpoints Wired
- **PhonePe Initiate**: `POST /api/payments/phonepe/initiate` — generates live `PAY_PAGE` redirect URL or `qrData` via `X-VERIFY: SHA256(base64 + "/pg/v1/pay" + saltKey)###saltIndex`.
- **PhonePe Callback (S2S Webhook)**: `POST /api/payments/phonepe/callback` — validates `X-VERIFY` digest against `PHONEPE_SALT_KEY` before marking payment `PAID_LIVE_PHONEPE`.
- **PhonePe Status Poll**: `GET /api/payments/phonepe/status?merchantTransactionId=...` — verifies transaction status directly with PhonePe `/pg/v1/status/{merchantId}/{merchantTransactionId}` when returning to the app.
- **DigiLocker OAuth Authorize**: `POST /api/digilocker/authorize` — creates `S256` PKCE challenge & returns MeriPehchaan `/public/oauth2/1/authorize` URL when credentials are set.
- **DigiLocker OAuth Callback**: `GET /api/digilocker/callback` — exchanges authorization code + `code_verifier`, fetches `/public/oauth2/2/files/issued` & `/public/oauth2/1/xml/eaadhaar`, validates demographic records, and runs AI verification automatically.
- **Integration Status Check**: `GET /api/integrations/status` — reports safe boolean readiness flags (`phonepe.configured`, `digilocker.configured`) surfaced in the UI & `/api/health`.

---

## Quick Start

### 1. Install & Run Locally
```bash
npm install
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)**:
- Register a new Citizen account (`Create Citizen Account`) to start with a clean personal workspace.
- Create an application, search or detect your GPS address, mark your nearby local Police Station directly on the map, and verify jurisdiction.
- Scan or pay via UPI QR / PhonePe, book a PSK slot, authorize DigiLocker, and submit.
- Sign in on the **RPO Officer** portal (`vikram.joshi@passport.gov.in` / `Officer@2026`) to inspect submitted cases, review cross-verification & AI verdicts, and approve/advance fulfillment stages.

### 2. Run Automated Tests
```bash
npx vitest run
```
Executes **10 test suites (48 tests)**:
- `tests/state-machine.test.ts` (8 tests)
- `tests/digilocker-adapter.test.ts` (8 tests)
- `tests/crypto-audit.test.ts` (6 tests)
- `tests/api-resilience.test.ts` (6 tests)
- `tests/domain-models.test.ts` (5 tests)
- `tests/ai-agent-and-dynamic-digilocker.test.ts` (4 tests)
- `tests/store-integration.test.ts` (3 tests)
- `tests/digilocker-live-xml.test.ts` (3 tests — UIDAI `<KycRes>` XML parser, RFC 7636 PKCE, integration status)
- `tests/payments-phonepe-qr.test.ts` (3 tests — PhonePe `X-VERIFY` pay/status/webhook signatures, UPI QR data URL generation, payment initiation)
- `tests/auth-and-geo.test.ts` (2 tests — citizen registration, cookie session isolation, Haversine distance, map verification API)

### 3. Production Build Verification
```bash
npm run build
npm start
```

---

## Repository Structure

```
├── db/schema.sql                          # PostgreSQL DDL (9 relational tables + append-only audit trigger)
├── prisma/schema.prisma                   # Prisma ORM schema
├── .env.example                           # Environment template for PhonePe, DigiLocker, Session Secret
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/                      # register, login, logout, me (HMAC HTTP-only cookies)
│   │   │   ├── applications/              # CRUD, profile patch, verify-location, status, docs, payment, slot
│   │   │   ├── digilocker/                # authorize (PKCE), callback, consent, fetch, revoke, personas
│   │   │   ├── geo/                       # search (Nominatim + India directory), nearby police stations (Overpass)
│   │   │   ├── integrations/status/       # Non-secret live vs sandbox gateway readiness API
│   │   │   ├── payments/phonepe/          # initiate, S2S callback, status check
│   │   │   ├── operator/review/           # Atomic RPO decision recording
│   │   │   ├── audit-logs/, notifications/, health/, stats/, seed/reset/
│   │   └── page.tsx                       # Auth gate, return reconciler, citizen/officer workspace
│   ├── components/
│   │   ├── auth/AuthScreen.tsx            # Citizen login/register & Officer sign-in
│   │   ├── map/                           # LeafletMapCanvas & LocationPoliceMapPicker (+ Google Maps View)
│   │   ├── applicant/                     # Portal, NewApplicationModal, PaymentAppointmentModal (QR), DigiLockerModal
│   │   ├── operator/                      # Operator split-pane queue & cross-verification desk
│   │   ├── ai/, audit/, notifications/, docs/, ui/
│   └── lib/
│       ├── auth/session.ts                # scrypt hashing & HMAC session cookies
│       ├── geo/service.ts                 # Geocoding, reverse-geocoding, Overpass Police lookup, Haversine km
│       ├── payments/                      # PhonePe PG v1 X-VERIFY client & UPI QR PNG/SVG generator
│       ├── digilocker/                    # Dual-mode factory, LiveMeriPehchaanAdapter, XML parser, Mock adapter
│       ├── ai/verification-agent.ts       # Automated demographic & forensic verification agent
│       ├── db/store.ts                    # Repository persistence, session-scoped stores, audit chain
│       └── state-machine/, domain/, api/, utils/, validations/
└── tests/                                 # 10 Vitest test files (48 passing tests)
```
