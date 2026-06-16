# Brahmo Citation Safety Engine

AI Legal Assistant with hallucination detection for Indian law — built with Next.js, Supabase, and Indian Kanoon API.

---

## The Problem — Why This Exists

Imagine you ask a very smart robot to write a legal document for you. The robot writes beautifully — but it **makes up fake court cases** and presents them as real ones. It even gives them realistic-sounding names and numbers so nobody notices.

In everyday life, that is annoying. **In law, it is catastrophic.** A lawyer who submits a fake case citation to a judge can face contempt of court, disbarment, and their client can lose the case entirely.

This is called **AI hallucination** — and it happens with every major AI model today, including GPT-4, Claude, and Gemini. They confidently invent Indian Supreme Court cases that have never existed.

**Brahmo Citation Safety Engine** sits between the AI and the lawyer. It reads the AI's output, finds every legal citation, and checks each one against India's real court database before the lawyer ever sees the document.

---

## What This Tool Does (Plain English)

Think of it like a **spell-checker, but for fake court cases**.

Here is what happens when you paste an AI-generated legal draft into this tool:

1. **It finds all the court case references** — things like `(2021) 3 SCC 450` or `AIR 2019 SC 100`. These are called **citations**.

2. **It cleans them up** — if the AI wrote the citation in a slightly wrong format, the tool corrects it automatically.

3. **It does a quick sanity check** — if the AI claims a case is from the year 2028, the tool knows that is impossible and flags it immediately, without even looking it up.

4. **It checks them against a real database** — it searches Indian Kanoon, a database of 25+ million real Indian court judgments, to see if the case actually exists.

5. **It checks the names** — sometimes the AI gets the citation number right but attaches the wrong people's names to it. The tool catches that too.

6. **It converts old laws to new ones** — India replaced the IPC (Indian Penal Code) with the BNS (Bharatiya Nyaya Sanhita) in 2024. If the AI uses the old law numbers, the tool alerts the lawyer with the correct new ones.

7. **It highlights everything in colour** — green for real, red for fake, yellow for suspicious — so the lawyer can see problems at a glance.

---

## Key Concepts Explained

### What Is a Legal Citation?

A legal citation is a short code that points to a specific court judgment. It is like a book's ISBN number — it uniquely identifies the case.

**Example:** `(2021) 10 SCC 1`  
This means: year 2021, volume 10 of the Supreme Court Cases reporter, page 1.

If a lawyer cites this in court, the judge can look it up immediately to verify it. If the citation is fake, there is nothing to look up — and the lawyer is in serious trouble.

### What Is a Hallucination?

When an AI "hallucinates", it generates text that sounds completely convincing but is factually wrong. In legal drafting, this means the AI invents court cases — with realistic names, years, and citation numbers — that never actually happened.

This is not the AI lying on purpose. It simply does not know what is real. It has learned the *format* of citations perfectly but has no way to verify whether the specific case it is generating actually exists.

### The 6 Indian Citation Formats Supported

| Format | Example | What It Means |
|---|---|---|
| SCC | `(2024) 3 SCC 45` | Supreme Court Cases reporter, vol. 3, page 45 |
| AIR | `AIR 2023 SC 100` | All India Reporter, Supreme Court, page 100 |
| SCC OnLine | `2024 SCC OnLine SC 500` | SCC Online database reference |
| Cri LJ | `2023 Cri LJ 1234` | Criminal Law Journal, page 1234 |
| SCR | `[2022] 1 SCR 100` | Supreme Court Reports (official), vol. 1, page 100 |
| MANU | `MANU/SC/0123/2024` | Manupatra database reference |

### The IPC → BNS Law Reform (Why It Matters)

In 2024, India replaced three major criminal laws with new ones:

| Old Law | New Law | Effective |
|---|---|---|
| Indian Penal Code (IPC), 1860 | Bharatiya Nyaya Sanhita (BNS), 2023 | 1 July 2024 |
| Code of Criminal Procedure (CrPC), 1973 | Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023 | 1 July 2024 |
| Indian Evidence Act (IEA), 1872 | Bharatiya Sakshya Adhiniyam (BSA), 2023 | 1 July 2024 |

Because AI models were trained before 2024, they still write `IPC Section 302` instead of `BNS Section 101`. Using the old section numbers in a post-July 2024 legal document is a substantive error. The tool detects all such references and alerts the lawyer with the correct new section.

This tool covers **21 IPC → BNS mappings, 8 CrPC → BNSS mappings, and 1 IEA → BSA mapping** (30 total).

### What the Status Labels Mean

After checking, each citation gets one of these labels:

| Label | Colour | What It Means |
|---|---|---|
| **VERIFIED** | Green | Found in Indian Kanoon, and the case name matches |
| **CORRECTED** | Blue | Found in Indian Kanoon after reformatting the citation |
| **NAME_MISMATCH** | Orange | The citation number exists, but the AI attached the wrong case name to it |
| **UNVERIFIED** | Yellow | Could not be found in Indian Kanoon (may be fake or too obscure) |
| **REMOVED** | Red | Mathematically impossible — flagged before any lookup was made |

### The 4 Hallucination Pre-Filter Rules

Before spending money on an API call, the tool checks 4 logical rules. If any rule fails, the citation is immediately marked **REMOVED** — no network call needed:

| Rule | What It Checks | Example It Catches |
|---|---|---|
| **Future year** | Year > 2026 | `(2028) 3 SCC 10` — cannot exist yet |
| **Impossible SCC/SCR volume** | Volume number > 25 | `(2023) 47 SCC 1` — SCC only publishes ~15 volumes/year |
| **Impossible page number** | Page number > 5000 | `AIR 2020 SC 99999` — no reporter has this many pages |
| **Pre-modern date** | Year < 1900 | `AIR 1850 SC 1` — Indian law reports did not exist before 1900 |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 + React 19 + Tailwind CSS v4 |
| Backend | Next.js API Routes (Edge-compatible) |
| Database / Cache | Supabase (PostgreSQL) |
| Citation Verification | Indian Kanoon API — 25M+ Indian judgments (1950–present) |
| LLM | Anthropic / OpenAI / Google Gemini (auto-detected from API key) |
| Language | TypeScript 5 |
| Tests | Jest + ts-jest |

---

## Data Sources

### Indian Kanoon API
- **Coverage:** Supreme Court, High Courts, and Tribunals — judgments from 1950 to present (25M+ documents)
- **Used for:** Searching citations (`/search/`), fetching case titles and authority scores (`/docmeta/`)
- **Cost:** ₹0.50 per search call, ₹0.30 per metadata call — results are cached in Supabase to avoid repeat charges

### Supabase Database
Three tables power the pipeline at runtime:

| Table | Rows | Purpose |
|---|---|---|
| `citation_patterns` | 6 | Regex rules for each of the 6 citation formats |
| `section_mappings` | 30 | IPC/CrPC/IEA → BNS/BNSS/BSA conversion table |
| `verification_cache` | grows at runtime | Stores past Indian Kanoon results so repeated citations are free |

**Sources for the mapping data:** Ministry of Home Affairs gazette notifications, PRS Legislative Research comparative analysis, Bar Council of India circulars, and Supreme Court of India citation style guides.

### Fallback Behaviour
If Supabase is unavailable, the pipeline falls back to hardcoded in-memory constants (6 regex patterns in `citation-extractor.ts`, 30 mappings in `section-normalizer.ts`). Citation extraction and section normalization work at 100% uptime even without a database connection.

---

## End-to-End Setup

### Prerequisites

- **Node.js v18+** — [nodejs.org](https://nodejs.org)
- **Supabase account** (free tier is enough) — [supabase.com](https://supabase.com)
- **LLM API key** — Anthropic, OpenAI, or Google Gemini (free tier is sufficient)
- **Indian Kanoon API key** — [api.indiankanoon.org/signup](https://api.indiankanoon.org/signup/) (₹500 free credit included on sign-up)

---

### Step 1 — Clone the repository

```bash
git clone https://github.com/MRVARIABLE20/brahmo-citation-safety.git
cd brahmo-citation-safety
```

---

### Step 2 — Install dependencies

```bash
npm install
```

---

### Step 3 — Get Your API Keys

You need 4 sets of credentials before you can fill in the `.env.local` file. Here is exactly where to get each one.

---

#### A. Supabase Keys (Free)

Supabase is the database. You need 3 values from it.

1. Go to [supabase.com](https://supabase.com) and click **Start your project** — sign in with GitHub.
2. Click **New Project**, give it a name (e.g. `brahmo`), choose a region, set a database password, and click **Create new project**. Wait ~1 minute for it to provision.
3. In your project dashboard, go to **Project Settings** (gear icon, bottom-left) → **Data API**.
4. You will see:
   - **Project URL** → this is your `NEXT_PUBLIC_SUPABASE_URL`
   - **Project API keys** → copy the `anon` / `public` key → this is your `NEXT_PUBLIC_SUPABASE_ANON_KEY`
5. For the `SUPABASE_SERVICE_KEY` (only needed for the one-time seed script): on the same page, copy the `service_role` key (click the eye icon to reveal it). Keep this private — never expose it in frontend code.

```
NEXT_PUBLIC_SUPABASE_URL       → Project Settings → Data API → Project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY  → Project Settings → Data API → anon / public key
SUPABASE_SERVICE_KEY           → Project Settings → Data API → service_role key
```

---

#### B. LLM API Key — pick ONE provider

You only need one of the three options below. All have free tiers sufficient for testing.

**Option 1 — Anthropic (Claude)**
1. Go to [console.anthropic.com](https://console.anthropic.com) and create an account.
2. Click **API Keys** in the left sidebar → **Create Key**.
3. Copy the key — it starts with `sk-ant-`. This is your `LLM_API_KEY`.
4. New accounts get free credits. No credit card required initially.

**Option 2 — OpenAI (GPT)**
1. Go to [platform.openai.com](https://platform.openai.com) and create an account.
2. Click your profile icon (top-right) → **API Keys** → **Create new secret key**.
3. Copy the key — it starts with `sk-`. This is your `LLM_API_KEY`.
4. You will need to add a small amount of credit ($5 minimum) to make API calls.

**Option 3 — Google Gemini (Free)**
1. Go to [aistudio.google.com/apikey](https://aistudio.google.com/apikey) and sign in with a Google account.
2. Click **Create API Key** → select a Google Cloud project (or create one).
3. Copy the key — it starts with `AIza`. This is your `LLM_API_KEY`.
4. Gemini has a generous free tier with no billing required.

> **Recommendation if you are just testing:** Use Google Gemini — it is completely free and requires no payment method.

---

#### C. Indian Kanoon API Key (₹500 Free Credit)

Indian Kanoon is the legal database that verifies the citations.

1. Go to [api.indiankanoon.org](https://api.indiankanoon.org) and click **Sign Up**.
2. Fill in your name, email, and intended use (e.g. "Legal tech research / citation verification tool").
3. Submit the form. The Indian Kanoon team reviews applications manually — approval usually takes **1–3 business days**.
4. Once approved, you will receive an email with your API key.
5. Your account starts with **₹500 free credit** (approximately 1000 citation lookups).

> **Note:** Each citation verification costs ₹0.50 for the search + ₹0.30 for the metadata fetch = ₹0.80 per new citation. Citations are cached in Supabase after the first lookup, so repeated citations are completely free.

---

### Step 4 — Configure environment variables (`.env.local`)

Copy the example file and fill in your keys:

```bash
cp .env.local.example .env.local
```

Open `.env.local` and set:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

LLM_API_KEY=your_llm_key          # sk-ant-... (Anthropic)  /  sk-... (OpenAI)  /  AIza... (Gemini)
INDIAN_KANOON_API_KEY=your_ik_key

# Required only for the one-time DB seed script (scripts/db-setup.mjs)
SUPABASE_SERVICE_KEY=your_supabase_service_role_key
```

#### LLM Provider Auto-Detection

The app detects your provider automatically from the key prefix — no extra config needed:

| Key prefix | Provider | Model used |
|---|---|---|
| `sk-ant-` | Anthropic | `claude-3-5-haiku-20241022` |
| `AIza` | Google Gemini | `gemini-1.5-flash` |
| `sk-` (default) | OpenAI | `gpt-4o-mini` |

---

### Step 5 — Set up the Supabase database

1. Go to your Supabase project → **SQL Editor**
2. Run the two files below **in order**:

```
supabase/schema.sql   ← Creates 3 tables: citation_patterns, section_mappings, verification_cache
supabase/seed.sql     ← Loads 6 citation patterns + 30 IPC→BNS section mappings
```

3. Verify in **Table Editor**:
   - `citation_patterns` → 6 rows
   - `section_mappings` → 30 rows
   - `verification_cache` → 0 rows (populated automatically at runtime)

---

### Step 6 — Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

Paste any AI-generated Indian legal text into the input box and click **Check Citations**.

---

### Optional — Run tests

```bash
npm test
```

Covers citation extraction, all 4 hallucination pre-filter rules, and section normalizer mappings.

---

## Project Structure

```
brahmo-citation-safety/
├── src/
│   ├── app/
│   │   ├── page.tsx                        ← Main UI page
│   │   └── api/
│   │       ├── citation-check/route.ts     ← Full citation pipeline (extract → verify → annotate)
│   │       ├── normalize-sections/route.ts ← IPC → BNS conversion
│   │       ├── llm/route.ts                ← Multi-provider LLM proxy (generic + enhanced)
│   │       └── indian-kanoon/route.ts      ← Indian Kanoon API proxy
│   ├── components/
│   │   ├── CitationAlerts.tsx              ← Per-citation status badges
│   │   ├── VerificationReport.tsx          ← Accuracy bar, stats grid, top precedents
│   │   ├── SectionAlerts.tsx               ← IPC → BNS warnings
│   │   ├── MatterCard.tsx
│   │   └── ResponseComparison.tsx
│   └── lib/
│       ├── citation-extractor.ts           ← 6 Indian citation regex patterns + canonicaliser
│       ├── hallucination-detector.ts       ← 4 deterministic pre-filter rules
│       ├── citation-verifier.ts            ← Indian Kanoon API verification + Supabase cache
│       ├── section-normalizer.ts           ← 30 IPC/CrPC/IEA → BNS/BNSS/BSA mappings
│       ├── citation-annotator.ts           ← Badge injection + report generation
│       ├── supabase.ts                     ← Supabase client
│       └── types.ts                        ← Shared TypeScript types
├── supabase/
│   ├── schema.sql                          ← Database schema
│   └── seed.sql                            ← Seed data (patterns + mappings)
├── __tests__/                              ← Jest unit tests
├── .env.local.example
└── package.json
```

---

## Architecture

This section breaks down the end-to-end architecture and each subprocess of the pipeline.

### End-to-End Workflow

> **Colour legend:** 🔵 User/Input · 🟣 Frontend · 🟢 Process/Success · 🟡 Database · 🟠 External API · 🔴 Failure/Removed · 🟨 Warning

```mermaid
flowchart TD
    classDef input    fill:#bfdbfe,stroke:#2563eb,stroke-width:2px,color:#000
    classDef frontend fill:#e0e7ff,stroke:#6366f1,stroke-width:2px,color:#000
    classDef db       fill:#fef9c3,stroke:#ca8a04,stroke-width:2px,color:#000
    classDef process  fill:#d1fae5,stroke:#059669,stroke-width:2px,color:#000
    classDef decision fill:#fed7aa,stroke:#b45309,stroke-width:2px,color:#000
    classDef fail     fill:#fecaca,stroke:#dc2626,stroke-width:2px,color:#000
    classDef warn     fill:#fef08a,stroke:#f59e0b,stroke-width:2px,color:#000
    classDef success  fill:#bbf7d0,stroke:#16a34a,stroke-width:2px,color:#000
    classDef output   fill:#f3e8ff,stroke:#9333ea,stroke-width:2px,color:#000
    classDef external fill:#ffedd5,stroke:#ea580c,stroke-width:2px,color:#000

    U([User pastes AI-generated legal draft]):::input
    U --> FE

    FE[Next.js Frontend - page.tsx]:::frontend
    FE -->|POST /api/citation-check| ROUTE

    ROUTE[API Route Handler\n/api/citation-check/route.ts]:::process

    ROUTE --> EXT_LOAD
    subgraph EXT ["3A - Citation Extractor"]
        EXT_LOAD[(Load Regex Patterns from Supabase DB)]:::db
        EXT_LOAD --> EXT_SCAN[Scan text with 6 RegExp patterns\nSCC, AIR, MANU, SCC OnLine, Cri LJ, SCR]:::process
        EXT_SCAN --> EXT_CANON[Canonicalise format\ne.g. AIR 2024 Delhi to AIR 2024 Del]:::process
        EXT_CANON --> EXT_NAME[extractSuggestedCaseName\nScan 150 chars back for X v. Y]:::process
        EXT_NAME --> EXT_OUT([ExtractedCitation Array\nraw, canonical, year, index, suggestedName]):::success
    end

    ROUTE --> NORM_LOAD
    subgraph NORM ["3B - Section Normalizer"]
        NORM_LOAD[(Load IPC to BNS mappings from Supabase DB)]:::db
        NORM_LOAD --> NORM_SCAN[Scan for IPC references\ne.g. IPC 302, IPC 420]:::process
        NORM_SCAN --> NORM_MAP[Map to BNS equivalent\ne.g. IPC 302 to BNS 101]:::process
        NORM_MAP --> NORM_OUT([SectionAlert Array - Old law to New law]):::warn
    end

    EXT_OUT --> PRE
    subgraph PRE ["4 - Hallucination Pre-filter"]
        PRE_CHECK{Does citation year exceed\ncurrent year or impossible volume?}:::decision
        PRE_CHECK -->|YES - Clearly fake| PRE_FAIL[Mark pre-filter = true\nStatus REMOVED\nNo API call made]:::fail
        PRE_CHECK -->|NO - Plausible| PRE_PASS([Pass to Verifier]):::success
    end

    PRE_PASS --> VER_CACHE
    PRE_FAIL --> VER_CACHE
    subgraph VER ["5 - Citation Verifier"]
        VER_CACHE[(Check Supabase verification_cache)]:::db
        VER_CACHE --> VER_HIT{Cache hit?}:::decision
        VER_HIT -->|NO - Must query API| VER_IK[Indian Kanoon API\nRs 0.50 per call]:::external
        VER_IK --> VER_FOUND{Found in Kanoon?}:::decision
        VER_FOUND -->|NO| VER_UNVER[Mark UNVERIFIED]:::warn
        VER_FOUND -->|YES| VER_META[Fetch title and numcitedby\nRs 0.30 per call]:::external
        VER_META --> VER_SAVE[(Save to cache)]:::db
        VER_SAVE --> VER_NC{Name matches\nKanoon title?}:::decision
        VER_HIT -->|YES - Free result| VER_NC
        VER_NC -->|YES| VER_V[Mark VERIFIED or CORRECTED]:::success
        VER_NC -->|NO| VER_NM[Mark NAME_MISMATCH]:::warn
    end

    VER_V --> ANN_S
    VER_NM --> ANN_S
    VER_UNVER --> ANN_S
    PRE_FAIL --> ANN_S
    subgraph ANN ["6 - Citation Annotator"]
        ANN_S[Sort annotations back-to-front]:::process
        ANN_S --> ANN_BADGE[Inject status badge per citation]:::process
        ANN_BADGE --> ANN_RANK[Sort by numcitedby\nTop 3 authoritative precedents]:::process
        ANN_RANK --> ANN_MATH[Calculate accuracyPercent,\nestimatedCostINR, nameMismatch count]:::process
        ANN_MATH --> ANN_OUT([CitationReport JSON\nverified, corrected, removed, nameMismatch]):::success
    end

    NORM_OUT --> RESP
    ANN_OUT --> RESP
    RESP[Assemble final JSON response]:::process
    RESP -->|HTTP 200 JSON| FE2

    FE2[Next.js sets React state\nsetReport, setEnhancedResponse, setSectionAlerts]:::frontend
    FE2 --> UI_REPORT[VerificationReport.tsx\nAccuracy bar, Stats grid, Top precedents]:::output
    FE2 --> UI_ALERTS[CitationAlerts.tsx\nProblems first, Verified collapsed]:::output
    FE2 --> UI_ANNOTATED[Annotated Text Panel\nInline badges on every citation]:::output
```

## Subprocesses Explained (Beginner-Friendly & Technical Details)

### 1. Citation Extractor & Pre-Filtering Process

**What it does (Beginner):** It acts like an intelligent "Find and Replace" tool combined with a bouncer at a club door.
**Technical Under-the-hood:** This runs in completely isolated Next.js edge-friendly logic. The extractor relies on the `loadPatterns()` utility to fetch regex patterns (e.g., specific rules for Supreme Court Cases (SCC), All India Reporter (AIR), MANU, etc.) from the Supabase `citation_patterns` table. The process captures the index of citations, allowing `extractSuggestedCaseName()` to dynamically substring and extract the case names right before the citation using robust boundary logic.

- **Finds the citations:** We store standard "patterns" in a database. The extractor reads the AI's raw text and catches anything that looks like a legal citation using Javascript RegExp.
- **Cleans them up:** If the AI typed `AIR 2024 Delhi 234`, our code instantly scrubs it into the official abbreviation format: `AIR 2024 Del 234` through canonicalization maps securely defined in `citation-extractor.ts`.
- **Collects the names:** It smartly scans backward 150 characters to grab the human party names involved (e.g. "Siddharth v. State of UP"). Wait, what if there's an abbreviation like "v."? We filter that out!
- **The Bouncer (Pre-filter):** Before spending money asking the internet if the citation exists, it does a sanity check in `hallucination-detector.ts`. Did the AI invent a case from the year 2028? If so, immediately throw it in the trash as a "REMOVED" hallucination safely preventing junk API calls.

```mermaid
flowchart TD
    classDef input fill:#e1f5fe,stroke:#3b82f6,stroke-width:2px,color:#000
    classDef db fill:#fef3c7,stroke:#0ea5e9,stroke-width:2px,color:#000
    classDef process fill:#d1fae5,stroke:#059669,stroke-width:2px,color:#000
    classDef decision fill:#fed7aa,stroke:#b45309,stroke-width:2px,color:#000
    classDef fail fill:#fee2e2,stroke:#ef4444,stroke-width:2px,color:#000
    classDef success fill:#dcfce7,stroke:#10b981,stroke-width:2px,color:#000

    subgraph Extractor_PreFilter ["Step 1 - Citation Extractor and Pre-filtering"]
        Start1([Raw Text from LLM]):::input --> DB1[(Supabase DB - Regex Rules)]:::db
        DB1 --> Find[Search text for legal citations]:::process
        Find --> Clean[Canonicalise citation format]:::process
        Clean --> FindName[Extract nearest Case Name]:::process
        FindName --> CheckLogic{Is Year or Volume Impossible?}:::decision
        CheckLogic -->|Yes| Trash[Mark REMOVED - Hallucination]:::fail
        CheckLogic -->|No| Keep([Send to Verifier]):::success
    end
```

### 2. Citation Verifier Process (The Fact-Checker)

**What it does (Beginner):** It takes the clean list of citations and verifies them against the real laws on the internet.
**Technical Under-the-hood:** This is handled in `citation-verifier.ts`. It leverages standard HTTP POST/GET requests to the proprietary Indian Kanoon API endpoint (fetching metadata using `/docmeta/`). To avoid network latency and limit the strict ₹0.5/call API fees, it implements a highly aggressive Supabase-powered `verification_cache`. It maps `VERIFIED`, `CORRECTED`, `NAME_MISMATCH`, and `UNVERIFIED` tags to an exported Typescript `VerificationResult` definition.

- **Checks the local stash:** A single API call to check the internet costs money. So first, the code hits the Supabase Database (`verification_cache` table) via `getCached()`. If someone verified `(2021) 10 SCC 1` yesterday, we reuse yesterday's answer for free and shave 300ms off loading time.
- **Verifies with Kanoon:** If it's a completely new citation, it explicitly passes the string against Kanoon's `/search/` querying pipeline asynchronously using `Promise.all` across the `verifyCitationsParallel()` mapped iterations.
- **Catches the tricky lies (Name Mismatch):** AI models often hallucinate proper nouns attached to accurate citations. We utilize a `titlesMatch()` heuristic boolean algorithm to parse Kanoon's metadata against the Extractor's grabbed string. If it differs drastically, we throw a `NAME_MISMATCH` alert to avoid the user citing opposing case law.

```mermaid
flowchart TD
    classDef input fill:#e1f5fe,stroke:#3b82f6,stroke-width:2px,color:#000
    classDef db fill:#fef3c7,stroke:#0ea5e9,stroke-width:2px,color:#000
    classDef api fill:#fde68a,stroke:#d97706,stroke-width:2px,color:#000
    classDef decision fill:#fed7aa,stroke:#b45309,stroke-width:2px,color:#000
    classDef success fill:#dcfce7,stroke:#10b981,stroke-width:2px,color:#000
    classDef warn fill:#fef08a,stroke:#f59e0b,stroke-width:2px,color:#000

    subgraph Verifier ["Step 2 - Citation Verifier - The Fact-Checker"]
        Start2([Cleaned Citation]):::input --> Cache[(Supabase DB - Cache)]:::db
        Cache --> Found{Exists in Cache?}:::decision
        Found -->|Yes| NameCheck
        Found -->|No| API[Query Indian Kanoon API]:::api
        API --> APIFound{Found in Kanoon?}:::decision
        APIFound -->|No| Unverified[Mark UNVERIFIED]:::warn
        APIFound -->|Yes| Save[(Save titles to Cache)]:::db
        Save --> NameCheck{Does LLM Name match Kanoon Title?}:::decision
        NameCheck -->|Yes| V[Mark VERIFIED]:::success
        NameCheck -->|No| NM[Mark NAME_MISMATCH]:::warn
    end
```

### 3. Annotator & Reporting Process (The Highlighter)

**What it does (Beginner):** It takes all the hard math and fact-checking from the backend and formats it beautifully for the user to read.
**Technical Under-the-hood:** This represents the final merging boundary (`citation-annotator.ts`). The script sorts the extracted annotations backwards (to ensure safe string slicing without colliding text indices) and inserts custom Tailwind-mapped UI `<span>` badges securely back into the raw LLM prompt. This returns structured JSON containing heavily typed analytics (`accuracyPercent`, `estimatedCostINR`).

- **Highlights the text:** It injects specific styled JSX tags sequentially into the original raw text block. For example, it turns a good citation into a bright green `VERIFIED` tag.
- **Does the accounting:** It iterates against a strictly-typed Typescript record to calculate exactly how many citations passed the test to give an "Accuracy Percentage" and calculates Kanoon's exact `.numcitedby` to inject authority scores explicitly.
- **Calculates the bill:** It tallies up exactly how many times it bypassed the Cache hitting the API servers, rendering exactly how much INR currency was burned.
- **React Frontend Rendering:** All this visual HTML and math is sent back forward (as a resolved Promise) to React's `page.tsx` state to drive visual `VerificationReport` and `CitationAlerts` components.

```mermaid
flowchart TD
    classDef input fill:#e1f5fe,stroke:#3b82f6,stroke-width:2px,color:#000
    classDef process fill:#d1fae5,stroke:#059669,stroke-width:2px,color:#000
    classDef success fill:#dcfce7,stroke:#10b981,stroke-width:2px,color:#000

    subgraph Annotator ["Step 3 - Annotator and Reporter"]
        Results([Verified Results]):::input --> Combine[Wrap citations in colour badges]:::process
        Combine --> Math[Calculate Metrics - Total, Verified, Fakes]:::process
        Math --> Percent[Calculate Accuracy Percentage]:::process
        Math --> Cost[Calculate API Cost - Rs 0.5 per call]:::process
        Percent --> Output([Send Annotated HTML and Report to UI]):::success
        Cost --> Output
    end
```
