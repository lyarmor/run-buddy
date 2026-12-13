export { calculateHrProfile, computeHrZones } from './hrZones';
export { analyzeRun } from './engine';
export { buildCoachPrompt } from './promptBuilder';
export {
  GeminiApiError,
  extractGeminiText,
  generateGeminiReview,
  testGeminiConnection,
} from './geminiClient';
export type { GeminiResponseJson } from './geminiClient';
export {
  WORKOUT_TYPE_LABELS,
  classifyWorkoutType,
  computeAerobicEf,
  computeExecutionScore,
  computeTrimpAndRecovery,
  computeVirtualSplits,
} from './advancedMetrics';
export { computePersonalRecords, computeTrendSummary } from './trends';
