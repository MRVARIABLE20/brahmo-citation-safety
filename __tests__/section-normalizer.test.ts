/**
 * Tests for section-normalizer.ts
 * Verifies key IPC→BNS, CrPC→BNSS, IEA→BSA conversions using the fallback map
 * (no Supabase required in test environment).
 */

// Mock supabase so normalizeSections uses fallback mappings in tests
jest.mock('../src/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: () => Promise.resolve({ data: null, error: new Error('mocked') }),
      }),
    }),
  },
}));

// Clear module cache between tests to reset the in-memory cache
beforeEach(() => {
  jest.resetModules();
});

describe('normalizeSections — IPC → BNS', () => {
  it('converts Section 420 IPC to Section 318 BNS', async () => {
    const { normalizeSections } = await import('../src/lib/section-normalizer');
    const { clearMappingCache } = await import('../src/lib/section-normalizer');
    clearMappingCache();
    const result = await normalizeSections('offence under Section 420 IPC');
    expect(result.normalizedText).toContain('Section 318 BNS');
    expect(result.conversions).toHaveLength(1);
  });

  it('converts Section 420 Indian Penal Code', async () => {
    const { normalizeSections, clearMappingCache } = await import('../src/lib/section-normalizer');
    clearMappingCache();
    const result = await normalizeSections('punishable under Section 420 Indian Penal Code');
    expect(result.normalizedText).toContain('Section 318 BNS');
  });

  it('converts Section 406 IPC to Section 316 BNS', async () => {
    const { normalizeSections, clearMappingCache } = await import('../src/lib/section-normalizer');
    clearMappingCache();
    const result = await normalizeSections('Section 406 IPC applies');
    expect(result.normalizedText).toContain('Section 316 BNS');
  });

  it('converts Section 120B IPC to Section 61 BNS', async () => {
    const { normalizeSections, clearMappingCache } = await import('../src/lib/section-normalizer');
    clearMappingCache();
    const result = await normalizeSections('Section 120B IPC (criminal conspiracy)');
    expect(result.normalizedText).toContain('Section 61 BNS');
  });

  it('converts Section 34 IPC to Section 3(5) BNS', async () => {
    const { normalizeSections, clearMappingCache } = await import('../src/lib/section-normalizer');
    clearMappingCache();
    const result = await normalizeSections('Section 34 IPC');
    expect(result.normalizedText).toContain('Section 3(5) BNS');
  });

  it('converts Section 304A before Section 304 (longest-first ordering)', async () => {
    const { normalizeSections, clearMappingCache } = await import('../src/lib/section-normalizer');
    clearMappingCache();
    const r1 = await normalizeSections('Section 304A IPC');
    const r2 = await normalizeSections('Section 304 IPC');
    expect(r1.normalizedText).toContain('Section 106 BNS'); // 304A → 106
    expect(r2.normalizedText).toContain('Section 105 BNS'); // 304 → 105
  });
});

describe('normalizeSections — CrPC → BNSS', () => {
  it('converts Section 438 CrPC to Section 482 BNSS', async () => {
    const { normalizeSections, clearMappingCache } = await import('../src/lib/section-normalizer');
    clearMappingCache();
    const result = await normalizeSections('Section 438 CrPC anticipatory bail');
    expect(result.normalizedText).toContain('Section 482 BNSS');
  });

  it('converts Section 482 CrPC to Section 528 BNSS', async () => {
    const { normalizeSections, clearMappingCache } = await import('../src/lib/section-normalizer');
    clearMappingCache();
    const result = await normalizeSections('Section 482 CrPC inherent powers');
    expect(result.normalizedText).toContain('Section 528 BNSS');
  });
});

describe('normalizeSections — IEA → BSA', () => {
  it('converts Section 65B IEA to Section 63 BSA', async () => {
    const { normalizeSections, clearMappingCache } = await import('../src/lib/section-normalizer');
    clearMappingCache();
    const result = await normalizeSections('electronic evidence under Section 65B Indian Evidence Act');
    expect(result.normalizedText).toContain('Section 63 BSA');
  });
});

describe('normalizeSections — no-op cases', () => {
  it('leaves BNS text unchanged', async () => {
    const { normalizeSections, clearMappingCache } = await import('../src/lib/section-normalizer');
    clearMappingCache();
    const text = 'Section 318 BNS applies here';
    const result = await normalizeSections(text);
    expect(result.normalizedText).toBe(text);
    expect(result.conversions).toHaveLength(0);
  });
});
