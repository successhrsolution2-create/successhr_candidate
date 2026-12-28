export const draftId = candidateId => 'success-public-apply:draft:candidate:' + candidateId

// A saved CMS form is data, never a command to open the last page.
// Only a draft from this browser session and the same candidate may resume.
export function resumeDraft(draft, candidate, sessionId, steps) {
  if (!candidate.id || !sessionId || !draft?.form || draft.id !== draftId(candidate.id) ||
      draft.sessionId !== sessionId || draft.baseUpdatedAt !== candidate.updatedAt) return null
  const step = draft.currentStep
  return { ...draft, currentStep: Number.isInteger(step) && step >= 0 && step < steps ? step : 0 }
}
