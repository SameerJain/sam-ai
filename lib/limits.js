// Single source of truth for chat size caps (client + server).
export const MAX_INPUT_CHARS = 4000;
export const MAX_HISTORY_MESSAGES = 30;
export const MAX_OUTPUT_TOKENS = 3072; // ~12k chars, matches MAX_ANSWER_CHARS so breakdowns aren't cut by the token cap first
export const MAX_ANSWER_CHARS = 12000;
