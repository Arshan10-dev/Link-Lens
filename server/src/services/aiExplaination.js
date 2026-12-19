export async function generateAiExplanation(result, cfg) {
  const apiKey = cfg.keys?.gemini;

  if (!apiKey) {
    return {
      status: 'not_configured',
      explanation: null,
    };
  }

  const findings = (result.findings || []).slice(0, 12).map((f) => ({
    title: String(f.title || f.name || 'Security finding').slice(0, 150),
    severity: String(f.severity || 'unknown').slice(0, 30),
    description: String(f.description || '').slice(0, 300),
  }));

  const prompt = `
Explain these cybersecurity scan results in simple language.

Rules:
- Explain only the supplied findings.
- Do not change the security score.
- Never claim a website is completely safe.
- Mention uncertainty.
- Give defensive safety advice.
- Maximum 150 words.

Type: ${result.type}
Host: ${String(result.host || '').slice(0, 200)}
Risk: ${result.assessment?.level || 'unknown'}
Score: ${result.assessment?.score ?? 'unknown'}

Findings:
${JSON.stringify(findings)}
`;

  try {
    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 300,
          },
        }),
        signal: AbortSignal.timeout(12000),
      }
    );

    if (!response.ok) {
      console.error('[gemini] API error:', response.status);

      return {
        status: 'unavailable',
        explanation: null,
      };
    }

    const data = await response.json();

    const explanation = data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || '')
      .join('')
      .trim();

    return {
      status: explanation ? 'available' : 'unavailable',
      explanation: explanation || null,
    };
  } catch (error) {
    console.error('[gemini] Error:', error.name);

    return {
      status: 'unavailable',
      explanation: null,
    };
  }
}