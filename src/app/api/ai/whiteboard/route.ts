import { NextRequest, NextResponse } from "next/server";
import { generateWhiteboardScenes } from "@/lib/ai-provider";
import { PDFChapter, PDFChunk } from "@/types/academic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { chapter, chunks = [] } = body as {
      chapter: PDFChapter;
      chunks: PDFChunk[];
    };

    if (!chapter) {
      return NextResponse.json({ error: "Chapter is required" }, { status: 400 });
    }

    const scenes = generateWhiteboardScenes({ chapter, chunks });
    return NextResponse.json({ scenes });
  } catch (err) {
    console.error("Whiteboard API error:", err);
    return NextResponse.json(
      { error: "Failed to generate whiteboard scenes" },
      { status: 500 }
    );
  }
}
