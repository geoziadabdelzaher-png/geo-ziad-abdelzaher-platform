"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  Loader2,
  RefreshCw,
  RotateCcw,
  Trophy,
  XCircle,
} from "lucide-react";
import {
  AppLanguage,
  Course,
  QuestionDifficulty,
  QuestionType,
  QuizAttempt,
  QuizQuestion,
} from "@/types/academic";
import { getDict } from "@/lib/i18n";

interface QuizzesModuleProps {
  lang: AppLanguage;
  course: Course;
  initialTopicPrompt?: string | null;
  onConsumeInitialTopic?: () => void;
  onJumpToPdfPage: (pageNumber: number) => void;
}

export function QuizzesModule({
  lang,
  course,
  initialTopicPrompt,
  onConsumeInitialTopic,
  onJumpToPdfPage,
}: QuizzesModuleProps) {
  const t = getDict(lang);
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>("medium");
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>([
    "mcq",
    "true_false",
    "fill_blank",
  ]);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [graded, setGraded] = useState<Record<string, boolean>>({});
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  // Timed Exam Simulator
  const [examMode, setExamMode] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [reviewMistakesOnly, setReviewMistakesOnly] = useState(false);

  const generateQuestions = async (isExam = false) => {
    setLoading(true);
    setReviewMistakesOnly(false);
    try {
      const res = await fetch("/api/ai/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chunks: course.chunks,
          chapters: course.chapters,
          difficulty,
          types: selectedTypes.length > 0 ? selectedTypes : ["mcq"],
          count: isExam ? 6 : 4,
          seenIds,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const newQs: QuizQuestion[] = data.questions || [];
      setQuestions(newQs);
      setSeenIds((prev) => [...prev, ...newQs.map((q) => q.id)]);
      setAnswers({});
      setGraded({});
      if (isExam) {
        setExamMode(true);
        setSecondsLeft(300);
      } else {
        setExamMode(false);
      }
    } catch {
      const { generateAdaptiveQuestions } = await import("@/lib/ai-provider");
      const newQs = await generateAdaptiveQuestions({
        chunks: course.chunks,
        chapters: course.chapters,
        difficulty,
        types: selectedTypes.length > 0 ? selectedTypes : ["mcq"],
        count: isExam ? 6 : 4,
        seenIds,
      });
      setQuestions(newQs);
      setSeenIds((prev) => [...prev, ...newQs.map((q) => q.id)]);
      setAnswers({});
      setGraded({});
      if (isExam) {
        setExamMode(true);
        setSecondsLeft(300);
      } else {
        setExamMode(false);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    generateQuestions(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id]);

  useEffect(() => {
    if (initialTopicPrompt) {
      generateQuestions(false);
      onConsumeInitialTopic?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTopicPrompt]);

  useEffect(() => {
    if (!examMode || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setExamMode(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [examMode, secondsLeft]);

  const toggleType = (qt: QuestionType) => {
    setSelectedTypes((prev) =>
      prev.includes(qt) ? prev.filter((x) => x !== qt) : [...prev, qt]
    );
  };

  const handleGrade = (q: QuizQuestion) => {
    const userAns = (answers[q.id] || "").trim();
    if (!userAns) return;
    const isCorrect =
      q.type === "essay" || q.type === "comparison"
        ? userAns.length > 15
        : userAns.toLowerCase() === q.correctAnswer.toLowerCase();

    setGraded((prev) => ({ ...prev, [q.id]: true }));
    setAttempts((prev) => [
      ...prev.filter((a) => a.questionId !== q.id),
      {
        questionId: q.id,
        userAnswer: userAns,
        isCorrect,
        topic: q.topic,
        timestamp: new Date().toISOString(),
      },
    ]);
  };

  const mistakeIds = new Set(
    attempts.filter((a) => !a.isCorrect).map((a) => a.questionId)
  );
  const displayedQuestions = reviewMistakesOnly
    ? questions.filter((q) => mistakeIds.has(q.id))
    : questions;

  // Topic Mastery Heatmap computation
  const topicStats = attempts.reduce<
    Record<string, { total: number; correct: number }>
  >((acc, att) => {
    if (!acc[att.topic]) acc[att.topic] = { total: 0, correct: 0 };
    acc[att.topic].total += 1;
    if (att.isCorrect) acc[att.topic].correct += 1;
    return acc;
  }, {});

  const totalScore = attempts.filter((a) => a.isCorrect).length;

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold">{t.quizzes.title}</h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {t.quizzes.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {examMode && (
              <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold">
                <Clock className="w-4 h-4" />
                <span>
                  {Math.floor(secondsLeft / 60)}:
                  {String(secondsLeft % 60).padStart(2, "0")}
                </span>
              </div>
            )}

            <button
              onClick={() => generateQuestions(false)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>{t.quizzes.generateNew}</span>
            </button>

            <button
              onClick={() => generateQuestions(true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-600/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs font-bold hover:bg-amber-500/20 transition-colors"
            >
              <Clock className="w-4 h-4" />
              <span>{t.quizzes.examSimulator}</span>
            </button>

            {mistakeIds.size > 0 && (
              <button
                onClick={() => setReviewMistakesOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                  reviewMistakesOnly
                    ? "bg-red-600 text-white border-red-600"
                    : "border-red-500/40 text-red-600 dark:text-red-400"
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {t.quizzes.reviewMistakes} ({mistakeIds.size})
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Difficulty & Question Types */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[var(--text-muted)] me-1">
              {t.quizzes.difficulty}:
            </span>
            {(["easy", "medium", "hard", "trick"] as QuestionDifficulty[]).map(
              (d) => (
                <button
                  key={d}
                  onClick={() => setDifficulty(d)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    difficulty === d
                      ? d === "trick"
                        ? "bg-amber-600 text-white"
                        : "bg-teal-700 text-white"
                      : "bg-[var(--bg-secondary)] text-[var(--text-secondary)]"
                  }`}
                >
                  {d === "trick" && <Flame className="w-3 h-3 inline me-1" />}
                  {t.quizzes.difficulties[d]}
                </button>
              )
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                "mcq",
                "true_false",
                "fill_blank",
                "essay",
                "comparison",
              ] as QuestionType[]
            ).map((qt) => (
              <button
                key={qt}
                onClick={() => toggleType(qt)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  selectedTypes.includes(qt)
                    ? "border-teal-600 bg-teal-600/10 text-teal-800 dark:text-teal-300 font-semibold"
                    : "border-[var(--border-subtle)] text-[var(--text-muted)]"
                }`}
              >
                {t.quizzes.types[qt]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mastery Heatmap & Score Summary */}
      {attempts.length > 0 && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-amber-500 shrink-0" />
            <div>
              <div className="text-sm font-bold">
                {lang === "ar"
                  ? `النتيجة الحالية: ${totalScore} من ${attempts.length}`
                  : `Current Score: ${totalScore} / ${attempts.length}`}
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                {t.quizzes.masteryHeatmap}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {Object.entries(topicStats).map(([topic, stat]) => {
              const pct = Math.round((stat.correct / stat.total) * 100);
              const color =
                pct >= 75
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                  : pct >= 40
                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                  : "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30";
              return (
                <div
                  key={topic}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold ${color}`}
                >
                  {topic}: {pct}%
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Questions List */}
      <div className="space-y-4">
        {displayedQuestions.map((q, index) => {
          const isGraded = graded[q.id];
          const userAns = answers[q.id] || "";
          const attempt = attempts.find((a) => a.questionId === q.id);

          return (
            <div
              key={q.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-teal-700/10 text-teal-700 dark:text-teal-300 font-bold text-xs flex items-center justify-center">
                    {index + 1}
                  </span>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[var(--bg-secondary)]">
                    {t.quizzes.types[q.type]}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">{q.topic}</span>
                </div>

                <button
                  onClick={() => onJumpToPdfPage(q.pageNumber)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:underline"
                >
                  <span>
                    {lang === "ar" ? `المرجع: ص ${q.pageNumber}` : `Source: p.${q.pageNumber}`}
                  </span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>

              <p className="font-bold text-sm sm:text-base leading-relaxed">
                {q.question}
              </p>

              {/* Options or Text Input */}
              {q.options ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, oIdx) => {
                    const selected = userAns === opt;
                    const isCorrectOpt = opt === q.correctAnswer;
                    let cls =
                      "border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-teal-600/50";
                    if (isGraded) {
                      if (isCorrectOpt)
                        cls =
                          "border-emerald-600 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-semibold";
                      else if (selected && !isCorrectOpt)
                        cls =
                          "border-red-500 bg-red-500/10 text-red-700 dark:text-red-300";
                    } else if (selected) {
                      cls =
                        "border-teal-600 bg-teal-600/10 text-teal-800 dark:text-teal-300 font-semibold";
                    }

                    return (
                      <button
                        key={oIdx}
                        disabled={isGraded}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: opt }))
                        }
                        className={`text-start p-3 rounded-xl border text-xs sm:text-sm transition-all ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <textarea
                  rows={q.type === "fill_blank" ? 1 : 3}
                  disabled={isGraded}
                  value={userAns}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder={
                    lang === "ar" ? "اكتب إجابتك هنا..." : "Write your answer here..."
                  }
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              )}

              {!isGraded ? (
                <button
                  disabled={!userAns.trim()}
                  onClick={() => handleGrade(q)}
                  className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white text-xs font-bold transition-colors"
                >
                  {t.quizzes.checkAnswer}
                </button>
              ) : (
                <div className="rounded-xl bg-[var(--bg-secondary)] p-4 space-y-2 border border-[var(--border-subtle)]">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    {attempt?.isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span className="text-emerald-700 dark:text-emerald-400">
                          {lang === "ar" ? "إجابة صحيحة!" : "Correct Answer!"}
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-red-600" />
                        <span className="text-red-700 dark:text-red-400">
                          {lang === "ar"
                            ? `إجابة غير دقيقة — الصحيح: ${q.correctAnswer}`
                            : `Incorrect — Correct: ${q.correctAnswer}`}
                        </span>
                      </>
                    )}
                  </div>

                  <p className="text-xs text-[var(--text-secondary)]">
                    <strong className="text-[var(--text-primary)]">
                      {t.quizzes.whyCorrect}{" "}
                    </strong>
                    {q.explanation}
                  </p>

                  {q.distractorReasons && Object.keys(q.distractorReasons).length > 0 && (
                    <div className="pt-2 space-y-1">
                      <div className="text-xs font-semibold flex items-center gap-1 text-amber-700 dark:text-amber-400">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>{t.quizzes.whyWrong}</span>
                      </div>
                      {Object.entries(q.distractorReasons).map(([opt, reason], idx) => (
                        <div key={idx} className="text-[11px] text-[var(--text-muted)]">
                          • <span className="font-semibold">{opt.slice(0, 45)}:</span>{" "}
                          {reason}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
