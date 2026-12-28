"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  BookMarked,
  ExternalLink,
  GitBranch,
  GraduationCap,
  HelpCircle,
  Loader2,
  Send,
  Sparkles,
} from "lucide-react";
import {
  AppLanguage,
  ChatMessage,
  Course,
  ProfessorStyle,
  ProfessorTone,
} from "@/types/academic";
import { getDict } from "@/lib/i18n";

interface ProfessorModuleProps {
  lang: AppLanguage;
  course: Course;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  onJumpToPdfPage: (pageNumber: number) => void;
}

export function ProfessorModule({
  lang,
  course,
  initialPrompt,
  onConsumeInitialPrompt,
  onJumpToPdfPage,
}: ProfessorModuleProps) {
  const t = getDict(lang);
  const [style, setStyle] = useState<ProfessorStyle>("academic");
  const [tone, setTone] = useState<ProfessorTone>("msa");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      timestamp: new Date().toLocaleTimeString(),
      content:
        lang === "ar"
          ? `مرحباً بك في محاضرة الأستاذ الدكتور لمقرر "${course.title}". اسألني عن أي مفهوم، وسأجيبك بدقة موثقة برقم الصفحة والاقتباس المباشر من الكتاب.`
          : `Welcome to your AI Professor session for "${course.titleEn}". Ask any question and I will answer strictly grounded in your course PDF with page citations.`,
      socraticFollowUps: course.chapters
        .slice(0, 2)
        .map((c) => `اشرح لي أهم ما ورد في ${c.title}`),
    },
  ]);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendQuestion = async (textToSend: string) => {
    const q = textToSend.trim();
    if (!q || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: q,
      timestamp: new Date().toLocaleTimeString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          style,
          tone,
          chunks: course.chunks,
          chapters: course.chapters,
          courseTitle: lang === "ar" ? course.title : course.titleEn,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: data.answer || "تعذر توليد الإجابة.",
        timestamp: new Date().toLocaleTimeString(),
        style,
        tone,
        citations: data.citations || [],
        socraticFollowUps: data.socraticFollowUps || [],
        conceptualLinks: data.conceptualLinks || [],
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      const { generateProfessorResponse } = await import("@/lib/ai-provider");
      const fallback = await generateProfessorResponse({
        question: q,
        style,
        tone,
        chunks: course.chunks,
        chapters: course.chapters,
        courseTitle: lang === "ar" ? course.title : course.titleEn,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: fallback.answer,
          timestamp: new Date().toLocaleTimeString(),
          style,
          tone,
          citations: fallback.citations,
          socraticFollowUps: fallback.socraticFollowUps,
          conceptualLinks: fallback.conceptualLinks,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialPrompt) {
      sendQuestion(initialPrompt);
      onConsumeInitialPrompt?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] min-h-[540px] gap-4">
      {/* Top Controls Bar */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-700/10 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-base sm:text-lg">{t.professor.title}</h2>
            <p className="text-xs text-[var(--text-muted)]">{t.professor.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Style Switcher */}
          <div className="flex items-center gap-1.5 bg-[var(--bg-secondary)] p-1 rounded-xl">
            {(["beginner", "academic", "exam"] as ProfessorStyle[]).map((st) => (
              <button
                key={st}
                onClick={() => setStyle(st)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  style === st
                    ? "bg-teal-700 text-white shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {t.professor.styles[st]}
              </button>
            ))}
          </div>

          {/* Tone Toggle */}
          <div className="flex items-center gap-1.5 bg-[var(--bg-secondary)] p-1 rounded-xl">
            {(["msa", "egyptian"] as ProfessorTone[]).map((tn) => (
              <button
                key={tn}
                onClick={() => setTone(tn)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  tone === tn
                    ? "bg-amber-600 text-white shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {t.professor.tones[tn]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Chat Messages Area */}
      <div className="flex-1 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-6 space-y-5">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === "user" ? "items-end" : "items-start"
            }`}
          >
            <div
              className={`max-w-[90%] lg:max-w-[80%] rounded-2xl p-4 text-sm leading-relaxed ${
                msg.role === "user"
                  ? "bg-teal-700 text-white"
                  : "bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
              }`}
            >
              <div className="whitespace-pre-line">{msg.content}</div>

              {/* Citations */}
              {msg.citations && msg.citations.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-teal-700 dark:text-teal-300">
                    <BookMarked className="w-3.5 h-3.5" />
                    <span>{t.professor.citations}:</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {msg.citations.map((cit, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-2.5 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-teal-700 dark:text-teal-300">
                            {lang === "ar" ? `صفحة ${cit.pageNumber}` : `Page ${cit.pageNumber}`}
                          </span>
                          <button
                            onClick={() => onJumpToPdfPage(cit.pageNumber)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:underline"
                          >
                            <span>{t.professor.jumpToPage}</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </div>
                        <p className="text-[var(--text-muted)] line-clamp-2">
                          &ldquo;{cit.excerpt}&rdquo;
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Conceptual Links */}
              {msg.conceptualLinks && msg.conceptualLinks.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    <GitBranch className="w-3 h-3" />
                    {t.professor.linksTitle}:
                  </span>
                  {msg.conceptualLinks.map((link, idx) => (
                    <span
                      key={idx}
                      className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                    >
                      {link}
                    </span>
                  ))}
                </div>
              )}

              {/* Socratic Follow-up Prompts */}
              {msg.socraticFollowUps && msg.socraticFollowUps.length > 0 && (
                <div className="mt-3 pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    <HelpCircle className="w-3 h-3" />
                    <span>{t.professor.socraticTitle}:</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {msg.socraticFollowUps.map((q, idx) => (
                      <button
                        key={idx}
                        onClick={() => sendQuestion(q)}
                        className="text-start text-xs px-3 py-1.5 rounded-xl bg-[var(--bg-card)] hover:bg-teal-700/10 border border-[var(--border-subtle)] text-teal-800 dark:text-teal-300 transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <span className="text-[10px] text-[var(--text-muted)] mt-1 px-1">
              {msg.timestamp}
            </span>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
            <span>
              {lang === "ar"
                ? "الأستاذ يبحث في صفحات المقرر ويصيغ الإجابة الموثقة..."
                : "Professor is retrieving citations from your PDF..."}
            </span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2"
      >
        <Sparkles className="w-5 h-5 text-teal-600 ms-2 shrink-0" />
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t.professor.placeholder}
          className="flex-1 bg-transparent px-2 py-2 text-sm focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-bold transition-colors"
        >
          <Send className="w-4 h-4" />
          <span>{t.professor.send}</span>
        </button>
      </form>
    </div>
  );
}
