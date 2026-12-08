import { Type } from '@google/genai';
import { z } from 'zod';
import {
  cosineSimilarity,
  generateStructuredJSON,
  generateTextEmbedding,
  isGeminiConfigured,
} from './geminiClient.js';
import { calculateLocationProximityScore } from '../config/campusLocations.js';
import { readImageAsBase64 } from '../utils/imageStorage.js';

const SemanticComparisonZodSchema = z.object({
  imageSimilarityScore: z.number().min(0).max(100),
  descriptionSimilarityScore: z.number().min(0).max(100),
  characteristicMatchScore: z.number().min(0).max(100),
  reasoning: z.string().min(1),
  matchingFactors: z.array(z.string()).default([]),
});

const comparisonSchema = {
  type: Type.OBJECT,
  properties: {
    imageSimilarityScore: {
      type: Type.NUMBER,
      description: '0-100 score comparing visual attributes/images of both items.',
    },
    descriptionSimilarityScore: {
      type: Type.NUMBER,
      description: '0-100 semantic similarity between item names, descriptions, and features.',
    },
    characteristicMatchScore: {
      type: Type.NUMBER,
      description: '0-100 match on category, color, brand, and material.',
    },
    reasoning: {
      type: Type.STRING,
      description: 'Clear, factual explanation of why these items may or may not be the same item.',
    },
    matchingFactors: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Short bullet phrases listing matching or conflicting traits.',
    },
  },
  required: [
    'imageSimilarityScore',
    'descriptionSimilarityScore',
    'characteristicMatchScore',
    'reasoning',
    'matchingFactors',
  ],
};

export function buildItemEmbeddingText(item) {
  const ai = item.aiAnalysis || {};
  return [
    `Name: ${item.itemName}`,
    `Category: ${item.category}`,
    `Colour: ${item.colour}`,
    item.brand ? `Brand: ${item.brand}` : '',
    `Description: ${item.description}`,
    item.additionalCharacteristics ? `Traits: ${item.additionalCharacteristics}` : '',
    ai.object ? `Visual Object: ${ai.object}` : '',
    ai.material ? `Material: ${ai.material}` : '',
    ai.features?.length ? `Visual Features: ${ai.features.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('. ');
}

export async function computeItemEmbedding(item) {
  if (!isGeminiConfigured()) return null;
  const text = buildItemEmbeddingText(item);
  return generateTextEmbedding(text);
}

/**
 * Deterministic timestamp compatibility score (0-100).
 * Found items should generally be reported at or after the lost time (with a small 2h clock/estimate tolerance).
 */
export function calculateTimestampScore(lostTime, foundTime) {
  const lostMs = new Date(lostTime).getTime();
  const foundMs = new Date(foundTime).getTime();
  if (Number.isNaN(lostMs) || Number.isNaN(foundMs)) return 50;

  const diffHours = (foundMs - lostMs) / (1000 * 60 * 60);

  // Found more than 6 hours BEFORE it was reported lost -> very unlikely
  if (diffHours < -6) {
    const hoursEarly = Math.abs(diffHours);
    return Math.max(5, Math.round(40 - hoursEarly * 2));
  }

  // Within [-6h, 0h] tolerance (user might approximate time lost)
  if (diffHours < 0) return 85;

  // Found within 24 hours after loss -> strong compatibility
  if (diffHours <= 6) return 100;
  if (diffHours <= 24) return 92;
  if (diffHours <= 72) return 78;
  if (diffHours <= 168) return 60; // within 1 week
  if (diffHours <= 336) return 42; // within 2 weeks
  return 25;
}

function tokenJaccard(strA = '', strB = '') {
  const tokenize = (s) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2)
    );
  const a = tokenize(strA);
  const b = tokenize(strB);
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection++;
  }
  const union = new Set([...a, ...b]).size;
  return union === 0 ? 0 : intersection / union;
}

function colorSimilarity(colA = '', colB = '') {
  const a = colA.toLowerCase().trim();
  const b = colB.toLowerCase().trim();
  if (!a || !b) return 50;
  if (a === b) return 100;
  if (a.includes(b) || b.includes(a)) return 85;

  const colorGroups = [
    ['black', 'charcoal', 'dark', 'onyx', 'obsidian'],
    ['white', 'ivory', 'cream', 'silver', 'light grey'],
    ['blue', 'navy', 'cobalt', 'teal', 'cyan', 'sky'],
    ['brown', 'tan', 'beige', 'camel', 'chocolate', 'leather'],
    ['red', 'maroon', 'burgundy', 'crimson'],
    ['grey', 'gray', 'slate', 'graphite', 'space grey'],
    ['green', 'olive', 'emerald', 'forest'],
  ];

  for (const group of colorGroups) {
    const hasA = group.some((c) => a.includes(c));
    const hasB = group.some((c) => b.includes(c));
    if (hasA && hasB) return 80;
  }
  return 15;
}

function deterministicSemanticFallback(lostItem, foundItem, embeddingSimScore) {
  const catScore = lostItem.category === foundItem.category ? 100 : 25;
  const colScore = colorSimilarity(lostItem.colour, foundItem.colour);

  const brandA = (lostItem.brand || lostItem.aiAnalysis?.brand || '').toLowerCase().trim();
  const brandB = (foundItem.brand || foundItem.aiAnalysis?.brand || '').toLowerCase().trim();
  let brandScore = 60;
  if (brandA && brandB && brandA !== 'unbranded' && brandB !== 'unbranded') {
    brandScore = brandA === brandB || brandA.includes(brandB) || brandB.includes(brandA) ? 100 : 15;
  }

  const characteristicScore = Math.round(catScore * 0.45 + colScore * 0.35 + brandScore * 0.2);

  const textA = `${lostItem.itemName} ${lostItem.description} ${lostItem.additionalCharacteristics}`;
  const textB = `${foundItem.itemName} ${foundItem.description} ${foundItem.additionalCharacteristics}`;
  const jaccard = tokenJaccard(textA, textB);
  const lexicalDescScore = Math.min(100, Math.round(20 + jaccard * 140));
  const descriptionSimilarityScore =
    embeddingSimScore !== null
      ? Math.round(embeddingSimScore * 0.65 + lexicalDescScore * 0.35)
      : lexicalDescScore;

  // Image / visual attributes comparison
  const aiA = lostItem.aiAnalysis || {};
  const aiB = foundItem.aiAnalysis || {};
  const visualA = `${aiA.object || lostItem.itemName} ${aiA.color || lostItem.colour} ${aiA.material || ''} ${(aiA.features || []).join(' ')}`;
  const visualB = `${aiB.object || foundItem.itemName} ${aiB.color || foundItem.colour} ${aiB.material || ''} ${(aiB.features || []).join(' ')}`;
  const visualJaccard = tokenJaccard(visualA, visualB);
  const imageSimilarityScore = Math.min(
    100,
    Math.round(colScore * 0.4 + catScore * 0.25 + Math.min(100, visualJaccard * 140) * 0.35)
  );

  const factors = [];
  if (catScore === 100) factors.push(`Matching category (${lostItem.category})`);
  if (colScore >= 80) factors.push(`Consistent color (${lostItem.colour} / ${foundItem.colour})`);
  if (brandScore === 100) factors.push(`Matching brand (${lostItem.brand || foundItem.brand})`);
  if (descriptionSimilarityScore >= 65) factors.push('Strong text & feature overlap');
  if (colScore <= 25) factors.push(`Color mismatch (${lostItem.colour} vs ${foundItem.colour})`);

  return {
    imageSimilarityScore,
    descriptionSimilarityScore,
    characteristicMatchScore: characteristicScore,
    reasoning: `Comparison across category (${catScore}%), color (${colScore}%), and description overlap (${descriptionSimilarityScore}%).`,
    matchingFactors: factors,
    usedFallback: true,
  };
}

export async function evaluateCandidateMatch(lostItem, foundItem) {
  const locationScore = calculateLocationProximityScore(lostItem.location, foundItem.location);
  const timeScore = calculateTimestampScore(lostItem.timestamp, foundItem.timestamp);

  // Optional Embedding similarity if both items have embeddings stored
  let embeddingSimScore = null;
  if (lostItem.embedding?.length && foundItem.embedding?.length) {
    const cos = cosineSimilarity(lostItem.embedding, foundItem.embedding);
    if (cos !== null) {
      embeddingSimScore = Math.max(0, Math.min(100, Math.round(((cos - 0.35) / 0.55) * 100)));
    }
  }

  let semanticResult;
  if (isGeminiConfigured()) {
    try {
      const parts = [];
      if (lostItem.images?.[0]) {
        const imgA = await readImageAsBase64(lostItem.images[0]);
        if (imgA) {
          parts.push({ text: 'Image 1 (LOST item):' });
          parts.push({ inlineData: { mimeType: imgA.mimeType, data: imgA.data } });
        }
      }
      if (foundItem.images?.[0]) {
        const imgB = await readImageAsBase64(foundItem.images[0]);
        if (imgB) {
          parts.push({ text: 'Image 2 (FOUND item):' });
          parts.push({ inlineData: { mimeType: imgB.mimeType, data: imgB.data } });
        }
      }

      parts.push({
        text: `Compare these two Lost & Found reports (DO NOT assume ownership; strictly evaluate similarity).

LOST REPORT:
- Name: ${lostItem.itemName}
- Category: ${lostItem.category}
- Colour: ${lostItem.colour}
- Brand: ${lostItem.brand || 'unspecified'}
- Description: ${lostItem.description}
- Additional Traits: ${lostItem.additionalCharacteristics || 'none'}
- Visual AI Summary: ${JSON.stringify(lostItem.aiAnalysis || {})}

FOUND REPORT:
- Name: ${foundItem.itemName}
- Category: ${foundItem.category}
- Colour: ${foundItem.colour}
- Brand: ${foundItem.brand || 'unspecified'}
- Description: ${foundItem.description}
- Additional Traits: ${foundItem.additionalCharacteristics || 'none'}
- Visual AI Summary: ${JSON.stringify(foundItem.aiAnalysis || {})}
${embeddingSimScore !== null ? `\nSemantic Embedding Similarity Signal: ${embeddingSimScore}/100` : ''}`,
      });

      const aiRes = await generateStructuredJSON({
        contents: parts,
        responseSchema: comparisonSchema,
        zodSchema: SemanticComparisonZodSchema,
        systemInstruction:
          'You are the Intelligent Matching Agent. Score similarity objectively from 0-100 across imageSimilarityScore, descriptionSimilarityScore, and characteristicMatchScore. Penalize clear mismatches in color, brand, or object type.',
      });

      semanticResult = {
        ...aiRes,
        usedFallback: false,
      };
    } catch (err) {
      console.warn('[SemanticMatchingService] Gemini comparison failed, using fallback:', err.message);
      semanticResult = deterministicSemanticFallback(lostItem, foundItem, embeddingSimScore);
    }
  } else {
    semanticResult = deterministicSemanticFallback(lostItem, foundItem, embeddingSimScore);
  }

  // Blend embedding score into description score if available
  const imageScore = Math.round(semanticResult.imageSimilarityScore);
  const descriptionScore =
    embeddingSimScore !== null
      ? Math.round(semanticResult.descriptionSimilarityScore * 0.7 + embeddingSimScore * 0.3)
      : Math.round(semanticResult.descriptionSimilarityScore);
  const characteristicScore = Math.round(semanticResult.characteristicMatchScore);

  // Weighted formula per specification:
  // Image 30%, Description 25%, Characteristics 20%, Location 15%, Timestamp 10%
  const overallScore = Math.round(
    imageScore * 0.3 +
      descriptionScore * 0.25 +
      characteristicScore * 0.2 +
      locationScore * 0.15 +
      timeScore * 0.1
  );

  return {
    overallScore: Math.max(0, Math.min(100, overallScore)),
    imageScore,
    descriptionScore,
    characteristicScore,
    locationScore,
    timeScore,
    reasoning: semanticResult.reasoning,
    matchingFactors: semanticResult.matchingFactors,
    usedFallback: semanticResult.usedFallback,
  };
}
