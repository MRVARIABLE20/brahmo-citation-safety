import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const { query } = await req.json();
  if (!query) {
    return NextResponse.json({ error: 'Missing query' }, { status: 400 });
  }

  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'LLM_API_KEY not configured' }, { status: 500 });
  }

  // Detect provider by key prefix (Anthropic = sk-ant-, OpenAI = sk-, Gemini = AIza...)
  const isAnthropic = apiKey.startsWith('sk-ant-');
  const isGemini = apiKey.startsWith('AIza');

  const enhancedPrompt = `You are an expert Indian lawyer. Answer the following legal query with relevant Indian law citations (use SCC, AIR, SCC OnLine formats). Provide accurate citations only.\n\nQuery: ${query}`;

  if (isAnthropic) {
    const fetchLLM = async (prompt: string) => {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-5-haiku-20241022',
          max_tokens: 1024,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      const data = await res.json();
      return data.content?.[0]?.text ?? '';
    };

    const [generic, enhanced] = await Promise.all([
      fetchLLM(`Answer this legal query about Indian law: ${query}`),
      fetchLLM(enhancedPrompt),
    ]);
    return NextResponse.json({ generic, enhanced });
  }

  if (isGemini) {
    const fetchLLM = async (prompt: string) => {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        }
      );
      const data = await res.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    };

    const [generic, enhanced] = await Promise.all([
      fetchLLM(`Answer this legal query about Indian law: ${query}`),
      fetchLLM(enhancedPrompt),
    ]);
    return NextResponse.json({ generic, enhanced });
  }

  // Default: OpenAI-compatible
  const fetchLLM = async (prompt: string) => {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    const data = await res.json();
    return data.choices?.[0]?.message?.content ?? '';
  };

  const [generic, enhanced] = await Promise.all([
    fetchLLM(`Answer this legal query about Indian law: ${query}`),
    fetchLLM(enhancedPrompt),
  ]);
  return NextResponse.json({ generic, enhanced });
}
