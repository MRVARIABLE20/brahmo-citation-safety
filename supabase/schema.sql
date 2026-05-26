-- Citation Safety Engine Schema

-- 1. Citation regex patterns (6 Indian legal formats)
CREATE TABLE IF NOT EXISTS citation_patterns (
  id SERIAL PRIMARY KEY,
  pattern_name TEXT NOT NULL UNIQUE,
  regex TEXT NOT NULL,
  format_template TEXT NOT NULL,
  example TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Section mappings: IPC→BNS, CrPC→BNSS, IEA→BSA (30 total)
CREATE TABLE IF NOT EXISTS section_mappings (
  id SERIAL PRIMARY KEY,
  old_section TEXT NOT NULL UNIQUE,
  new_section TEXT NOT NULL,
  old_act TEXT NOT NULL,
  new_act TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Verification cache to avoid repeated Indian Kanoon API calls
CREATE TABLE IF NOT EXISTS verification_cache (
  id SERIAL PRIMARY KEY,
  citation_text TEXT NOT NULL UNIQUE,
  verified_at TIMESTAMPTZ DEFAULT NOW(),
  status TEXT NOT NULL CHECK (status IN ('VERIFIED', 'NOT_FOUND', 'UNVERIFIED', 'REMOVED', 'CORRECTED')),
  ik_doc_id BIGINT,
  case_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_verification_cache_citation ON verification_cache(citation_text);
CREATE INDEX IF NOT EXISTS idx_section_mappings_old_section ON section_mappings(old_section);
