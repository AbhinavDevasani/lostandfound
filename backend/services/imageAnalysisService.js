import { Type } from '@google/genai';
import { z } from 'zod';
import { generateStructuredJSON, isGeminiConfigured } from './geminiClient.js';
import { readImageAsBase64 } from '../utils/imageStorage.js';

const ImageAnalysisZodSchema = z.object({
  object: z.string().min(1),
  category: z.string().min(1),
  color: z.string().min(1),
  material: z.string().default('unknown'),
  brand: z.string().default('unbranded'),
  features: z.array(z.string()).default([]),
  uniqueVisualFeatures: z.array(z.string()).default([]),
  confidence: z.number().min(0).max(1),
  summary: z.string().default(''),
});

const geminiResponseSchema = {
  type: Type.OBJECT,
  properties: {
    object: { type: Type.STRING, description: 'Specific item type (e.g., bifold wallet, smartphone, water bottle).' },
    category: {
      type: Type.STRING,
      description: 'One of: wallet, electronics, id_card, books, bag, keys, personal_accessory, other',
    },
    color: { type: Type.STRING, description: 'Dominant color(s) clearly visible in the image.' },
    material: { type: Type.STRING, description: 'Primary material visible (e.g., leather, metal, plastic, fabric), or unknown.' },
    brand: { type: Type.STRING, description: 'Brand name ONLY if visually identifiable on the object; otherwise unbranded.' },
    features: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'General visible characteristics of the item.',
    },
    uniqueVisualFeatures: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Unique scratches, stickers, emblems, charms, patterns, or wear marks strictly visible in the image.',
    },
    confidence: { type: Type.NUMBER, description: 'Confidence score between 0 and 1.' },
    summary: { type: Type.STRING, description: 'Concise 1-sentence objective visual description.' },
  },
  required: ['object', 'category', 'color', 'material', 'brand', 'features', 'uniqueVisualFeatures', 'confidence', 'summary'],
};

/**
 * Fallback deterministic extraction when no image is attached or Gemini API is unavailable.
 */
function buildMetadataFallback(itemData) {
  const desc = `${itemData.itemName || ''} ${itemData.description || ''} ${itemData.additionalCharacteristics || ''}`.toLowerCase();
  const materials = ['leather', 'metal', 'aluminum', 'plastic', 'canvas', 'denim', 'nylon', 'glass', 'silicone', 'fabric', 'paper'];
  const detectedMaterial = materials.find((m) => desc.includes(m)) || 'unspecified';

  const features = [];
  if (itemData.colour) features.push(`${itemData.colour} finish`);
  if (itemData.brand) features.push(`${itemData.brand} branding`);
  if (itemData.additionalCharacteristics) {
    features.push(itemData.additionalCharacteristics.slice(0, 80));
  }

  return {
    object: itemData.itemName || 'item',
    category: itemData.category || 'other',
    color: itemData.colour || 'unspecified',
    material: detectedMaterial,
    brand: itemData.brand || 'unbranded',
    features,
    uniqueVisualFeatures: [],
    confidence: itemData.images?.length ? 0.55 : 0.45,
    summary: `${itemData.colour || ''} ${itemData.itemName || 'item'} reported in ${itemData.category || 'general'} category.`.trim(),
    source: 'fallback',
    processingStatus: itemData.images?.length ? 'failed' : 'no_image',
    errorMessage: '',
    analyzedAt: new Date(),
  };
}

export async function analyzeItemImages(itemData) {
  const images = itemData.images || [];
  if (images.length === 0) {
    return {
      analysis: buildMetadataFallback(itemData),
      usedFallback: false,
      imageProcessingFailed: false,
      reason: 'No images uploaded; extracted from report metadata',
    };
  }

  if (!isGeminiConfigured()) {
    const fallback = buildMetadataFallback(itemData);
    fallback.errorMessage = 'Image analysis service is unavailable.';
    return {
      analysis: fallback,
      usedFallback: true,
      imageProcessingFailed: true,
      reason: 'GEMINI_API_KEY not configured',
    };
  }

  try {
    const parts = [];
    for (const img of images.slice(0, 3)) {
      const encoded = await readImageAsBase64(img);
      if (encoded) {
        parts.push({
          inlineData: {
            mimeType: encoded.mimeType,
            data: encoded.data,
          },
        });
      }
    }

    if (parts.length === 0) {
      const fallback = buildMetadataFallback(itemData);
      fallback.errorMessage = 'Unable to read uploaded image bytes for vision analysis.';
      return {
        analysis: fallback,
        usedFallback: true,
        imageProcessingFailed: true,
        reason: 'Unable to read image bytes for vision analysis',
      };
    }

    parts.push({
      text: `Analyze the uploaded lost/found item image(s) objectively.
Context provided by reporter: Item Name="${itemData.itemName}", Category="${itemData.category}", Colour="${itemData.colour}".
CRITICAL RULE: Only report visual features, brand logos, colors, materials, and marks that are ACTUALLY visible in the image. Do NOT invent or assume hidden features.`,
    });

    const result = await generateStructuredJSON({
      contents: parts,
      responseSchema: geminiResponseSchema,
      zodSchema: ImageAnalysisZodSchema,
      systemInstruction:
        'You are the Image Intelligence Agent in a Lost & Found verification system. Be strictly factual and only describe visually observable attributes.',
    });

    return {
      analysis: {
        ...result,
        source: 'gemini-vision',
        processingStatus: 'analyzed',
        errorMessage: '',
        analyzedAt: new Date(),
      },
      usedFallback: false,
      imageProcessingFailed: false,
      reason: 'Analyzed via Gemini Vision',
    };
  } catch (error) {
    console.warn('[ImageAnalysisService] Gemini Vision failed, using fallback:', error.message);
    const fallback = buildMetadataFallback(itemData);
    fallback.errorMessage = error.message;
    return {
      analysis: fallback,
      usedFallback: true,
      imageProcessingFailed: true,
      reason: `Gemini Vision fallback: ${error.message}`,
    };
  }
}
