import { NextRequest, NextResponse } from 'next/server';
import { extractCitations } from '@/lib/citation-extractor';
import { runPreFilter } from '@/lib/hallucination-detector';
import { verifyCitationsParallel } from '@/lib/citation-verifier';
import { annotateCitations } from '@/lib/citation-annotator';

export async function POST(req: NextRequest) {
  const { text } = await req.json();
  if (!text || typeof text !== 'string') {
    return NextResponse.json({ error: 'Missing text' }, { status: 400 });
  }

  // 1. Extract citations (async — DB-driven patterns with in-memory cache)
  const citations = await extractCitations(text);

  // 2. Run hallucination pre-filter
  const preFilterMap = runPreFilter(citations);
  const preFilterBoolMap = new Map(
    Array.from(preFilterMap.entries()).map(([k, v]) => [k, v.isHallucinated])
  );

  // 3. Verify in parallel via Indian Kanoon (using canonical form for each)
  const verificationResults = await verifyCitationsParallel(
    citations.map((c) => ({ raw: c.raw, canonical: c.canonical, suggestedName: c.suggestedName })),
    preFilterBoolMap
  );

  // 4. Annotate and build report
  const report = annotateCitations(text, verificationResults);

  return NextResponse.json({ report, citations });
}
