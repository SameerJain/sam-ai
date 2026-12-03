// Single source of truth for chat size caps (client + server).
export const MAX_INPUT_CHARS = 4000;
export const MAX_HISTORY_MESSAGES = 30;
export const MAX_OUTPUT_TOKENS = 3072; // ~12k chars, matches MAX_ANSWER_CHARS so breakdowns aren't cut by the token cap first
export const MAX_ANSWER_CHARS = 12000;
// One picture per message: the page shrinks it to this long side as a JPEG, which lands well under the char cap.
export const MAX_IMAGE_SIDE = 1568;
export const MAX_IMAGE_CHARS = 1_500_000;
