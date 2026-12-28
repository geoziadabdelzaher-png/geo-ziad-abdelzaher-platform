"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileText,
  GraduationCap,
  HelpCircle,
  Layers,
  Lightbulb,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { AppLanguage, Course, NavSection } from "@/types/academic";
import { getDict } from "@/lib/i18n";
import { parsePdfFileToCourse } from "@/lib/pdf-client";

interface LibraryModuleProps {
  lang: AppLanguage;
  courses: Course[];
  activeCourse: Course | null;
  initialReaderPage?: number;
  onSelectCourse: (courseId: string) => void;
  onAddCourse: (course: Course) => void;
  onDeleteCourse: (courseId: string) => void;
  onNavigate: (nav: NavSection) => void;
  onQuickActionProfessor: (prompt: string) => void;
  onQuickActionQuiz: (topicText: string) => void;
  onQuickActionFlashcard: (text: string, pageNumber: number) => void;
}

export function LibraryModule({
  lang,
  courses,
  activeCourse,
  initialReaderPage,
  onSelectCourse,
  onAddCourse,
  onDeleteCourse,
  onNavigate,
  onQuickActionProfessor,
  onQuickActionQuiz,
  onQuickActionFlashcard,
}: LibraryModuleProps) {
  const t = getDict(lang);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadMessage, setUploadMessage] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [readerOpen, setReaderOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedText, setSelectedText] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (initialReaderPage && initialReaderPage >= 1 && activeCourse) {
      setCurrentPage(Math.min(initialReaderPage, activeCourse.totalPages));
      setReaderOpen(true);
    }
  }, [initialReaderPage, activeCourse]);

  // Render real PDF page onto canvas when pdfDataUrl is available
  useEffect(() => {
    if (!readerOpen || !activeCourse?.pdfDataUrl || !pdfCanvasRef.current) return;
    let cancelled = false;

    (async () => {
      try {
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/pdf.worker.min.mjs`;
        const pdf = await pdfjsLib.getDocument({ url: activeCourse.pdfDataUrl! }).promise;
        const page = await pdf.getPage(currentPage);
        if (cancelled || !pdfCanvasRef.current) return;

        const viewport = page.getViewport({ scale: 1.25 });
        const canvas = pdfCanvasRef.current;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.height = viewport.height;
        canvas.width = viewport.width;
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      } catch {
        // Fallback silently to structured text reader
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [readerOpen, activeCourse?.pdfDataUrl, currentPage]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setUploadError(
        lang === "ar"
          ? "يرجى اختيار ملف بصيغة PDF فقط."
          : "Please select a valid PDF file."
      );
      return;
    }

    setUploadError(null);
    setUploading(true);
    setUploadProgress(5);
    try {
      const parsed = await parsePdfFileToCourse(file, (pct, msg) => {
        setUploadProgress(pct);
        setUploadMessage(msg);
      });
      onAddCourse(parsed);
      onSelectCourse(parsed.id);
      setCurrentPage(1);
      setReaderOpen(true);
    } catch (err) {
      console.error(err);
      setUploadError(
        lang === "ar"
          ? "تعذر تحليل ملف PDF. تأكد من أن الملف غير تالف أو محمي بكلمة مرور."
          : "Could not parse the PDF file. Please ensure it is not corrupted or password-protected."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleTextSelection = () => {
    const sel = window.getSelection()?.toString().trim();
    if (sel && sel.length > 6) {
      setSelectedText(sel);
    }
  };

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  const pageData = activeCourse
    ? activeCourse.pages.find((p) => p.pageNumber === currentPage) ||
      activeCourse.pages[0]
    : undefined;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[var(--text-primary)]">
            {t.library.title}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {t.library.subtitle}
          </p>
        </div>
      </div>

      {/* Drag & Drop PDF Upload */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`relative cursor-pointer rounded-2xl border-2 border-dashed p-6 sm:p-8 transition-all text-center ${
          isDragging
            ? "border-teal-600 bg-teal-500/10"
            : "border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-teal-600/60"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        {uploading ? (
          <div className="max-w-md mx-auto space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-teal-600 mx-auto" />
            <p className="font-semibold text-sm">{uploadMessage || t.library.processing}</p>
            <div className="w-full h-2 bg-[var(--bg-secondary)] rounded-full overflow-hidden">
              <div
                className="h-full bg-teal-600 transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-teal-600/10 text-teal-700 dark:text-teal-300 flex items-center justify-center mx-auto">
              <UploadCloud className="w-6 h-6" />
            </div>
            <p className="font-bold text-base text-[var(--text-primary)]">
              {t.library.uploadTitle}
            </p>
            <p className="text-xs text-[var(--text-muted)]">{t.library.uploadHint}</p>
          </div>
        )}
        {uploadError && (
          <p className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">
            {uploadError}
          </p>
        )}
      </div>

      {/* Empty State or Course Cards Grid */}
      {courses.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-10 text-center space-y-2">
          <p className="font-bold text-base text-[var(--text-primary)]">
            {lang === "ar"
              ? "مكتبة المواد فارغة حالياً"
              : "Your course library is currently empty"}
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            {lang === "ar"
              ? "ارفع أول ملف PDF من المربع بالأعلى للبدء في الشرح الذكي والامتحانات."
              : "Upload your first PDF above to start AI explanations, quizzes, and study tools."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {courses.map((course) => {
            const isSelected = course.id === activeCourse?.id;
            return (
              <div
                key={course.id}
                onClick={() => onSelectCourse(course.id)}
                className={`rounded-2xl border p-5 bg-[var(--bg-card)] transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                  isSelected
                    ? "border-teal-600 ring-1 ring-teal-600/30 shadow-sm"
                    : "border-[var(--border-subtle)] hover:border-teal-600/40"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-xl bg-teal-700/10 dark:bg-teal-400/10 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-base text-[var(--text-primary)] leading-snug">
                          {lang === "ar" ? course.title : course.titleEn}
                        </h3>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                          {course.subject} • {course.totalPages} {t.pages}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCourse(course.id);
                      }}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-600 hover:bg-red-500/10 transition-colors"
                      title={lang === "ar" ? "حذف المادة" : "Delete course"}
                      aria-label={lang === "ar" ? "حذف المادة" : "Delete course"}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[var(--text-secondary)]">
                        {t.library.progress}
                      </span>
                      <span className="font-bold text-teal-700 dark:text-teal-300">
                        {course.progressPercent}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-teal-600 dark:bg-teal-400 transition-all"
                        style={{ width: `${course.progressPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Meta & Weak Topics */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {t.library.lastStudied}: {course.lastStudiedAt}
                    </span>
                  </div>

                  {course.weakTopics.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {t.library.weakTopics}:
                      </span>
                      {course.weakTopics.map((wt, i) => (
                        <span
                          key={i}
                          className="text-[11px] px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-800 dark:text-amber-300"
                        >
                          {wt}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick-Launch Buttons */}
                <div
                  className="flex flex-wrap gap-2 pt-3 border-t border-[var(--border-subtle)]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={() => {
                      onSelectCourse(course.id);
                      setCurrentPage(1);
                      setReaderOpen(true);
                    }}
                    className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{t.library.openReader}</span>
                  </button>
                  <button
                    onClick={() => {
                      onSelectCourse(course.id);
                      onNavigate("professor");
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-secondary)] text-xs font-semibold transition-colors"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300" />
                    <span>{t.library.askProfessor}</span>
                  </button>
                  <button
                    onClick={() => {
                      onSelectCourse(course.id);
                      onNavigate("quizzes");
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-secondary)] text-xs font-semibold transition-colors"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>{t.library.startQuiz}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Interactive PDF Reader Modal / Panel */}
      {readerOpen && activeCourse && pageData && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] shadow-lg overflow-hidden">
          {/* Reader Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[var(--bg-secondary)] border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-teal-700 dark:text-teal-300" />
              <span className="font-bold text-sm">
                {lang === "ar" ? activeCourse.title : activeCourse.titleEn}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold px-2">
                {t.library.pageOf
                  .replace("{current}", String(currentPage))
                  .replace("{total}", String(activeCourse.totalPages))}
              </span>
              <button
                disabled={currentPage >= activeCourse.totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(activeCourse.totalPages, p + 1))
                }
                className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                onClick={() => setReaderOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--border-subtle)]/50 text-[var(--text-muted)]"
                aria-label="Close reader"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Table of Contents Sidebar */}
            <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-e border-[var(--border-subtle)] p-4 bg-[var(--bg-primary)]/50">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-3">
                {t.library.toc}
              </h4>
              <div className="space-y-1.5">
                {activeCourse.chapters.map((ch) => {
                  const isCurrent =
                    currentPage >= ch.startPage && currentPage <= ch.endPage;
                  return (
                    <button
                      key={ch.id}
                      onClick={() => setCurrentPage(ch.startPage)}
                      className={`w-full text-start px-3 py-2 rounded-xl text-xs transition-colors ${
                        isCurrent
                          ? "bg-teal-700/10 text-teal-800 dark:text-teal-300 font-bold"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
                      }`}
                    >
                      <div className="truncate">{ch.title}</div>
                      <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                        {lang === "ar" ? "ص" : "p."} {ch.startPage}–{ch.endPage}
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Reader Content & Floating Action Bar */}
            <div className="lg:col-span-9 p-5 sm:p-7 relative space-y-5">
              {/* Floating Quick-Action Bar on Selection */}
              {selectedText && (
                <div className="sticky top-2 z-20 flex flex-wrap items-center gap-1.5 p-2 rounded-xl bg-slate-900 text-white dark:bg-slate-800 shadow-xl border border-slate-700">
                  <span className="text-[11px] text-teal-300 px-2 font-semibold truncate max-w-[160px]">
                    &ldquo;{selectedText}&rdquo;
                  </span>
                  <button
                    onClick={() => {
                      onQuickActionProfessor(`اشرح ببساطة (ص ${currentPage}): ${selectedText}`);
                      setSelectedText("");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-xs font-medium"
                  >
                    <Sparkles className="w-3 h-3" />
                    {t.library.quickActions.explain}
                  </button>
                  <button
                    onClick={() => {
                      onQuickActionProfessor(`أعطِ مثالاً تطبيقياً على: ${selectedText}`);
                      setSelectedText("");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-medium"
                  >
                    <Lightbulb className="w-3 h-3" />
                    {t.library.quickActions.example}
                  </button>
                  <button
                    onClick={() => {
                      onQuickActionProfessor(`لخّص هذه الفقرة في نقاط: ${selectedText}`);
                      setSelectedText("");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-medium"
                  >
                    <Layers className="w-3 h-3" />
                    {t.library.quickActions.summarize}
                  </button>
                  <button
                    onClick={() => {
                      onQuickActionQuiz(selectedText);
                      setSelectedText("");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-medium"
                  >
                    <HelpCircle className="w-3 h-3" />
                    {t.library.quickActions.quiz}
                  </button>
                  <button
                    onClick={() => {
                      onQuickActionFlashcard(selectedText, currentPage);
                      setSelectedText("");
                      triggerToast(
                        lang === "ar"
                          ? "تمت إضافة النص إلى بطاقات الاستذكار (SM-2)"
                          : "Added to SM-2 Flashcards!"
                      );
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium"
                  >
                    + {t.library.quickActions.flashcard}
                  </button>
                  <button
                    onClick={() => setSelectedText("")}
                    className="p-1 text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {toastMsg && (
                <div className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">
                  {toastMsg}
                </div>
              )}

              {/* Optional Canvas view for real uploaded PDF */}
              {activeCourse.pdfDataUrl && (
                <div className="overflow-x-auto border border-[var(--border-subtle)] rounded-xl bg-white p-2 flex justify-center">
                  <canvas ref={pdfCanvasRef} className="max-w-full h-auto" />
                </div>
              )}

              {/* Selectable Structured Page Content */}
              <div
                onMouseUp={handleTextSelection}
                className="space-y-4 leading-relaxed text-[var(--text-primary)] select-text"
              >
                <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span>
                    {lang === "ar"
                      ? "ظلّل أي فقرة أو مصطلح بالماوس لإظهار شريط الأدوات الذكي"
                      : "Highlight any paragraph or term to open the quick-action bar"}
                  </span>
                  {pageData.ocrUsed && (
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
                      OCR
                    </span>
                  )}
                </div>

                <div className="whitespace-pre-line text-sm sm:text-base leading-8 bg-[var(--bg-primary)] p-5 rounded-xl border border-[var(--border-subtle)]">
                  {pageData.text}
                </div>

                {pageData.equations && pageData.equations.length > 0 && (
                  <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] space-y-2">
                    <div className="text-xs font-bold text-teal-700 dark:text-teal-300">
                      {lang === "ar" ? "المعادلات والعلاقات:" : "Key Equations:"}
                    </div>
                    <div className="flex flex-wrap gap-2" dir="ltr">
                      {pageData.equations.map((eq, idx) => (
                        <code
                          key={idx}
                          className="px-3 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] font-mono text-xs"
                        >
                          {eq}
                        </code>
                      ))}
                    </div>
                  </div>
                )}

                {pageData.tables && pageData.tables.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                    <table className="w-full text-xs sm:text-sm text-start">
                      <thead className="bg-[var(--bg-secondary)]">
                        <tr>
                          {pageData.tables[0].map((head, hIdx) => (
                            <th key={hIdx} className="p-3 font-bold text-start">
                              {head}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {pageData.tables.slice(1).map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className="border-t border-[var(--border-subtle)]"
                          >
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="p-3 text-[var(--text-secondary)]">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
