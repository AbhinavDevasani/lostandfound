import { Type } from '@google/genai';
import { z } from 'zod';
import { generateStructuredJSON, isGeminiConfigured } from './geminiClient.js';

const QuestionsZodSchema = z.object({
  questions: z
    .array(
      z.object({
        id: z.string(),
        question: z.string().min(8),
        focusArea: z.string().default('identifying_detail'),
      })
    )
    .min(3)
    .max(5),
});

const EvaluationZodSchema = z.object({
  score: z.number().min(0).max(100),
  confidenceLevel: z.enum(['High', 'Medium', 'Low']),
  summary: z.string().min(5),
  questionFeedback: z.array(
    z.object({
      questionId: z.string(),
      matched: z.boolean(),
      reasoning: z.string(),
    })
  ),
});

const questionsResponseSchema = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          question: { type: Type.STRING },
          focusArea: { type: Type.STRING },
        },
        required: ['id', 'question', 'focusArea'],
      },
    },
  },
  required: ['questions'],
};

const evaluationResponseSchema = {
  type: Type.OBJECT,
  properties: {
    score: { type: Type.NUMBER, description: '0-100 score representing how accurately the claimant answers match the hidden details.' },
    confidenceLevel: { type: Type.STRING, description: 'High, Medium, or Low' },
    summary: { type: Type.STRING, description: 'Evaluation summary WITHOUT leaking the secret details.' },
    questionFeedback: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          questionId: { type: Type.STRING },
          matched: { type: Type.BOOLEAN },
          reasoning: { type: Type.STRING, description: 'Brief evaluation note without quoting secret answers verbatim.' },
        },
        required: ['questionId', 'matched', 'reasoning'],
      },
    },
  },
  required: ['score', 'confidenceLevel', 'summary', 'questionFeedback'],
};

function buildFallbackQuestions(foundItem) {
  const category = foundItem.category || 'item';
  const baseQuestions = [
    {
      id: 'q1',
      question: `Can you describe any unique internal contents, accessories, or attachments inside or attached to the ${foundItem.itemName}?`,
      focusArea: 'private_contents',
    },
    {
      id: 'q2',
      question: `Are there any specific scratches, stickers, engravings, initials, or hidden markings not visible in the public listing?`,
      focusArea: 'unique_markings',
    },
    {
      id: 'q3',
      question: `Can you specify exact identifying numbers, card names, lockscreen details, or distinctive brand/model specifics?`,
      focusArea: 'identifying_identifiers',
    },
  ];

  if (category === 'wallet' || category === 'bag') {
    baseQuestions.push({
      id: 'q4',
      question: 'Roughly what items or cards were inside the compartments when you lost it?',
      focusArea: 'compartment_contents',
    });
  } else if (category === 'electronics') {
    baseQuestions.push({
      id: 'q4',
      question: 'What case, wallpaper, sticker, or serial/model detail would confirm this device belongs to you?',
      focusArea: 'device_specifics',
    });
  }

  return baseQuestions;
}

export async function generateOwnershipQuestions({ lostItem, foundItem, privateDetails }) {
  const secretText = (privateDetails || '').trim();

  if (isGeminiConfigured() && secretText) {
    try {
      const res = await generateStructuredJSON({
        contents: [
          {
            text: `Generate 3 to 4 ownership verification questions to test whether the claimant owns this found item.
Public Found Item Info:
- Name: ${foundItem.itemName}
- Category: ${foundItem.category}
- Colour: ${foundItem.colour}
- Location Found: ${foundItem.location}

PRIVATE HIDDEN IDENTIFYING DETAILS (USE TO FORM QUESTIONS, NEVER REVEAL IN QUESTION TEXT):
"${secretText}"

Lost Item Context:
- Name: ${lostItem.itemName}
- Description: ${lostItem.description}

STRICT SECURITY RULE: Never include, hint at, or leak the hidden answers in the questions. Ask open-ended specific questions (e.g. "What specific sticker or engraving is on the back?" rather than "Does it have a NASA sticker?").`,
          },
        ],
        responseSchema: questionsResponseSchema,
        zodSchema: QuestionsZodSchema,
        systemInstruction:
          'You are the Ownership Verification Agent. Generate 3-4 security verification questions based on private finder notes without ever leaking the answers.',
      });

      return {
        questions: res.questions.map((q, i) => ({
          id: q.id || `q${i + 1}`,
          question: q.question,
          focusArea: q.focusArea || 'identifying_detail',
        })),
        usedFallback: false,
      };
    } catch (err) {
      console.warn('[VerificationService] Question generation fallback:', err.message);
    }
  }

  return {
    questions: buildFallbackQuestions(foundItem),
    usedFallback: true,
  };
}

/**
 * Deterministic verification rules applied on top of structured evaluation.
 * Prevents treating a single raw LLM score blindly as absolute proof.
 */
export function applyVerificationRules(rawScore, matchedCount, totalQuestions) {
  const matchRatio = totalQuestions > 0 ? matchedCount / totalQuestions : 0;
  // Blend model score with discrete question match ratio
  const calibratedScore = Math.round(rawScore * 0.7 + matchRatio * 100 * 0.3);

  if (calibratedScore >= 72 && matchRatio >= 0.5) {
    return {
      score: calibratedScore,
      passed: true,
      needsAdminReview: false,
      status: 'Passed',
    };
  }
  if (calibratedScore >= 45) {
    return {
      score: calibratedScore,
      passed: false,
      needsAdminReview: true,
      status: 'Admin Review',
    };
  }
  return {
    score: calibratedScore,
    passed: false,
    needsAdminReview: false,
    status: 'Failed',
  };
}

function deterministicAnswerEvaluation(questions, answers, privateDetails) {
  const secretTokens = new Set(
    (privateDetails || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !['the', 'and', 'with', 'inside', 'there', 'has', 'was'].includes(w))
  );

  const answerMap = new Map(answers.map((a) => [a.questionId, a.answer || '']));
  const combinedAnswerText = answers.map((a) => a.answer || '').join(' ').toLowerCase();

  let matchedKeywords = 0;
  for (const kw of secretTokens) {
    if (combinedAnswerText.includes(kw)) matchedKeywords++;
  }

  const keywordRatio = secretTokens.size > 0 ? matchedKeywords / Math.min(secretTokens.size, 6) : 0;
  const rawScore = Math.min(100, Math.round(keywordRatio * 100));

  const questionFeedback = questions.map((q) => {
    const ans = (answerMap.get(q.id) || '').toLowerCase();
    let localHits = 0;
    for (const kw of secretTokens) {
      if (ans.includes(kw)) localHits++;
    }
    const matched = localHits >= 1 && ans.trim().length >= 3;
    return {
      questionId: q.id,
      matched,
      reasoning: matched
        ? 'Response aligns with private identifying markers on record.'
        : 'Insufficient alignment with recorded private details.',
    };
  });

  const matchedCount = questionFeedback.filter((f) => f.matched).length;
  const rules = applyVerificationRules(rawScore, matchedCount, questions.length);

  return {
    ...rules,
    confidenceLevel: rules.passed ? 'High' : rules.needsAdminReview ? 'Medium' : 'Low',
    summary: rules.passed
      ? 'Claimant responses aligned strongly with confidential finder records.'
      : rules.needsAdminReview
      ? 'Partial match detected; routed to administrator review for final verification.'
      : 'Claimant responses did not sufficiently match the confidential item details.',
    questionFeedback,
    usedFallback: true,
  };
}

export async function evaluateOwnershipAnswers({ foundItem, privateDetails, questions, answers }) {
  const secretText = (privateDetails || '').trim();

  if (isGeminiConfigured() && secretText) {
    try {
      const qaPairs = questions.map((q) => {
        const ans = answers.find((a) => a.questionId === q.id)?.answer || '(No answer provided)';
        return `- [${q.id}] Question: ${q.question}\n  Claimant Answer: ${ans}`;
      });

      const aiEval = await generateStructuredJSON({
        contents: [
          {
            text: `Evaluate the claimant's ownership answers against the confidential finder details.
Item: ${foundItem.itemName} (${foundItem.category}, ${foundItem.colour})
CONFIDENTIAL FINDER DETAILS (GROUND TRUTH):
"${secretText}"

QUESTIONS & CLAIMANT ANSWERS:
${qaPairs.join('\n')}

RULES:
- Compare meaning semantically (e.g., "red university ID" matches "crimson student card").
- NEVER quote or reveal the confidential details verbatim in summary or reasoning.
- Be strict if answers contradict confidential details or are vague guesses.`,
          },
        ],
        responseSchema: evaluationResponseSchema,
        zodSchema: EvaluationZodSchema,
        systemInstruction:
          'You are the Ownership Verification Agent. Evaluate accuracy objectively and never leak confidential details in your feedback.',
      });

      const matchedCount = aiEval.questionFeedback.filter((f) => f.matched).length;
      const rules = applyVerificationRules(aiEval.score, matchedCount, questions.length);

      return {
        ...rules,
        confidenceLevel: aiEval.confidenceLevel,
        summary: aiEval.summary,
        questionFeedback: aiEval.questionFeedback,
        usedFallback: false,
      };
    } catch (err) {
      console.warn('[VerificationService] Gemini evaluation failed, using fallback:', err.message);
    }
  }

  return deterministicAnswerEvaluation(questions, answers, secretText);
}
