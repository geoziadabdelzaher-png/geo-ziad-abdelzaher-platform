import { NextRequest, NextResponse } from "next/server";
import {
  generateMindMapFromCourse,
  generateSummaryFromChunks,
} from "@/lib/ai-provider";
import { PDFChapter, PDFChunk } from "@/types/academic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, courseTitle, chapter, chapters = [], chunks = [] } = body as {
      action: "summary" | "mindmap";
      courseTitle?: string;
      chapter?: PDFChapter;
      chapters?: PDFChapter[];
      chunks: PDFChunk[];
    };

    if (action === "summary" && chapter) {
      const summary = generateSummaryFromChunks(chapter, chunks);
      return NextResponse.json({ summary });
    }

    if (action === "mindmap") {
      const nodes = generateMindMapFromCourse(
        courseTitle || "المقرر الدراسي",
        chapters,
        chunks
      );
      return NextResponse.json({ nodes });
    }

    return NextResponse.json({ error: "Invalid study-tools action" }, { status: 400 });
  } catch (err) {
    console.error("Study tools API error:", err);
    return NextResponse.json(
      { error: "Failed to generate study tools" },
      { status: 500 }
    );
  }
}
