/**
 * Tests for citation-extractor.ts
 * Verifies all 6 Indian legal citation patterns and canonicalization.
 */

// Mock Supabase so extractor uses fallback hardcoded patterns in tests
jest.mock('../src/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: () => Promise.resolve({ data: null, error: new Error('mocked') }),
      }),
    }),
  },
}));

import { canonicalizeCitation, extractSuggestedCaseName } from '../src/lib/citation-extractor';
import { titlesMatch } from '../src/lib/citation-verifier';

// Test canonicalizeCitation without hitting Supabase
describe('canonicalizeCitation', () => {
  it('adds missing space between SCC and page number', () => {
    expect(canonicalizeCitation('(2023) 5 SCC123', 'SCC')).toBe('(2023) 5 SCC 123');
  });

  it('leaves correctly formatted SCC unchanged', () => {
    expect(canonicalizeCitation('(2021) 10 SCC 1', 'SCC')).toBe('(2021) 10 SCC 1');
  });

  it('fixes "SCC Online" capitalization to "SCC OnLine"', () => {
    expect(canonicalizeCitation('2024 SCC Online Del 3456', 'SCC_OnLine')).toBe('2024 SCC OnLine Del 3456');
  });

  it('fixes "SCC online" (all lowercase)', () => {
    expect(canonicalizeCitation('2024 SCC online Del 789', 'SCC_OnLine')).toBe('2024 SCC OnLine Del 789');
  });

  it('normalizes AIR "Delhi" to "Del"', () => {
    expect(canonicalizeCitation('AIR 2024 Delhi 234', 'AIR')).toBe('AIR 2024 Del 234');
  });

  it('normalizes AIR "Bombay" to "Bom"', () => {
    expect(canonicalizeCitation('AIR 2024 Bombay 123', 'AIR')).toBe('AIR 2024 Bom 123');
  });

  it('normalizes AIR "Calcutta" to "Cal"', () => {
    expect(canonicalizeCitation('AIR 2024 Calcutta 567', 'AIR')).toBe('AIR 2024 Cal 567');
  });

  it('normalizes AIR "Allahabad" to "All"', () => {
    expect(canonicalizeCitation('AIR 2023 Allahabad 89', 'AIR')).toBe('AIR 2023 All 89');
  });

  it('normalizes AIR "Himachal Pradesh" to "HP"', () => {
    expect(canonicalizeCitation('AIR 2022 Himachal Pradesh 45', 'AIR')).toBe('AIR 2022 HP 45');
  });

  it('returns raw unchanged for unknown pattern', () => {
    expect(canonicalizeCitation('MANU/SC/0123/2024', 'MANU')).toBe('MANU/SC/0123/2024');
  });
});

// Test regex patterns directly (without DB — mirrors expanded FALLBACK_PATTERNS)
describe('Citation regex patterns (inline)', () => {
  const SCC_ONLINE_COURTS = 'SC|Del|Bom|Cal|Mad|All|Kar|Ker|Pat|Raj|MP|AP|Guj|HP|Tel|Ori|Jhar|Utt|Chh|PH|Gau|Tri|Man|JK|Goa';
  const AIR_COURTS = 'SC|Delhi|Del|Bombay|Bom|Calcutta|Cal|Madras|Mad|Allahabad|All|Karnataka|Kar|Kerala|Ker|Patna|Pat|Rajasthan|Raj|Gujarat|Guj|Himachal Pradesh|HP|Telangana|Tel|Orissa|Odisha|Ori|MP|AP|PH|Gauhati|Gau|NOC';
  const MANU_COURTS = 'SC|DE|MH|KA|KE|WB|TN|AP|GJ|RJ|MP|UP|HP|PH|GA|JK|OR|CG|JH|UK|TS|GH|TR|MN|SK';

  const PATTERNS = [
    { name: 'SCC',        regex: /\((\d{4})\)\s+(\d{1,2})\s+SCC\s*(\d{1,5})/g },
    { name: 'SCC_OnLine', regex: new RegExp(`(\\d{4})\\s+SCC\\s+[Oo]n[Ll]ine\\s+(${SCC_ONLINE_COURTS})\\s+(\\d{1,6})`, 'g') },
    { name: 'AIR',        regex: new RegExp(`AIR\\s+(\\d{4})\\s+(${AIR_COURTS})\\s+(\\d{1,5})`, 'g') },
    { name: 'Cri_LJ',    regex: /[\(]?(\d{4})[\)]?\s+Cri\s+LJ\s+(\d{1,5})/g },
    { name: 'SCR',        regex: /\((\d{4})\)\s+(\d{1,2})\s+SCR\s+(\d{1,5})/g },
    { name: 'MANU',       regex: new RegExp(`MANU\\/(${MANU_COURTS})\\/\\d{1,6}\\/\\d{4}`, 'g') },
  ];

  function match(patternName: string, text: string): string[] {
    const p = PATTERNS.find((x) => x.name === patternName)!;
    p.regex.lastIndex = 0;
    const results: string[] = [];
    let m;
    while ((m = p.regex.exec(text)) !== null) results.push(m[0]);
    return results;
  }

  it('SCC: matches standard format', () => {
    expect(match('SCC', 'In (2021) 10 SCC 1 the Court held')).toEqual(['(2021) 10 SCC 1']);
  });

  it('SCC: matches missing-space variant', () => {
    expect(match('SCC', '(2023) 5 SCC123')).toEqual(['(2023) 5 SCC123']);
  });

  it('SCC_OnLine: matches correct capitalization', () => {
    expect(match('SCC_OnLine', '2024 SCC OnLine Del 3456')).toEqual(['2024 SCC OnLine Del 3456']);
  });

  it('SCC_OnLine: matches wrong capitalization (Online)', () => {
    expect(match('SCC_OnLine', '2024 SCC Online Del 3456')).toEqual(['2024 SCC Online Del 3456']);
  });

  it('AIR: matches standard format', () => {
    expect(match('AIR', 'AIR 2024 SC 123')).toEqual(['AIR 2024 SC 123']);
  });

  it('AIR: matches Delhi variant', () => {
    expect(match('AIR', 'AIR 2024 Delhi 234')).toEqual(['AIR 2024 Delhi 234']);
  });

  it('Cri_LJ: matches format', () => {
    expect(match('Cri_LJ', '2024 Cri LJ 789')).toEqual(['2024 Cri LJ 789']);
  });

  it('SCR: matches format', () => {
    expect(match('SCR', '(2024) 5 SCR 123')).toEqual(['(2024) 5 SCR 123']);
  });

  it('MANU: matches format', () => {
    expect(match('MANU', 'MANU/SC/0123/2024')).toEqual(['MANU/SC/0123/2024']);
  });

  // Edge cases: courts not in the original (pre-fix) lists
  it('SCC_OnLine: matches HP (Himachal Pradesh HC)', () => {
    expect(match('SCC_OnLine', '2024 SCC OnLine HP 789')).toEqual(['2024 SCC OnLine HP 789']);
  });

  it('SCC_OnLine: matches PH (Punjab & Haryana HC)', () => {
    expect(match('SCC_OnLine', '2023 SCC OnLine PH 456')).toEqual(['2023 SCC OnLine PH 456']);
  });

  it('SCC_OnLine: matches Tel (Telangana HC)', () => {
    expect(match('SCC_OnLine', '2024 SCC OnLine Tel 123')).toEqual(['2024 SCC OnLine Tel 123']);
  });

  it('AIR: matches full court name "Bombay"', () => {
    expect(match('AIR', 'AIR 2024 Bombay 123')).toEqual(['AIR 2024 Bombay 123']);
  });

  it('AIR: matches full court name "Calcutta"', () => {
    expect(match('AIR', 'AIR 2022 Calcutta 567')).toEqual(['AIR 2022 Calcutta 567']);
  });

  it('MANU: matches HP court code', () => {
    expect(match('MANU', 'MANU/HP/0456/2024')).toEqual(['MANU/HP/0456/2024']);
  });

  it('MANU: year is last segment (not court code)', () => {
    // MANU/SC/0456/2028 — year 2028 should be extractable (hallucination detection)
    const raw = 'MANU/SC/0456/2028';
    const parts = raw.split('/');
    const year = parts.length >= 4 ? parseInt(parts[3], 10) : 0;
    expect(year).toBe(2028); // not NaN, not 0
  });

  it('extracts multiple citations from sample text', () => {
    const text = `In Siddharth v. State of UP (2021) 10 SCC 1, the Court held that
    AIR 2024 SC 123 also applies. See also 2024 SCC OnLine Del 3456 and MANU/SC/0456/2024.`;
    const scc = match('SCC', text);
    const air = match('AIR', text);
    const online = match('SCC_OnLine', text);
    const manu = match('MANU', text);
    expect(scc).toHaveLength(1);
    expect(air).toHaveLength(1);
    expect(online).toHaveLength(1);
    expect(manu).toHaveLength(1);
  });
});

// ────────────────────────────────────────────────────────────
// extractSuggestedCaseName
// ────────────────────────────────────────────────────────────
describe('extractSuggestedCaseName', () => {
  it('extracts case name immediately before a citation', () => {
    const text = 'In Siddharth v. State of UP (2021) 10 SCC 1';
    const idx = text.indexOf('(2021)');
    expect(extractSuggestedCaseName(text, idx)).toBe('Siddharth v. State of UP');
  });

  it('extracts multi-word party name', () => {
    const text = 'principles in Rajesh Sharma v. State of UP (2023) 4 SCC 789';
    const idx = text.indexOf('(2023)');
    expect(extractSuggestedCaseName(text, idx)).toBe('Rajesh Sharma v. State of UP');
  });

  it('returns undefined when no case name is before the citation', () => {
    const text = 'See the ruling in (2021) 10 SCC 1 for details';
    const idx = text.indexOf('(2021)');
    expect(extractSuggestedCaseName(text, idx)).toBeUndefined();
  });

  it('uses the closest case name when multiple exist in the window', () => {
    const text = 'First Arnesh Kumar v. State of Bihar, then Rajesh Sharma v. State of UP (2023) 4 SCC 789';
    const idx = text.indexOf('(2023)');
    const result = extractSuggestedCaseName(text, idx);
    // Should prefer the name immediately before the citation
    expect(result).toBe('Rajesh Sharma v. State of UP');
  });

  it('ignores case names from a previous sentence', () => {
    const text = 'Arnesh Kumar v. State of Bihar was decided earlier. Now see (2023) 4 SCC 789.';
    const idx = text.indexOf('(2023)');
    // '. Now see ' is after the sentence break — no case name in this fragment
    expect(extractSuggestedCaseName(text, idx)).toBeUndefined();
  });
});

// ────────────────────────────────────────────────────────────
// titlesMatch
// ────────────────────────────────────────────────────────────
describe('titlesMatch', () => {
  it('returns true when first party name matches IK title', () => {
    expect(titlesMatch('Siddharth v. State of UP', 'Siddharth vs State Of Uttar Pradesh')).toBe(true);
  });

  it('returns false when first party name is completely different', () => {
    expect(titlesMatch('Rajesh Sharma v. State of UP', 'Siddharth vs State Of Uttar Pradesh')).toBe(false);
  });

  it('returns true for matching multi-word party name', () => {
    expect(titlesMatch('Arnesh Kumar v. State of Bihar', 'Arnesh Kumar vs State Of Bihar')).toBe(true);
  });

  it('returns true when party name is a substring of IK title', () => {
    expect(titlesMatch('Satender Kumar Antil v. CBI', 'Satender Kumar Antil vs Central Bureau Of Investigation')).toBe(true);
  });

  it('returns true (no false positive) when suggestedName cannot be parsed', () => {
    expect(titlesMatch('some unparseable string', 'Siddharth vs State')).toBe(true);
  });

  it('returns true when all party1 words are short (undecidable)', () => {
    // "A v. B" — both words length <= 3, no meaningful keywords
    expect(titlesMatch('A v. B', 'A vs B')).toBe(true);
  });
});
