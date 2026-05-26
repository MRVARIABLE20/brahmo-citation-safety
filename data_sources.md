# Data Sources

This document describes every external data source used in the Brahmo Citation Safety Engine.

---

## 1. Indian Kanoon API
- **URL:** https://api.indiankanoon.org
- **Purpose:** Live verification of extracted legal citations against a database of 25+ million Indian court judgements and legal documents.
- **Data used:** Case search (`/search/`), document metadata (`/docmeta/`), citation count (`citedby` field for authority ranking).
- **Key:** Provided via `INDIAN_KANOON_API_KEY` environment variable.
- **Coverage:** Supreme Court, High Courts, Tribunals — judgements from 1950 to present.

---

## 2. Supabase (PostgreSQL)
- **URL:** https://ehljadnswmaezwplxfpl.supabase.co
- **Purpose:** Stores two structured datasets used by the pipeline at runtime.

### Table: `citation_patterns` (6 rows)
Regex patterns for the six standard Indian legal citation formats.

| Format | Example | Source Law |
|---|---|---|
| SCC | (2024) 3 SCC 45 | Supreme Court Reports, LexisNexis |
| AIR | AIR 2023 SC 100 | All India Reporter |
| SCC OnLine | 2024 SCC OnLine SC 500 | SCC Online database |
| Cri LJ | 2023 Cri LJ 1234 | Criminal Law Journal |
| SCR | [2022] 1 SCR 100 | Supreme Court Reports (official) |
| MANU | MANU/SC/0123/2024 | Manupatra |

**Source:** Citation formats researched from:
- The Supreme Court of India style guide
- *SCC Online* editorial conventions (www.scconline.com)
- *Indian Law Review* citation standards
- *National Law University* citation manuals

### Table: `section_mappings` (30 rows)
Mappings from repealed legislation to its replacement under the 2023 criminal law reforms.

| Old Law | New Law | Coverage |
|---|---|---|
| Indian Penal Code (IPC), 1860 | Bharatiya Nyaya Sanhita (BNS), 2023 | 21 sections mapped |
| Code of Criminal Procedure (CrPC), 1973 | Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023 | 8 sections mapped |
| Indian Evidence Act (IEA), 1872 | Bharatiya Sakshya Adhiniyam (BSA), 2023 | 1 section mapped |

**Source:** Mapping table researched from:
- Ministry of Home Affairs, Government of India — official gazette notifications (2023)
- *PRS Legislative Research* comparative analysis: https://prsindia.org/billtrack/the-bharatiya-nyaya-sanhita-2023
- Bar Council of India circulars on the new criminal laws (effective 1 July 2024)
- *Live Law* and *Bar & Bench* section-by-section transition guides

---

## 3. OpenAI API (GPT-4o)
- **URL:** https://api.openai.com
- **Purpose:** Generates the AI legal response that the citation safety pipeline then verifies.
- **Model:** `gpt-4o`
- **Key:** Provided via `LLM_API_KEY` environment variable.
- **Note:** The AI output is the *input* to the verification pipeline — not a source of verified data.

---

## 4. Hardcoded Fallback Data
If Supabase is unavailable, the pipeline falls back to in-memory constants defined in source code:
- `src/lib/citation-extractor.ts` — 6 hardcoded regex patterns (mirrors `citation_patterns` table)
- `src/lib/section-normalizer.ts` — 30 hardcoded mappings (mirrors `section_mappings` table)

This ensures 100% uptime for citation extraction and section normalization even without a database connection.
