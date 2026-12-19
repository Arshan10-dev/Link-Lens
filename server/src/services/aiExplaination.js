export async function generateAiExplanation(result, cfg) {
  const apiKey = cfg.keys?.gemini;

  if (!apiKey) {
    return {
      status: 'not_configured',
      explanation: null,
    };
  }

  // Only send limited scan information.
  // Do not send the complete URL or private query parameters.
  const safeFindings = (result.findings || []).slice(0, 12).map((f) => ({
    title: String(f.title || f.name || 'Security finding').slice(0, 150),
    severity: String(f.severity || 'unknown').slice(0, 30),
    description: String(f.description || '').slice(0, 300),
  }));

  const prompt = `
You are a cybersecurity education assistant.

Explain these URL/domain scan results in simple language.

Rules:
- Explain only the supplied findings.
- Do not claim a website is completely safe.
- Do not change or calculate the security score.
- Mention uncertainty where appropriate.
- Give practical, defensive safety advice.
- Keep the explanation under 150 words.

Scan type: ${result.type}
Host: ${String(result.host || '').slice(0, 200)}
Risk level: ${result.assessment?.level || 'unknown'}
Score: ${result.assessment?.score ?? 'unknown'}

Findings:
${JSON.stringify(safeFindings)}
`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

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
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        console.error('[gemini] API request failed:', response.status);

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
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    console.error('[gemini] Request error:', error.name);

    return {
      status: 'unavailable',
      explanation: null,
    };
  }
}