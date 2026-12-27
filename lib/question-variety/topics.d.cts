export type TopicQuestion = { subject?: string | null; answer?: string | null; question?: string | null };
export const MIN_TERM_CHARS: number;
export const MAX_TERM_CHARS: number;
export const MAX_KEY_CHARS: number;
export function topicKey(term: string): string;
export function cleanTopic(value: unknown): { term: string; key: string } | null;
export function matchesTopic(topic: string, question: TopicQuestion): boolean;
