# Citation Safety Engine

AI Legal Assistant with hallucination detection for Indian law — built with Next.js, Supabase, and Indian Kanoon API.

## What It Does

- Extracts Indian legal citations from AI output (SCC, AIR, SCC OnLine, Cri LJ, SCR, MANU)
- Detects hallucinated citations with deterministic pre-filter rules
- Verifies citations live against Indian Kanoon API with Supabase caching
- Converts old IPC/CrPC/IEA sections → BNS/BNSS/BSA
- Side-by-side comparison: Generic AI vs Citation-Verified AI

---

## Setup

### 1. Prerequisites

- Node.js v18+
- A [Supabase](https://supabase.com) account (free)
- An LLM API key (Anthropic / OpenAI / Google Gemini — free tier sufficient)
- An [Indian Kanoon](https://api.indiankanoon.org/signup/) API key (₹500 free credit)

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment

Copy `.env.local.example` to `.env.local` and fill in your keys:

```bash
cp .env.local.example .env.local
```

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
LLM_API_KEY=your_llm_key          # sk-ant-... / sk-... / AIza...
INDIAN_KANOON_API_KEY=your_ik_key
```

### 4. Set up Supabase database

In your Supabase project → **SQL Editor**, run these two files in order:

```
supabase/schema.sql   ← Creates 3 tables
supabase/seed.sql     ← Loads 6 citation patterns + 30 section mappings
```

Verify in **Table Editor**: `section_mappings` should have 30 rows, `citation_patterns` should have 6 rows.

### 5. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Project Structure

```
src/
├── app/
│   ├── page.tsx                        ← Main demo page
│   └── api/
│       ├── citation-check/route.ts     ← Full citation pipeline
│       ├── normalize-sections/route.ts ← IPC→BNS conversion
│       ├── llm/route.ts                ← Multi-provider LLM (generic + enhanced)
│       └── indian-kanoon/route.ts      ← IK API proxy
└── lib/
    ├── citation-extractor.ts           ← 6 Indian citation regex patterns
    ├── hallucination-detector.ts       ← 4 deterministic pre-filter rules
    ├── citation-verifier.ts            ← IK API verification + Supabase cache
    ├── section-normalizer.ts           ← 30 IPC/CrPC/IEA → BNS/BNSS/BSA mappings
    ├── citation-annotator.ts           ← Badge insertion + report generation
    ├── supabase.ts
    └── types.ts
supabase/
├── schema.sql
└── seed.sql
docs/
└── architecture.md
```

## LLM Provider Detection

The app auto-detects your LLM provider from the key prefix:

| Key prefix | Provider | Model |
|---|---|---|
| `sk-ant-` | Anthropic | claude-3-5-haiku-20241022 |
| `AIza` | Google Gemini | gemini-1.5-flash |
| `sk-` (default) | OpenAI | gpt-4o-mini |

