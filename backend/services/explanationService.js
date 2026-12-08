import { Type } from '@google/genai';
import { z } from 'zod';
import { generateStructuredJSON, isGeminiConfigured } from './geminiClient.js';

const ExplanationZodSchema = z.object({
  explanation: z.string().min(10),
  highlights: z.array(z.string()).default([]),
});

const explanationResponseSchema = {
  type: Type.OBJECT,
  properties: {
    explanation: {
      type: Type.STRING,
      description: 'Clear 2-3 sentence explanation of why these reports matched, citing concrete factors without revealing private details.',
    },
    highlights: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '3-4 concise key matching factor tags.',
    },
  },
  required: ['explanation', 'highlights'],
};

export async function generateMatchExplanation({ lostItem, foundItem, scores, rawReasoning, rawFactors }) {
  if (isGeminiConfigured()) {
    try {
      const result = await generateStructuredJSON({
        contents: [
          {
            text: `Summarize why this lost item and found item are a potential match (overall confidence: ${scores.overallScore}%).
Scores: Image ${scores.imageScore}%, Description ${scores.descriptionScore}%, Characteristics ${scores.characteristicScore}%, Location ${scores.locationScore}%, Time ${scores.timeScore}%.
Lost: "${lostItem.itemName}" (${lostItem.colour}, ${lostItem.location}) - ${lostItem.description}
Found: "${foundItem.itemName}" (${foundItem.colour}, ${foundItem.location}) - ${foundItem.description}
Initial Reasoning: ${rawReasoning}
Note: Never declare definitive ownership from similarity alone; state that ownership verification is required.`,
          },
        ],
        responseSchema: explanationResponseSchema,
        zodSchema: ExplanationZodSchema,
        systemInstruction:
          'You are a concise Lost & Found AI assistant writing user-facing match explanations. Emphasize verification is still needed.',
      });

      return {
        explanation: result.explanation,
        highlights: result.highlights.length ? result.highlights : rawFactors,
        usedFallback: false,
      };
    } catch (err) {
      console.warn('[ExplanationService] Fallback:', err.message);
    }
  }

  const fallbackExplanation = `${rawReasoning} Location proximity scored ${scores.locationScore}% (${lostItem.location} vs ${foundItem.location}) and timestamp compatibility scored ${scores.timeScore}%. Ownership verification is required before confirming recovery.`;
  return {
    explanation: fallbackExplanation,
    highlights: rawFactors?.length ? rawFactors : [`${scores.overallScore}% weighted match`, `Location ${scores.locationScore}%`],
    usedFallback: true,
  };
}
