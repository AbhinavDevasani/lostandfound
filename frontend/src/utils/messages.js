export const REPORT_MESSAGES = {
  lost: {
    submitted: 'Your lost item report has been submitted successfully.',
    matchesFound:
      'Good news! We found some potentially matching items. Please review the results below to see if any belong to you.',
    noMatches:
      "We couldn't find any matching items right now. Don't worry! Your report has been saved, and we'll notify you if a potential match is found.",
    imageFailed:
      "We couldn't analyze your image. Please try uploading another clear image.",
    submitError:
      'We could not submit your lost item report right now. Please check your details and try again.',
  },
  found: {
    submitted: 'Your found item report has been submitted successfully.',
    matchesFound:
      'We found some potentially matching lost-item reports. You can review the results below.',
    noMatches:
      'No matching lost-item reports were found at the moment. Your found-item report has been saved.',
    imageFailed:
      "We couldn't analyze your image. Please try uploading a clearer image.",
    submitError:
      'We could not submit your found item report right now. Please check your details and try again.',
  },
};

export const CONTEXT_MESSAGES = {
  login: {
    success: 'Welcome back! You have signed in successfully.',
    error: 'Invalid email or password. Please check your credentials and try again.',
  },
  register: {
    success: 'Your account has been created successfully.',
    error: 'We could not create your account right now. Please verify your details and try again.',
  },
  logout: {
    success: 'You have signed out safely.',
  },
  image_upload: {
    invalidType: 'Please upload JPEG, PNG, WEBP, or GIF images only.',
    tooLarge: 'Each uploaded image must be 6MB or smaller.',
    tooMany: 'You can upload up to 4 images per report.',
  },
  notifications: {
    markedRead: 'Notification marked as read.',
    markedAllRead: 'All notifications marked as read.',
    loadError: 'Unable to load notifications right now. Please refresh in a moment.',
  },
  verification: {
    loadError: 'Unable to load verification questions right now. Please try again.',
    submitError: 'Unable to submit your verification answers right now. Please try again.',
    passed: 'Ownership verified! You can now arrange a safe item handover.',
    review: 'Your answers have been sent to a campus administrator for review.',
    failed: 'Your answers did not match the recorded item details.',
  },
  recovery: {
    scheduled: 'Handover details saved. Both parties have been notified.',
    scheduleError: 'Could not schedule the handover right now. Please check the details and try again.',
    confirmed: 'Recovery confirmed! Thank you for completing the handover.',
    pendingOtherParty: 'Your confirmation has been recorded. Waiting for final approval.',
    confirmError: 'Could not update the recovery status right now. Please try again.',
  },
  match: {
    loadError: 'Unable to load potential match details right now.',
  },
  chatbot: {
    empty: 'Please enter a question before sending.',
    unavailable: 'The Lost & Found Assistant is temporarily unavailable. Please try again shortly.',
  },
  general: {
    networkError: 'Unable to connect to the server. Please check your connection and try again.',
    serverError: 'Something went wrong on our end. Please try again in a moment.',
  },
};

const TECHNICAL_PATTERNS = [
  /gemini/i,
  /mongoose/i,
  /mongo/i,
  /zod/i,
  /econnrefused/i,
  /timeout/i,
  /etimedout/i,
  /stack/i,
  /syntaxerror/i,
  /typeerror/i,
  /cast to objectid/i,
  /cloudinary/i,
  /api_key/i,
];

export function getSafeErrorMessage(err, context = 'general') {
  if (!err?.response) {
    return CONTEXT_MESSAGES.general.networkError;
  }

  const status = err.response.status;
  const rawMessage = err.response?.data?.message;

  if (status >= 500) {
    return CONTEXT_MESSAGES[context]?.error ||
      CONTEXT_MESSAGES[context]?.submitError ||
      CONTEXT_MESSAGES.general.serverError;
  }

  if (typeof rawMessage === 'string' && rawMessage.trim().length > 0 && rawMessage.length <= 180) {
    const isTechnical = TECHNICAL_PATTERNS.some((rx) => rx.test(rawMessage));
    if (!isTechnical) {
      return rawMessage.trim();
    }
  }

  return (
    CONTEXT_MESSAGES[context]?.error ||
    CONTEXT_MESSAGES[context]?.submitError ||
    CONTEXT_MESSAGES.general.serverError
  );
}

export function getReportSummaryMessages({ reportType, matches = [], imageProcessingFailed = false }) {
  const isLost = reportType === 'lost';
  const copy = isLost ? REPORT_MESSAGES.lost : REPORT_MESSAGES.found;

  return {
    submissionMessage: copy.submitted,
    imageWarning: imageProcessingFailed ? copy.imageFailed : null,
    matchMessage: matches.length > 0 ? copy.matchesFound : copy.noMatches,
    hasMatches: matches.length > 0,
    matchesCount: matches.length,
  };
}
