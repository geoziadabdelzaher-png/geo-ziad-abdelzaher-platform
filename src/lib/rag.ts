import { Citation, PDFChapter, PDFChunk, PDFPageContent } from "@/types/academic";

const ARABIC_STOPWORDS = new Set([
  "في",
  "من",
  "على",
  "إلى",
  "عن",
  "مع",
  "هذا",
  "هذه",
  "التي",
  "الذي",
  "أن",
  "إن",
  "كان",
  "كانت",
  "هو",
  "هي",
  "ما",
  "لا",
  "أو",
  "و",
  "the",
  "is",
  "are",
  "of",
  "and",
  "to",
  "in",
  "for",
  "a",
  "an",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !ARABIC_STOPWORDS.has(w));
}

export function detectChapters(pages: PDFPageContent[]): PDFChapter[] {
  const chapters: PDFChapter[] = [];
  const headingRegex =
    /^(الفصل\s+\S+|الوحدة\s+\S+|الباب\s+\S+|Chapter\s+\d+|Unit\s+\d+|Section\s+\d+|\d+\.\s+[\p{L}\s]{4,})/imu;

  pages.forEach((page) => {
    const lines = page.text
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    for (const line of lines.slice(0, 6)) {
      if (headingRegex.test(line) && line.length < 110) {
        if (chapters.length > 0) {
          chapters[chapters.length - 1].endPage = Math.max(
            chapters[chapters.length - 1].startPage,
            page.pageNumber - 1
          );
        }
        chapters.push({
          id: `ch-${chapters.length + 1}`,
          title: line,
          startPage: page.pageNumber,
          endPage: page.pageNumber,
        });
        break;
      }
    }
  });

  if (chapters.length === 0 && pages.length > 0) {
    const chunkSize = Math.max(1, Math.ceil(pages.length / 3));
    for (let i = 0; i < pages.length; i += chunkSize) {
      const start = pages[i].pageNumber;
      const end = pages[Math.min(i + chunkSize - 1, pages.length - 1)].pageNumber;
      chapters.push({
        id: `ch-${chapters.length + 1}`,
        title: `القسم ${chapters.length + 1} (ص ${start}–${end})`,
        startPage: start,
        endPage: end,
      });
    }
  } else if (chapters.length > 0 && pages.length > 0) {
    chapters[chapters.length - 1].endPage = pages[pages.length - 1].pageNumber;
  }

  return chapters;
}

export function buildChunks(
  courseId: string,
  pages: PDFPageContent[],
  chapters: PDFChapter[]
): PDFChunk[] {
  const chunks: PDFChunk[] = [];

  for (const page of pages) {
    const chapter = chapters.find(
      (c) => page.pageNumber >= c.startPage && page.pageNumber <= c.endPage
    );
    const paragraphs = page.text
      .split(/\n{2,}|(?<=[.!؟])\s+(?=[A-Z\u0600-\u06FF])/)
      .map((p) => p.trim())
      .filter((p) => p.length > 30);

    if (paragraphs.length === 0 && page.text.trim().length > 0) {
      chunks.push({
        id: `${courseId}-p${page.pageNumber}-0`,
        courseId,
        chapterId: chapter?.id,
        pageNumber: page.pageNumber,
        text: page.text.trim(),
        tokens: tokenize(page.text),
      });
      continue;
    }

    // Group into ~450 char chunks
    let buffer = "";
    let idx = 0;
    for (const para of paragraphs) {
      if (buffer.length + para.length > 500 && buffer.length > 0) {
        chunks.push({
          id: `${courseId}-p${page.pageNumber}-${idx++}`,
          courseId,
          chapterId: chapter?.id,
          pageNumber: page.pageNumber,
          text: buffer.trim(),
          tokens: tokenize(buffer),
        });
        buffer = para;
      } else {
        buffer += (buffer ? "\n" : "") + para;
      }
    }
    if (buffer.trim()) {
      chunks.push({
        id: `${courseId}-p${page.pageNumber}-${idx}`,
        courseId,
        chapterId: chapter?.id,
        pageNumber: page.pageNumber,
        text: buffer.trim(),
        tokens: tokenize(buffer),
      });
    }
  }

  return chunks;
}

export function retrieveRelevantChunks(
  query: string,
  chunks: PDFChunk[],
  chapters: PDFChapter[],
  topK = 4
): { chunk: PDFChunk; score: number; citation: Citation }[] {
  const queryTokens = tokenize(query);
  if (chunks.length === 0) return [];

  const scored = chunks.map((chunk) => {
    let overlap = 0;
    const chunkSet = new Set(chunk.tokens);
    for (const qt of queryTokens) {
      if (chunkSet.has(qt)) overlap += 2;
      else if (chunk.text.toLowerCase().includes(qt)) overlap += 1;
    }
    // Slight boost for exact phrase match
    if (query.trim().length > 4 && chunk.text.toLowerCase().includes(query.trim().toLowerCase())) {
      overlap += 5;
    }
    const score = overlap / Math.sqrt(Math.max(1, chunk.tokens.length));
    const chapter = chapters.find((c) => c.id === chunk.chapterId);
    const excerpt =
      chunk.text.length > 180 ? chunk.text.slice(0, 180).trim() + "..." : chunk.text;
    return {
      chunk,
      score,
      citation: {
        pageNumber: chunk.pageNumber,
        excerpt,
        chapterTitle: chapter?.title,
      },
    };
  });

  scored.sort((a, b) => b.score - a.score);
  const results = scored.slice(0, topK);

  // If no keyword matched at all, still return first chunks so answer is grounded
  if (results.every((r) => r.score === 0)) {
    return chunks.slice(0, Math.min(topK, chunks.length)).map((chunk) => {
      const chapter = chapters.find((c) => c.id === chunk.chapterId);
      return {
        chunk,
        score: 0.1,
        citation: {
          pageNumber: chunk.pageNumber,
          excerpt: chunk.text.slice(0, 180).trim() + "...",
          chapterTitle: chapter?.title,
        },
      };
    });
  }

  return results;
}
