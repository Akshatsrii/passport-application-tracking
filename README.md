<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=12,20,24&height=260&section=header&text=PassportAssist&fontSize=62&fontColor=ffffff&animation=fadeIn&fontAlignY=36&desc=Passport%20Application%20Workflow%20Platform&descSize=20&descAlignY=58" alt="PassportAssist banner" width="100%"/>

<h1>🛂 🌍 ✈️</h1>

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=20&pause=1200&color=D4A017&center=true&vCenter=true&width=720&lines=Geo-verified+Police+Jurisdiction;DigiLocker+e-Aadhaar+%2B+PKCE;PhonePe+UPI+QR+Payments;AI+Forensic+Verification;SHA-256+Audit+Ledger" alt="Typing animation"/>

<br/><br/>

### 🛂 End-to-end passport application workflow — from DigiLocker consent to doorstep dispatch

<p>
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-App_Router-000000?logo=nextdotjs&logoColor=white"/>
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white"/>
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-Schema-4169E1?logo=postgresql&logoColor=white"/>
  <img alt="Prisma" src="https://img.shields.io/badge/Prisma-ORM-2D3748?logo=prisma&logoColor=white"/>
  <img alt="Leaflet" src="https://img.shields.io/badge/Leaflet-Maps-199900?logo=leaflet&logoColor=white"/>
  <img alt="Vitest" src="https://img.shields.io/badge/Vitest-53_tests_passing-6E9F18?logo=vitest&logoColor=white"/>
</p>
<p>
  <img alt="DigiLocker" src="https://img.shields.io/badge/DigiLocker-OAuth2_+_PKCE-0A66C2"/>
  <img alt="PhonePe" src="https://img.shields.io/badge/PhonePe-PG_v1-5F259F"/>
  <img alt="UPI" src="https://img.shields.io/badge/UPI-QR_Payments-FF9933"/>
  <img alt="Security" src="https://img.shields.io/badge/Security-BOLA%2FIDOR_Guarded-16A34A"/>
  <img alt="Audit" src="https://img.shields.io/badge/Audit-SHA--256_Chain-D4A017"/>
</p>

<img src="https://skillicons.dev/icons?i=nextjs,ts,nodejs,postgres,prisma,vercel,git,github" alt="Tech stack"/>

**[Quick Start](#-quick-start)** · **[Features](#-core-capabilities)** · **[Workflow](#-application-lifecycle)** · **[Architecture](#-system-architecture)** · **[API](#-api-reference)** · **[Tests](#-testing)**

</div>

---

## 📖 Overview

**PassportAssist** is a full-stack passport application workflow platform. A citizen registers, drafts an application, pins the nearest **Police Station** on a map for jurisdiction verification, pays the fee through **PhonePe / UPI QR**, books a **PSK appointment**, and grants consent through **DigiLocker** (`e-Aadhaar` XML). An **AI forensic agent** cross-checks the data, an **RPO Officer** reviews and approves, and the case moves through police verification, printing and dispatch, with every step written to an **append-only SHA-256 audit ledger**.

> 💡 **Plug-and-play:** if gateway keys are omitted, both UPI QR checkout and DigiLocker consent run in **Sandbox Mode** out of the box. Add keys to `.env.local` and they go **live automatically**.

---

## 🧭 End-to-End Journey (Citizen's View)

```mermaid
flowchart LR
    A([🧑 Register / Login]) --> B[📝 Create Application]
    B --> C[📍 Pin Police Station<br/>on Map]
    C --> D{Jurisdiction<br/>verified?}
    D -- No --> C
    D -- Yes --> E[💳 Pay Fee<br/>PhonePe / UPI QR]
    E --> F[📅 Book PSK Slot]
    F --> G[🔐 DigiLocker Consent<br/>e-Aadhaar]
    G --> H[🤖 AI Forensic<br/>Verification]
    H --> I[📤 Submit]
    I --> J[👮 Officer Review]
    J --> K[🚓 Police Verification]
    K --> L[🖨️ Printing]
    L --> M([📮 Dispatched<br/>SpeedPost])

    classDef start fill:#1e3a8a,stroke:#d4a017,color:#fff;
    classDef end_ fill:#16a34a,stroke:#fff,color:#fff;
    class A start;
    class M end_;
```

---

## ✨ Core Capabilities

| | Module | Implementation Highlights |
| :-: | :--- | :--- |
| 🔑 | **Citizen & Officer Auth** | `scrypt` password hashing, timing-safe verification, HMAC-SHA256 signed HTTP-only `pp_session` cookies. New citizens start in an **isolated empty workspace** with strict **BOLA/IDOR** ownership guards on all application endpoints. |
| 🗺️ | **Map & Police Station Geo-Verification** | Leaflet pin map + OpenStreetMap Nominatim search + browser GPS + Overpass nearby police-station discovery. Exact **Haversine** distance (km), **Google Maps View & Directions**, and `LOCATION_GEO_VERIFIED` enforced before submission. |
| 💳 | **PhonePe PG v1 + UPI QR** | NPCI `upi://pay` deep link and ISO/IEC 18004 scannable PNG QR (`qrcode`), printable **Fee Receipt**, PhonePe Standard Checkout (`/pg/v1/pay`, `/pg/v1/status`) and timing-safe S2S `X-VERIFY` webhook. |
| 🪪 | **DigiLocker OAuth 2.0 + PKCE** | Dual-mode adapter (`LiveMeriPehchaanAdapter` + `MockDigiLockerAdapter`). RFC 7636 `S256` PKCE, UIDAI `<KycRes><UidData>` e-Aadhaar XML parsing, SHA-256 digest and HMAC consent-artifact verification, clean token revocation. |
| 🤖 | **AI Forensic Pre-Verification** | Fuzzy Indian-name similarity (incl. customary middle-name expansions), DOB consistency, signature validity, consent integrity and geo-verified police jurisdiction distance. |
| 🔄 | **10-State Workflow FSM** | `DRAFT` → … → `DISPATCHED` with a 5-step readiness checklist, draft withdrawal, PSK slot cancellation, QR-verified ARN slip, PII-safe ARN tracker, Officer Queue CSV export. |
| 🧾 | **SHA-256 Audit Ledger** | Append-only, hash-chained audit trail backed by a PostgreSQL trigger. Tampering with any record breaks the chain. |

---

## 🔄 Application Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> DOCUMENTS_PENDING: Details & location verified
    DOCUMENTS_PENDING --> CONSENT_GRANTED: DigiLocker consent
    CONSENT_GRANTED --> DOCUMENTS_FETCHED: e-Aadhaar fetched
    DOCUMENTS_FETCHED --> SUBMITTED: Readiness checklist 5/5

    DRAFT --> WITHDRAWN: Withdraw draft
    DOCUMENTS_PENDING --> WITHDRAWN
    CONSENT_GRANTED --> WITHDRAWN
    DOCUMENTS_FETCHED --> WITHDRAWN

    SUBMITTED --> UNDER_OPERATOR_REVIEW: Officer picks up
    UNDER_OPERATOR_REVIEW --> APPROVED: RPO decision

    state "Police Verification" as PV {
        [*] --> DISPATCHED_TO_STATION
        DISPATCHED_TO_STATION --> FIELD_VISIT_SCHEDULED
        FIELD_VISIT_SCHEDULED --> CLEAR
        FIELD_VISIT_SCHEDULED --> ADVERSE
    }

    APPROVED --> PV
    PV --> PRINTING: Report CLEAR
    PRINTING --> DISPATCHED: SpeedPost booked
    DISPATCHED --> [*]
    WITHDRAWN --> [*]
```

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    subgraph Client["🖥️ Browser (Next.js UI)"]
        CP[Citizen Portal]
        OP[Officer Dashboard]
        MAP[Leaflet Map Picker]
    end

    subgraph API["⚙️ Next.js API Routes"]
        AUTH[/auth/*<br/>scrypt + HMAC cookies/]
        APPS[/applications/*<br/>BOLA/IDOR guards/]
        GEO[/geo/*/]
        PAY[/payments/phonepe/*/]
        DL[/digilocker/*/]
        OPR[/operator/review/]
    end

    subgraph Core["🧠 Domain Layer (src/lib)"]
        FSM[State Machine]
        AI[AI Verification Agent]
        CRYPTO[Crypto + Audit Chain]
        STORE[Repository Store]
    end

    subgraph External["🌐 External Services"]
        OSM[OSM Nominatim<br/>+ Overpass]
        GMAPS[Google Maps]
        PHP[PhonePe PG v1]
        MP[MeriPehchaan<br/>DigiLocker]
    end

    DB[(PostgreSQL<br/>9 tables + audit trigger)]

    CP & OP --> AUTH & APPS & OPR
    MAP --> GEO
    CP --> PAY & DL
    APPS --> FSM & AI & STORE
    OPR --> FSM & STORE
    STORE --> CRYPTO --> DB
    GEO --> OSM
    MAP -.-> GMAPS
    PAY <--> PHP
    DL <--> MP
```

---

## 🔐 DigiLocker OAuth 2.0 + PKCE Flow

```mermaid
sequenceDiagram
    autonumber
    actor C as Citizen
    participant UI as PassportAssist UI
    participant API as /api/digilocker
    participant MP as MeriPehchaan

    C->>UI: Click "Authorize DigiLocker"
    UI->>API: POST /authorize
    API->>API: Generate code_verifier + S256 code_challenge
    API-->>UI: Authorize URL
    UI->>MP: Redirect (client_id, code_challenge)
    C->>MP: Login & grant consent
    MP-->>API: GET /callback?code=...
    API->>MP: Exchange code + code_verifier
    MP-->>API: Access token
    API->>MP: /files/issued, /xml/eaadhaar
    MP-->>API: e-Aadhaar XML (KycRes / UidData)
    API->>API: Verify SHA-256 digest + HMAC consent artifact
    API->>API: Run AI verification
    API-->>UI: Documents fetched
```

---

## 💸 PhonePe Payment & UPI QR Flow

```mermaid
sequenceDiagram
    autonumber
    actor C as Citizen
    participant UI as Portal
    participant API as /api/payments/phonepe
    participant PP as PhonePe PG v1

    C->>UI: Pay passport fee
    UI->>API: POST /initiate
    API->>API: X-VERIFY = SHA256(base64 + "/pg/v1/pay" + saltKey)###saltIndex
    API->>PP: /pg/v1/pay
    PP-->>API: PAY_PAGE URL / qrData
    API-->>UI: Redirect or scannable UPI QR
    C->>PP: Pays via any UPI app
    PP-->>API: S2S webhook POST /callback
    API->>API: Timing-safe X-VERIFY validation
    API->>API: Mark PAID_LIVE_PHONEPE + audit entry
    UI->>API: GET /status?merchantTransactionId=...
    API->>PP: /pg/v1/status/{merchantId}/{txnId}
    PP-->>API: SUCCESS
    API-->>UI: Fee Receipt unlocked
```

---

## 🗺️ Police Jurisdiction Geo-Verification

```mermaid
flowchart TD
    A[Citizen enters address<br/>or taps GPS] --> B[Nominatim geocode<br/>/api/geo/search]
    B --> C[Overpass: nearby police stations<br/>/api/geo/police-stations]
    C --> D[Citizen pins station on map]
    D --> E[Haversine distance computed]
    E --> F{Within valid<br/>jurisdiction?}
    F -- Yes --> G[✅ LOCATION_GEO_VERIFIED]
    F -- No --> D
    G --> H[Submission unlocked]
    G -.-> I[Google Maps View & Directions]
```

---

## 🤖 AI Forensic Cross-Verification

```mermaid
flowchart LR
    IN1[Applicant profile] --> AG
    IN2[e-Aadhaar XML data] --> AG
    IN3[Consent artifact] --> AG
    IN4[Geo-verified police distance] --> AG

    subgraph AG["AI Verification Agent"]
        N[Name similarity<br/>fuzzy + middle-name expansion]
        D[DOB consistency]
        S[Signature validity]
        K[Consent integrity]
        G[Jurisdiction distance]
    end

    AG --> V{Verdict}
    V -- Pass --> OK[✅ Auto-cleared for officer]
    V -- Flags --> FL[⚠️ Highlighted for manual review]
```

---

## 🧾 Tamper-Evident Audit Ledger

```mermaid
flowchart LR
    B0["Entry 0<br/>hash₀ = SHA256(data₀)"] --> B1["Entry 1<br/>hash₁ = SHA256(data₁ + hash₀)"]
    B1 --> B2["Entry 2<br/>hash₂ = SHA256(data₂ + hash₁)"]
    B2 --> B3["Entry n<br/>hashₙ = SHA256(dataₙ + hashₙ₋₁)"]
    DB[(PostgreSQL<br/>append-only trigger)] -.blocks UPDATE / DELETE.- B1
```

---

## 🖼️ Screenshots

> 📸 **Add screenshots:** GitHub pe README edit karte time image ko seedha editor mein **drag & drop** karo. GitHub khud link bana dega. Phir neeche wale table mein link paste karo.

| Citizen Portal | Map & Police Verification |
| :-: | :-: |
| _(drag & drop screenshot)_ | _(drag & drop screenshot)_ |

| UPI QR & Fee Receipt | RPO Officer Dashboard |
| :-: | :-: |
| _(drag & drop screenshot)_ | _(drag & drop screenshot)_ |

---

## 🚀 Quick Start

### 1. Install & run locally

```bash
git clone https://github.com/<your-username>/<repo-name>.git
cd <repo-name>
npm install
npm run dev
```

Open **http://localhost:3000**

1. Register a new Citizen account (`Create Citizen Account`) for a clean personal workspace.
2. Create an application, search or detect your GPS address, mark the nearby **Police Station** on the map and verify jurisdiction.
3. Scan or pay via **UPI QR / PhonePe**, book a PSK slot, authorize **DigiLocker**, and submit.
4. Sign in on the **RPO Officer** portal to inspect submitted cases, review cross-verification and AI verdicts, and approve or advance fulfillment stages.

| Role | Email | Password |
| :-- | :-- | :-- |
| 👮 RPO Officer (demo) | `vikram.joshi@passport.gov.in` | `Officer@2026` |

> ⚠️ These are **demo credentials for local sandbox only**. Never reuse them in production.

### 2. Environment setup (plug-and-play live gateways)

```bash
cp .env.example .env.local
```

Configure only what you want to run in live mode. **Omitted keys fall back to Sandbox Mode.**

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

### 3. Production build

```bash
npm run build
npm start
```

---

## 🔌 API Reference

<details>
<summary><b>💳 PhonePe (Payments)</b></summary>

| Method | Endpoint | Purpose |
| :-: | :-- | :-- |
| `POST` | `/api/payments/phonepe/initiate` | Generates live `PAY_PAGE` redirect URL or `qrData` via `X-VERIFY: SHA256(base64 + "/pg/v1/pay" + saltKey)###saltIndex` |
| `POST` | `/api/payments/phonepe/callback` | S2S webhook. Validates `X-VERIFY` against `PHONEPE_SALT_KEY` before marking payment `PAID_LIVE_PHONEPE` |
| `GET` | `/api/payments/phonepe/status?merchantTransactionId=...` | Verifies transaction status with PhonePe `/pg/v1/status/{merchantId}/{merchantTransactionId}` on return |

</details>

<details>
<summary><b>🪪 DigiLocker (OAuth 2.0 + PKCE)</b></summary>

| Method | Endpoint | Purpose |
| :-: | :-- | :-- |
| `POST` | `/api/digilocker/authorize` | Creates `S256` PKCE challenge and returns the MeriPehchaan `/public/oauth2/1/authorize` URL when credentials are set |
| `GET` | `/api/digilocker/callback` | Exchanges code + `code_verifier`, fetches `/public/oauth2/2/files/issued` and `/public/oauth2/1/xml/eaadhaar`, validates demographics, runs AI verification |
| `POST` | `/api/digilocker/consent` · `fetch` · `revoke` | Consent lifecycle for sandbox and live modes |
| `GET` | `/api/integrations/status` | Safe boolean readiness flags (`phonepe.configured`, `digilocker.configured`) shown in the UI and `/api/health` |

</details>

<details>
<summary><b>🔑 Auth & Account</b></summary>

| Method | Endpoint | Purpose |
| :-: | :-- | :-- |
| `POST` | `/api/auth/register` · `/login` · `/logout` | Session lifecycle with HMAC-signed HTTP-only `pp_session` cookie |
| `GET` / `PATCH` | `/api/auth/me` | Profile updates and password rotation after verifying the current `scrypt` hash |

</details>

<details>
<summary><b>📄 Applications, Tracking & Fulfillment</b></summary>

| Method | Endpoint | Purpose |
| :-: | :-- | :-- |
| `GET` | `/api/applications/track?arn=...&dob=...` | PII-safe public milestone status. Never exposes raw Aadhaar, full address, or DigiLocker payloads |
| `DELETE` | `/api/applications/[id]` | Withdraw unsubmitted drafts (`DRAFT` / `DOCUMENTS_PENDING` / `CONSENT_GRANTED` / `DOCUMENTS_FETCHED`) |
| `DELETE` | `/api/applications/[id]/appointment` | Cancel a booked PSK slot before officer review |
| `POST` | `/api/applications/[id]/police-case` | RBAC-protected officer actions: `DISPATCHED_TO_STATION`, `FIELD_VISIT_SCHEDULED`, `CLEAR`, `ADVERSE` |
| `POST` | `/api/operator/review` | Atomic RPO decision recording |

</details>

<details>
<summary><b>🗺️ Geo</b></summary>

| Method | Endpoint | Purpose |
| :-: | :-- | :-- |
| `GET` | `/api/geo/search` | Nominatim + India directory geocoding |
| `GET` | `/api/geo/police-stations` | Overpass nearby police-station discovery |

</details>

---

## 🧪 Testing

```bash
npx vitest run
```

**12 test suites · 53 tests**

| Suite | Tests | Covers |
| :-- | :-: | :-- |
| `state-machine.test.ts` | 8 | Workflow FSM transitions |
| `digilocker-adapter.test.ts` | 8 | Live / mock adapter behaviour |
| `crypto-audit.test.ts` | 6 | Hashing, HMAC, audit chain |
| `api-resilience.test.ts` | 6 | API error handling |
| `domain-models.test.ts` | 5 | Domain validation |
| `ai-agent-and-dynamic-digilocker.test.ts` | 4 | AI agent and dynamic DigiLocker |
| `store-integration.test.ts` | 3 | Repository persistence |
| `digilocker-live-xml.test.ts` | 3 | UIDAI `<KycRes>` XML parser, RFC 7636 PKCE, integration status |
| `payments-phonepe-qr.test.ts` | 3 | PhonePe `X-VERIFY` pay/status/webhook, UPI QR data URL |
| `account-and-fulfillment.test.ts` | 3 | Password rotation, PII-safe tracking, slot cancel, police case progression |
| `auth-and-geo.test.ts` | 2 | Registration, session isolation, Haversine, map verification |
| `security-ownership.test.ts` | 2 | BOLA/IDOR enforcement |

---

## 🛡️ Security Highlights

- 🔒 `scrypt` password hashing with timing-safe comparison
- 🍪 HMAC-SHA256 signed, HTTP-only session cookies
- 🚧 Strict ownership checks (BOLA/IDOR) on every application endpoint, plus RBAC for officer actions
- 🔑 RFC 7636 `S256` PKCE for DigiLocker OAuth
- 🧮 Timing-safe `X-VERIFY` validation on PhonePe webhooks
- 🙈 PII-safe public ARN tracker, no raw Aadhaar exposure
- 📜 Append-only, hash-chained audit ledger enforced by a database trigger

---

## 📁 Repository Structure

```
├── db/schema.sql                          # PostgreSQL DDL (9 relational tables + append-only audit trigger)
├── prisma/schema.prisma                   # Prisma ORM schema
├── .env.example                           # Environment template (PhonePe, DigiLocker, Session Secret)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/                      # register, login, logout, me
│   │   │   ├── applications/              # CRUD, verify-location, readiness, ai-verify, status, docs, payment, police-case, track
│   │   │   ├── digilocker/                # authorize (PKCE), callback, consent, fetch, revoke, personas
│   │   │   ├── geo/                       # search, nearby police stations
│   │   │   ├── integrations/status/       # Live vs sandbox readiness
│   │   │   ├── payments/phonepe/          # initiate, callback, status
│   │   │   ├── operator/review/           # Atomic RPO decision
│   │   │   └── audit-logs/, notifications/, health/, stats/, seed/reset/
│   │   └── page.tsx                       # Auth gate, return reconciler, workspaces
│   ├── components/
│   │   ├── auth/                          # AuthScreen, AccountSettingsModal
│   │   ├── map/                           # LeafletMapCanvas, LocationPoliceMapPicker
│   │   ├── applicant/                     # Portal, TrackArnModal, FeeReceiptModal, ApplicationSlipModal, TrackingTimeline, ...
│   │   ├── operator/                      # OperatorDashboard
│   │   └── ai/, audit/, notifications/, docs/, ui/
│   └── lib/
│       ├── auth/session.ts                # scrypt hashing & HMAC cookies
│       ├── geo/service.ts                 # Geocoding, Overpass, Haversine
│       ├── payments/                      # PhonePe client & UPI QR generator
│       ├── digilocker/                    # Factory, live adapter, XML parser, mock adapter
│       ├── ai/verification-agent.ts       # Forensic verification agent
│       ├── db/store.ts                    # Persistence, audit chain
│       └── state-machine/, domain/, api/, utils/, validations/
└── tests/                                 # 12 Vitest files (53 passing tests)
```

---

## 🤝 Contributing

1. Fork the repo and create a feature branch: `git checkout -b feat/your-feature`
2. Run `npx vitest run` and make sure all tests pass
3. Open a pull request describing your change

---

<div align="center">

Made with ❤️ for simpler, safer passport services

⭐ **Star this repo if you found it useful!**

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=12,20,24&height=120&section=footer" width="100%" alt="footer"/>

</div>
