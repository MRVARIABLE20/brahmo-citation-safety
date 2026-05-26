# Brahmo Citation Safety - Architecture

This document breaks down the end-to-end architecture and individual subprocesses of the Brahmo Citation Safety application.

## End-to-End Workflow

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
