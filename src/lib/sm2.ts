import { Flashcard } from "@/types/academic";

export type SM2Rating = "again" | "hard" | "medium" | "easy";

const QUALITY_MAP: Record<SM2Rating, number> = {
  again: 1,
  hard: 3,
  medium: 4,
  easy: 5,
};

/**
 * Implements the SuperMemo-2 (SM-2) Spaced Repetition algorithm.
 */
export function scheduleSM2(card: Flashcard, rating: SM2Rating): Flashcard {
  const quality = QUALITY_MAP[rating];
  let { interval, repetitions, easeFactor } = card;

  if (quality < 3) {
    repetitions = 0;
    interval = 1;
  } else {
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 6;
    } else {
      interval = Math.round(interval * easeFactor);
    }
    repetitions += 1;
  }

  easeFactor =
    easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  if (easeFactor < 1.3) {
    easeFactor = 1.3;
  }

  const nextDate = new Date();
  if (rating === "again") {
    // Review again in 10 minutes
    nextDate.setMinutes(nextDate.getMinutes() + 10);
  } else {
    nextDate.setDate(nextDate.getDate() + interval);
  }

  return {
    ...card,
    interval,
    repetitions,
    easeFactor: Number(easeFactor.toFixed(2)),
    nextReviewDate: nextDate.toISOString(),
    lastRating: rating,
  };
}
