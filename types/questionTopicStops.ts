/** "Too much of this" (docs/question-topic-stop-plan.md Phase 3). */
export type TopicStopGame = "live" | "speed";

export type TopicStop = { id: string; term: string; createdAt: string };

/** A waiting question a stop would reject. */
export type TopicMatch = { id: string; game: TopicStopGame; question: string };

/** The question the button was pressed on. */
export type TopicStopTarget = { game: TopicStopGame; id: string; subject: string | null; answer: string };

/** One press of Stop: the ids really rejected. Undo sends these back. */
export type TopicStopResult = { stop: TopicStop; existed: boolean; live: string[]; speed: string[] };

/** What the lists are told after a stop or its Undo. `rejected` is empty after an Undo. */
export type TopicChange = { seq: number; rejected: string[] };
