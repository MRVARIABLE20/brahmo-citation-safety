import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const docId = searchParams.get('docId');
  const q = searchParams.get('q');

  const apiKey = process.env.INDIAN_KANOON_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'INDIAN_KANOON_API_KEY not configured' }, { status: 500 });
  }

  if (docId) {
    const res = await fetch(`https://api.indiankanoon.org/docmeta/${docId}/`, {
      headers: { Authorization: `Token ${apiKey}` },
    });
    const data = await res.json();
    return NextResponse.json(data);
  }

  if (q) {
    const res = await fetch('https://api.indiankanoon.org/search/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Token ${apiKey}`,
      },
      body: new URLSearchParams({ formInput: q, pagenum: '0' }),
    });
    const data = await res.json();
    return NextResponse.json(data);
  }

  return NextResponse.json({ error: 'Provide docId or q param' }, { status: 400 });
}
