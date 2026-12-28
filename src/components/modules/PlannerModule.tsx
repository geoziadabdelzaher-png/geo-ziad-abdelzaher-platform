"use client";

import React, { useEffect, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from "lucide-react";
import { AppLanguage, Course, StudyPlanDay } from "@/types/academic";
import { getDict } from "@/lib/i18n";

interface PlannerModuleProps {
  lang: AppLanguage;
  course: Course;
}

export function PlannerModule({ lang, course }: PlannerModuleProps) {
  const t = getDict(lang);

  // Study Planner state
  const defaultExam = new Date(Date.now() + 7 * 86400_000)
    .toISOString()
    .split("T")[0];
  const [examDate, setExamDate] = useState(defaultExam);
  const [planDays, setPlanDays] = useState<StudyPlanDay[]>([]);
  const [streak, setStreak] = useState(5);

  // Pomodoro state
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [mode, setMode] = useState<"focus" | "break">("focus");

  const buildPlan = () => {
    const diffMs = new Date(examDate).getTime() - Date.now();
    const totalDays = Math.min(14, Math.max(2, Math.ceil(diffMs / 86400_000)));
    const pagesPerDay = Math.max(1, Math.ceil(course.totalPages / totalDays));

    const days: StudyPlanDay[] = [];
    for (let i = 0; i < totalDays; i++) {
      const startPage = Math.min(course.totalPages, i * pagesPerDay + 1);
      const endPage = Math.min(course.totalPages, (i + 1) * pagesPerDay);
      const ch =
        course.chapters.find(
          (c) => startPage >= c.startPage && startPage <= c.endPage
        ) || course.chapters[i % Math.max(1, course.chapters.length)];

      const d = new Date(Date.now() + i * 86400_000).toISOString().split("T")[0];
      days.push({
        dayIndex: i + 1,
        date: d,
        chapterTitle: ch?.title || course.title,
        startPage,
        endPage,
        tasks: [
          lang === "ar"
            ? `قراءة الصفحات ${startPage}–${endPage} مع الأستاذ الذكي`
            : `Read pages ${startPage}–${endPage} with AI Professor`,
          lang === "ar"
            ? `حل 5 أسئلة تكيفية ومراجعة بطاقات SM-2`
            : `Solve 5 adaptive questions & review SM-2 flashcards`,
        ],
        completed: false,
      });
    }
    setPlanDays(days);
  };

  useEffect(() => {
    buildPlan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (mode === "focus") {
            setStreak((s) => s + 1);
            setMode("break");
            return 5 * 60;
          } else {
            setMode("focus");
            return focusMinutes * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [running, mode, focusMinutes]);

  const toggleDayComplete = (idx: number) => {
    setPlanDays((prev) =>
      prev.map((d) =>
        d.dayIndex === idx ? { ...d, completed: !d.completed } : d
      )
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Study Planner */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-700/10 text-teal-700 dark:text-teal-300 flex items-center justify-center">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold">{t.planner.title}</h2>
              <p className="text-xs text-[var(--text-muted)]">
                {t.planner.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              {t.planner.examDate}:
            </label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-semibold"
            />
            <button
              onClick={buildPlan}
              className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold"
            >
              {t.planner.generatePlan}
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {planDays.map((day) => (
            <div
              key={day.dayIndex}
              onClick={() => toggleDayComplete(day.dayIndex)}
              className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                day.completed
                  ? "border-emerald-600/40 bg-emerald-500/5 opacity-80"
                  : "border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-teal-600/50"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  {day.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <Circle className="w-5 h-5 text-[var(--text-muted)]" />
                  )}
                  <div>
                    <div className="font-bold text-sm">
                      {lang === "ar" ? `اليوم ${day.dayIndex}` : `Day ${day.dayIndex}`} —{" "}
                      {day.chapterTitle}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {day.date} • ص {day.startPage}–{day.endPage}
                    </div>
                  </div>
                </div>
              </div>
              <ul className="mt-2.5 ps-7 space-y-1 text-xs text-[var(--text-secondary)] list-disc">
                {day.tasks.map((task, idx) => (
                  <li key={idx}>{task}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Pomodoro & Streak */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 text-center space-y-5">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-1.5 text-sm font-bold">
              <Timer className="w-4 h-4 text-teal-700 dark:text-teal-300" />
              <span>
                {mode === "focus"
                  ? lang === "ar"
                    ? "جلسة تركيز (Pomodoro)"
                    : "Focus Session"
                  : lang === "ar"
                  ? "استراحة قصيرة"
                  : "Short Break"}
              </span>
            </div>

            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold">
              <Flame className="w-3.5 h-3.5" />
              <span>
                {streak} {t.planner.days}
              </span>
            </div>
          </div>

          <div className="text-5xl font-extrabold font-mono tracking-tight text-teal-700 dark:text-teal-300 py-4">
            {String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:
            {String(secondsLeft % 60).padStart(2, "0")}
          </div>

          <div className="flex justify-center gap-2">
            {[25, 50].map((m) => (
              <button
                key={m}
                onClick={() => {
                  setRunning(false);
                  setMode("focus");
                  setFocusMinutes(m);
                  setSecondsLeft(m * 60);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  focusMinutes === m
                    ? "bg-teal-700 text-white"
                    : "bg-[var(--bg-secondary)]"
                }`}
              >
                {m}m
              </button>
            ))}
          </div>

          <div className="flex justify-center gap-3 pt-2">
            <button
              onClick={() => setRunning((r) => !r)}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold"
            >
              {running ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>{lang === "ar" ? "إيقاف" : "Pause"}</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>{lang === "ar" ? "ابدأ التركيز" : "Start Focus"}</span>
                </>
              )}
            </button>

            <button
              onClick={() => {
                setRunning(false);
                setSecondsLeft(focusMinutes * 60);
              }}
              className="p-2.5 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-secondary)]"
              aria-label="Reset timer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
