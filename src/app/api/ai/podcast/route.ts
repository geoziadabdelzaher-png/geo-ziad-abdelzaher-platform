import { NextRequest, NextResponse } from "next/server";
import { generatePodcastSegments } from "@/lib/ai-provider";
import { PDFChapter, PDFChunk, PodcastDuration, PodcastFormat } from "@/types/academic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      chapter,
      chunks = [],
      format = "dialogue",
      durationPreset = "short",
    } = body as {
      chapter: PDFChapter;
      chunks: PDFChunk[];
      format: PodcastFormat;
      durationPreset: PodcastDuration;
    };

    if (!chapter) {
      return NextResponse.json({ error: "Chapter is required" }, { status: 400 });
    }

    const segments = generatePodcastSegments({
      chapter,
      chunks,
      format,
      durationPreset,
    });

    const totalDurationSec =
      segments.length > 0 ? segments[segments.length - 1].endTimeSec : 0;

    return NextResponse.json({
      segments,
      totalDurationSec,
    });
  } catch (err) {
    console.error("Podcast API error:", err);
    return NextResponse.json(
      { error: "Failed to generate podcast episode" },
      { status: 500 }
    );
  }
}
