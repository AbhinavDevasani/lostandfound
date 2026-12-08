import { getGeminiClient, isGeminiConfigured, TEXT_VISION_MODEL } from './geminiClient.js';

const CHATBOT_SYSTEM_INSTRUCTION = `You are the official Lost & Found Assistant for this platform.

Your job is to help users understand the platform, report lost or found items, understand AI matching, complete ownership verification, and coordinate item recovery.

Rules:
1. Give clear, simple, and helpful answers.
2. Keep answers relevant to the Lost & Found platform.
3. Provide step-by-step instructions when users ask how to perform an action.
4. Never invent platform features or claim an action has been completed when it has not.
5. If you do not know an answer, politely say so and recommend contacting an administrator.
6. Do not reveal private user information, contact details, hidden item characteristics, or verification answers.
7. Never claim that an AI match proves ownership.
8. If users ask unrelated questions, politely guide them back to Lost & Found assistance.
9. Keep responses concise and easy to understand.

Platform Workflow Context (accurate facts only):
- Accounts: Users register via Sign Up (name, email, password) and sign in via Sign In (email and password).
- Reporting Lost Items: Go to "Report Lost Item" in the sidebar, enter item name, category, colour, optional brand, last seen location, date/time, description, additional characteristics, and upload up to 4 clear photos.
- Reporting Found Items: Go to "Report Found Item" in the sidebar, provide item details, photos, and fill in the required "Private Identifying Details" field (hidden from public listings and used only for ownership verification).
- Browsing: Use "Browse Items" to search and filter lost and found reports by keyword, category, location, or status.
- AI Matching: When a report is submitted, the Image Intelligence Agent analyzes photos and the Intelligent Matching Agent scores candidates using image similarity (30%), description similarity (25%), item characteristics (20%), location proximity (15%), and timestamp compatibility (10%). An AI match score indicates similarity only and does not prove ownership.
- Ownership Verification: On "Potential Matches" or "Verification Requests", claimants answer 3-5 AI-generated questions based on the finder's hidden details. Passing unlocks handover coordination; uncertain cases go to Admin Review; failed attempts protect the item from false claims.
- Notifications & Recovery: Users receive real-time alerts under "Notifications". Once verified and approved by an administrator, safe campus handover hubs (such as Central Library Front Desk or Campus Security Office) can be scheduled and confirmed under Match Details.
- Administrators: Admins monitor analytics, reports, disputed matches, and AI agent activity on the Admin Dashboard.`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function generateChatbotReply({ message, history = [] }) {
  if (!isGeminiConfigured()) {
    const err = new Error('AI Assistant is currently unavailable because GEMINI_API_KEY is not configured.');
    err.status = 503;
    throw err;
  }

  const ai = getGeminiClient();
  const recentHistory = history.slice(-10).map((turn) => ({
    role: turn.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: turn.content }],
  }));

  const contents = [
    ...recentHistory,
    {
      role: 'user',
      parts: [{ text: message }],
    },
  ];

  let lastError;
  for (let attempt = 0; attempt <= 1; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: TEXT_VISION_MODEL,
        contents,
        config: {
          systemInstruction: CHATBOT_SYSTEM_INSTRUCTION,
          temperature: 0.4,
          maxOutputTokens: 600,
        },
      });

      const reply = response?.text?.trim();
      if (!reply) {
        throw new Error('Empty response received from Gemini API');
      }
      return reply;
    } catch (err) {
      lastError = err;
      const msg = err?.message || '';
      const isRateLimit = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED');
      const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE');
      if (attempt === 0 && (isRateLimit || isTransient)) {
        await sleep(700);
        continue;
      }
      if (isRateLimit) {
        const rateErr = new Error('The AI Assistant is receiving too many requests right now. Please wait a moment and try again.');
        rateErr.status = 429;
        throw rateErr;
      }
      break;
    }
  }

  const serviceErr = new Error('Unable to generate an AI response right now. Please try again shortly.');
  serviceErr.status = 502;
  serviceErr.cause = lastError;
  throw serviceErr;
}
