"use client";

import { Course, PDFPageContent } from "@/types/academic";
import { buildChunks, detectChapters } from "./rag";

/**
 * Parses an uploaded PDF file in the browser using pdfjs-dist,
 * extracts headings, equations, and text per page, triggers OCR fallback for empty pages,
 * and builds RAG chunks & Table of Contents.
 */
export async function parsePdfFileToCourse(
  file: File,
  onProgress?: (percent: number, message: string) => void
): Promise<Course> {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/pdf.worker.min.mjs`;

  onProgress?.(10, "جاري قراءة ملف PDF...");
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const totalPages = pdf.numPages;

  const pages: PDFPageContent[] = [];

  for (let p = 1; p <= totalPages; p++) {
    const page = await pdf.getPage(p);
    const textContent = await page.getTextContent();
    const items = textContent.items as Array<{ str?: string; hasEOL?: boolean }>;

    let pageText = "";
    for (const item of items) {
      if (item.str) {
        pageText += item.str + (item.hasEOL ? "\n" : " ");
      }
    }
    pageText = pageText.replace(/[ \t]+/g, " ").trim();

    let ocrUsed = false;
    if (pageText.length < 20) {
      // Trigger OCR fallback hook for scanned pages
      try {
        const res = await fetch("/api/pdf/ocr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pageNumber: p, fileName: file.name }),
        });
        if (res.ok) {
          const ocr = await res.json();
          pageText = ocr.text || pageText;
          ocrUsed = true;
        }
      } catch {
        // Ignore OCR network error
      }
    }

    const lines = pageText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const headings = lines.filter((l) => l.length > 4 && l.length < 90).slice(0, 2);
    const equations = pageText.match(/[A-Za-zσɛΔ]+\s*=\s*[^\n,;]{2,30}/g) || [];

    pages.push({
      pageNumber: p,
      text: pageText,
      headings,
      equations: equations.slice(0, 4),
      ocrUsed,
    });

    const pct = 15 + Math.round((p / totalPages) * 70);
    onProgress?.(pct, `استخراج صفحة ${p} من ${totalPages}...`);
  }

  onProgress?.(90, "بناء فهرس الفصول وفهرسة البحث الذكي (RAG)...");
  const courseId = `course-${Date.now()}`;
  const chapters = detectChapters(pages);
  const chunks = buildChunks(courseId, pages, chapters);
  const cleanTitle = file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ");

  const pdfDataUrl = URL.createObjectURL(file);

  onProgress?.(100, "اكتمل التحليل بنجاح!");

  return {
    id: courseId,
    title: cleanTitle,
    titleEn: cleanTitle,
    subject: "مقرر مرفوع (PDF)",
    fileName: file.name,
    fileSizeBytes: file.size,
    totalPages,
    progressPercent: 5,
    lastStudiedAt: new Date().toISOString().split("T")[0],
    weakTopics: chapters.slice(0, 2).map((c) => c.title),
    chapters,
    pages,
    chunks,
    isSample: false,
    pdfDataUrl,
  };
}
