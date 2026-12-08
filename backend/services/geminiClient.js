import { GoogleGenAI } from '@google/genai';

let cachedClient = null;
let cachedKey = null;

export const isGeminiConfigured = () => {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 10 && !key.includes('your_'));
};

export const getGeminiClient = () => {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!isGeminiConfigured()) {
    return null;
  }
  if (!cachedClient || cachedKey !== key) {
    cachedClient = new GoogleGenAI({ apiKey: key });
    cachedKey = key;
  }
  return cachedClient;
};

export const TEXT_VISION_MODEL = 'gemini-2.5-flash';
export const EMBEDDING_MODEL = 'gemini-embedding-001';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Executes a Gemini API operation with retry on transient/rate-limit errors,
 * then parses JSON and validates against a Zod schema.
 */
export async function generateStructuredJSON({
  contents,
  responseSchema,
  systemInstruction,
  zodSchema,
  retries = 2,
}) {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: TEXT_VISION_MODEL,
        contents,
        config: {
          ...(systemInstruction ? { systemInstruction } : {}),
          responseMimeType: 'application/json',
          responseSchema,
          temperature: 0.2,
        },
      });

      const rawText = response?.text;
      if (!rawText) {
        throw new Error('Empty response from Gemini API');
      }

      const parsed = JSON.parse(rawText);
      if (zodSchema) {
        const validated = zodSchema.safeParse(parsed);
        if (!validated.success) {
          throw new Error(`Zod validation failed: ${validated.error.message}`);
        }
        return validated.data;
      }
      return parsed;
    } catch (err) {
      lastError = err;
      const msg = err?.message || '';
      const isRetryable =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('rate') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('UNAVAILABLE');
      if (attempt < retries && isRetryable) {
        await sleep(600 * (attempt + 1));
        continue;
      }
      break;
    }
  }

  throw lastError || new Error('Gemini structured generation failed');
}

export async function generateTextEmbedding(text) {
  const ai = getGeminiClient();
  if (!ai || !text?.trim()) return null;

  try {
    const response = await ai.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: text.slice(0, 4000),
      config: {
        outputDimensionality: 768,
      },
    });
    const values = response?.embeddings?.[0]?.values || response?.embedding?.values;
    return Array.isArray(values) && values.length > 0 ? values : null;
  } catch (err) {
    console.warn('[Gemini Embedding] Failed:', err.message);
    return null;
  }
}

export function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
    return null;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
