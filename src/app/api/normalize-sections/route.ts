import { NextRequest, NextResponse } from 'next/server';
import { normalizeSections } from '@/lib/section-normalizer';

export async function POST(req: NextRequest) {
  const { text } = await req.json();
  if (!text || typeof text !== 'string') {
    return NextResponse.json({ error: 'Missing text' }, { status: 400 });
  }

  const result = await normalizeSections(text);
  return NextResponse.json(result);
}
