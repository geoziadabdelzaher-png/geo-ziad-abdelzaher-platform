import { NextRequest, NextResponse } from "next/server";
import { generateProfessorResponse, isLiveAIEnabled } from "@/lib/ai-provider";
import { PDFChapter, PDFChunk, ProfessorStyle, ProfessorTone } from "@/types/academic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      question,
      style = "academic",
      tone = "msa",
      chunks = [],
      chapters = [],
      courseTitle = "المقرر الدراسي",
    } = body as {
      question: string;
      style: ProfessorStyle;
      tone: ProfessorTone;
      chunks: PDFChunk[];
      chapters: PDFChapter[];
      courseTitle: string;
    };

    if (!question?.trim()) {
      return NextResponse.json({ error: "Question is required" }, { status: 400 });
    }

    const result = await generateProfessorResponse({
      question,
      style,
      tone,
      chunks,
      chapters,
      courseTitle,
    });

    return NextResponse.json({
      ...result,
      mode: isLiveAIEnabled() ? "live" : "demo",
    });
  } catch (err) {
    console.error("Chat API error:", err);
    return NextResponse.json(
      { error: "Failed to generate professor response" },
      { status: 500 }
    );
  }
}
