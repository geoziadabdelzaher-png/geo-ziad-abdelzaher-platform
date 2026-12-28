import { NextRequest, NextResponse } from "next/server";
import { generateAdaptiveQuestions } from "@/lib/ai-provider";
import { PDFChapter, PDFChunk, QuestionDifficulty, QuestionType } from "@/types/academic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      chunks = [],
      chapters = [],
      difficulty = "medium",
      types = ["mcq", "true_false"],
      count = 5,
      seenIds = [],
    } = body as {
      chunks: PDFChunk[];
      chapters: PDFChapter[];
      difficulty: QuestionDifficulty;
      types: QuestionType[];
      count: number;
      seenIds: string[];
    };

    const questions = await generateAdaptiveQuestions({
      chunks,
      chapters,
      difficulty,
      types,
      count: Math.min(20, Math.max(1, count)),
      seenIds,
    });

    return NextResponse.json({ questions });
  } catch (err) {
    console.error("Quiz API error:", err);
    return NextResponse.json(
      { error: "Failed to generate adaptive questions" },
      { status: 500 }
    );
  }
}
