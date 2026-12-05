// Gemini integration (optional). Activates only when VITE_GEMINI_API_KEY is set.
// On any failure (no key, network error, bad JSON) the caller falls back to the
// local generator, so the demo always works. Never commit a real key.
const KEY = import.meta.env.VITE_GEMINI_API_KEY || ''
export const hasGeminiKey = Boolean(KEY)

const ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent'

export async function geminiJson(prompt) {
  if (!hasGeminiKey) throw new Error('No Gemini API key configured')
  const res = await fetch(`${ENDPOINT}?key=${encodeURIComponent(KEY)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      generationConfig: { temperature: 0.7, responseMimeType: 'application/json' },
      contents: [{ parts: [{ text: prompt }] }],
    }),
  })
  if (!res.ok) throw new Error(`Gemini request failed: ${res.status}`)
  const data = await res.json()
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || ''
  if (!text) throw new Error('Empty Gemini response')
  return JSON.parse(text)
}
