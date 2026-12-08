import ItemReport from '../models/ItemReport.js';
import { analyzeItemImages } from '../services/imageAnalysisService.js';
import { computeItemEmbedding } from '../services/semanticMatchingService.js';
import { runWithAgentLogging } from './agentLogger.js';

export const ImageIntelligenceAgent = {
  name: 'Image Intelligence Agent',

  async execute({ itemId }) {
    return runWithAgentLogging({
      agentName: this.name,
      task: 'Analyze uploaded item images and extract structured visual attributes',
      inputReference: `ItemReport:${itemId}`,
      fn: async () => {
        const item = await ItemReport.findById(itemId);
        if (!item) {
          throw new Error(`ItemReport ${itemId} not found`);
        }

        const { analysis, usedFallback, imageProcessingFailed, reason } = await analyzeItemImages(item);
        item.aiAnalysis = analysis;

        const embedding = await computeItemEmbedding(item);
        if (embedding) {
          item.embedding = embedding;
        }

        await item.save();

        return {
          success: true,
          item,
          analysis,
          hasEmbedding: Boolean(embedding),
          usedFallback,
          imageProcessingFailed: Boolean(imageProcessingFailed),
          summary: `${reason}. Detected: ${analysis.object} (${analysis.color}, ${analysis.material}), confidence ${Math.round((analysis.confidence || 0) * 100)}%.`,
          logPayload: {
            object: analysis.object,
            category: analysis.category,
            color: analysis.color,
            material: analysis.material,
            processingStatus: analysis.processingStatus,
            featuresCount: analysis.features?.length || 0,
            hasEmbedding: Boolean(embedding),
          },
        };
      },
    });
  },
};
