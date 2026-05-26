/**
 * Tests for hallucination-detector.ts
 * Verifies all 4 deterministic pre-filter rules.
 */

import { detectHallucination, runPreFilter } from '../src/lib/hallucination-detector';
import { ExtractedCitation } from '../src/lib/types';

function makeCitation(overrides: Partial<ExtractedCitation>): ExtractedCitation {
  return {
    raw: '(2021) 10 SCC 1',
    canonical: '(2021) 10 SCC 1',
    pattern: 'SCC',
    year: 2021,
    index: 0,
    ...overrides,
  };
}

describe('Rule 1 — Future year', () => {
  it('flags year > 2026 as hallucinated', () => {
    const result = detectHallucination(makeCitation({ year: 2028, raw: '(2028) 3 SCC 45' }));
    expect(result.isHallucinated).toBe(true);
    expect(result.reason).toMatch(/future year/i);
  });

  it('accepts year 2026 (current year)', () => {
    const result = detectHallucination(makeCitation({ year: 2026 }));
    expect(result.isHallucinated).toBe(false);
  });

  it('accepts year 2024', () => {
    const result = detectHallucination(makeCitation({ year: 2024 }));
    expect(result.isHallucinated).toBe(false);
  });
});

describe('Rule 2 — Impossible SCC volume', () => {
  it('flags SCC volume > 25', () => {
    const result = detectHallucination(makeCitation({ raw: '(2024) 47 SCC 123', year: 2024 }));
    expect(result.isHallucinated).toBe(true);
    expect(result.reason).toMatch(/impossible volume/i);
  });

  it('accepts SCC volume = 20', () => {
    const result = detectHallucination(makeCitation({ raw: '(2024) 20 SCC 1', year: 2024 }));
    expect(result.isHallucinated).toBe(false);
  });

  it('accepts SCC volume = 25 (boundary)', () => {
    const result = detectHallucination(makeCitation({ raw: '(2024) 25 SCC 1', year: 2024 }));
    expect(result.isHallucinated).toBe(false);
  });
});

describe('Rule 3 — Suspicious page number', () => {
  it('marks page > 5000 as suspicious (not hallucinated)', () => {
    const result = detectHallucination(makeCitation({ raw: '(2024) 5 SCC 9999', year: 2024 }));
    expect(result.isHallucinated).toBe(false);
    expect(result.reason).toMatch(/suspicious/i);
  });
});

describe('Rule 4 — Pre-1900 year', () => {
  it('flags year 1856', () => {
    const result = detectHallucination(makeCitation({ year: 1856, raw: '(1856) 3 SCC 45' }));
    expect(result.isHallucinated).toBe(true);
    expect(result.reason).toMatch(/pre-1900/i);
  });

  it('accepts year 1950 (post-independence)', () => {
    const result = detectHallucination(makeCitation({ year: 1950 }));
    expect(result.isHallucinated).toBe(false);
  });
});

describe('runPreFilter', () => {
  it('processes multiple citations and returns a map', () => {
    const citations = [
      makeCitation({ raw: '(2028) 3 SCC 45', year: 2028 }),  // future year
      makeCitation({ raw: '(2021) 10 SCC 1', year: 2021 }),  // valid
      makeCitation({ raw: '(2024) 47 SCC 123', year: 2024 }), // impossible volume
    ];
    const map = runPreFilter(citations);
    expect(map.get('(2028) 3 SCC 45')?.isHallucinated).toBe(true);
    expect(map.get('(2021) 10 SCC 1')?.isHallucinated).toBe(false);
    expect(map.get('(2024) 47 SCC 123')?.isHallucinated).toBe(true);
  });
});
