const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MAX_BASE64_CHARS = 12_000_000;

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    days: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          date: { type: 'string', description: 'ISO date YYYY-MM-DD' },
          weekday: { type: 'string', description: 'German weekday name' },
          appointments: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                start: { type: 'string', description: 'Start time HH:MM' },
                end: { type: 'string', description: 'End time HH:MM' },
                title: { type: 'string' },
                person: { type: 'string' },
                room: { type: 'string' },
                location: { type: 'string' },
                note: { type: 'string' },
                highlighted: { type: 'boolean' },
              },
              required: ['start', 'end', 'title', 'person', 'room', 'location', 'note', 'highlighted'],
            },
          },
        },
        required: ['date', 'weekday', 'appointments'],
      },
    },
  },
  required: ['days'],
};

const PROMPT = `Du liest ein Foto eines ausgedruckten Klinik-Tagesplans.
Jeder Tag beginnt mit einer Kopfzeile wie "Mittwoch, den 23.12.2026".
Jede Terminzeile hat optional: Uhrzeit von-bis, Titel, Person oder Rolle, Raumnummer, Ort.
Manche Termine haben eine zweite Zeile mit Fortsetzung des Titels oder einem Hinweis.
Rosa markierte Zeilen sind highlighted=true.
Gib alle sichtbaren Tage und Termine zurück.
Leere Felder als leere Strings, highlighted als boolean.
Datum immer als YYYY-MM-DD, Zeiten immer als HH:MM.
Erfinde keine Termine.`;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function requireUser(req: Request) {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const anon = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const auth = req.headers.get('Authorization') || '';
  if (!supabaseUrl || !anon || !auth.toLowerCase().startsWith('bearer ')) {
    return null;
  }
  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: anon,
      Authorization: auth,
    },
  });
  if (!response.ok) return null;
  return response.json();
}

function extractText(payload: Record<string, unknown>) {
  const candidates = payload?.candidates as Array<Record<string, unknown>> | undefined;
  const content = candidates?.[0]?.content as Record<string, unknown> | undefined;
  const parts = content?.parts as Array<Record<string, unknown>> | undefined;
  const text = parts
    ?.filter((part) => part.thought !== true)
    .map((part) => String(part.text || ''))
    .join('') || '';
  return text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
}

function geminiErrorMessage(status: number, body: string) {
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string } };
    const message = String(parsed?.error?.message || '').trim();
    if (message) return message.slice(0, 400);
  } catch {
    /* keep raw body */
  }
  return body.trim().slice(0, 400) || `HTTP ${status}`;
}

function uniqueModels(models: string[]) {
  return [...new Set(models.map((model) => model.trim()).filter(Boolean))];
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function requestGemini(apiKey: string, model: string, mimeType: string, imageBase64: string) {
  return fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [
            { text: PROMPT },
            { inlineData: { mimeType, data: imageBase64 } },
          ],
        }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
          thinkingConfig: { thinkingLevel: 'medium' },
        },
      }),
    },
  );
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const user = await requireUser(req);
  if (!user?.id) {
    return jsonResponse({ error: 'Nicht angemeldet' }, 401);
  }

  const apiKey = Deno.env.get('GEMINI_API_KEY') || '';
  if (!apiKey) {
    return jsonResponse({ error: 'OCR ist nicht konfiguriert' }, 500);
  }

  let body: { imageBase64?: string; mimeType?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Ungültige Anfrage' }, 400);
  }

  const imageBase64 = String(body.imageBase64 || '').replace(/\s+/g, '');
  const mimeType = String(body.mimeType || 'image/jpeg');
  if (!imageBase64) {
    return jsonResponse({ error: 'Kein Foto übermittelt' }, 400);
  }
  if (imageBase64.length > MAX_BASE64_CHARS) {
    return jsonResponse({ error: 'Das Foto ist zu groß' }, 413);
  }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
    return jsonResponse({ error: 'Nicht unterstütztes Bildformat' }, 400);
  }

  const models = uniqueModels([
    Deno.env.get('GEMINI_MODEL') || 'gemini-helium',
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
  ]);

  let geminiPayload: Record<string, unknown> | null = null;
  let lastStatus = 0;
  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const geminiResponse = await requestGemini(apiKey, model, mimeType, imageBase64);
      if (geminiResponse.ok) {
        geminiPayload = await geminiResponse.json();
        break;
      }

      lastStatus = geminiResponse.status;
      const geminiBody = await geminiResponse.text();
      console.error('gemini_failed', model, geminiResponse.status, geminiErrorMessage(geminiResponse.status, geminiBody));
      if (geminiResponse.status === 401 || geminiResponse.status === 403) {
        return jsonResponse({ error: 'Die Texterkennung ist fehlgeschlagen' }, 502);
      }
      if (geminiResponse.status !== 429 && geminiResponse.status !== 503) break;
      if (attempt === 0) await sleep(1200);
    }
    if (geminiPayload) break;
  }

  if (!geminiPayload) {
    const error = lastStatus === 429 || lastStatus === 503
      ? 'Die Texterkennung ist gerade ausgelastet. Bitte gleich noch einmal versuchen.'
      : 'Die Texterkennung ist fehlgeschlagen';
    return jsonResponse({ error }, 502);
  }

  const text = extractText(geminiPayload);
  try {
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.days)) {
      return jsonResponse({ error: 'Die Erkennung lieferte kein gültiges Ergebnis' }, 502);
    }
    return jsonResponse({ days: parsed.days });
  } catch {
    return jsonResponse({ error: 'Die Erkennung lieferte kein gültiges Ergebnis' }, 502);
  }
});
