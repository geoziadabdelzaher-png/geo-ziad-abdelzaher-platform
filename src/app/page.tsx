"use client";

import React, { useEffect, useState } from "react";
import { BookOpen } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { LibraryModule } from "@/components/modules/LibraryModule";
import { ProfessorModule } from "@/components/modules/ProfessorModule";
import { QuizzesModule } from "@/components/modules/QuizzesModule";
import { StudyToolsModule } from "@/components/modules/StudyToolsModule";
import { PodcastModule } from "@/components/modules/PodcastModule";
import { WhiteboardModule } from "@/components/modules/WhiteboardModule";
import { PlannerModule } from "@/components/modules/PlannerModule";
import {
  AppLanguage,
  Course,
  Flashcard,
  NavSection,
  NoteItem,
  ThemeMode,
} from "@/types/academic";
import { INITIAL_FLASHCARDS, SAMPLE_COURSES } from "@/lib/sample-courses";
import { generateFlashcardsFromText } from "@/lib/ai-provider";

export default function HomePage() {
  const [lang, setLang] = useState<AppLanguage>("ar");
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [activeNav, setActiveNav] = useState<NavSection>("library");

  const [courses, setCourses] = useState<Course[]>(SAMPLE_COURSES);
  const [activeCourseId, setActiveCourseId] = useState<string>(
    SAMPLE_COURSES[0]?.id || ""
  );
  const [flashcards, setFlashcards] = useState<Flashcard[]>(INITIAL_FLASHCARDS);
  const [notes, setNotes] = useState<NoteItem[]>([]);

  const [professorPrompt, setProfessorPrompt] = useState<string | null>(null);
  const [quizTopicPrompt, setQuizTopicPrompt] = useState<string | null>(null);
  const [readerJumpPage, setReaderJumpPage] = useState<number | undefined>(
    undefined
  );

  // Sync HTML dir, lang, and dark class
  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => {
    const html = document.documentElement;
    if (theme === "dark") html.classList.add("dark");
    else html.classList.remove("dark");
  }, [theme]);

  // Persist courses, flashcards & notes in localStorage
  useEffect(() => {
    try {
      const savedCourses = localStorage.getItem("gz_courses");
      if (savedCourses) {
        const parsed: Course[] = JSON.parse(savedCourses);
        setCourses(parsed);
        if (parsed[0]) setActiveCourseId(parsed[0].id);
      }
      const savedCards = localStorage.getItem("gz_flashcards");
      if (savedCards) {
        const parsedCards: Flashcard[] = JSON.parse(savedCards);
        setFlashcards(
          parsedCards.filter(
            (c) =>
              c.courseId !== "course-structural-geo" &&
              c.courseId !== "course-mineralogy"
          )
        );
      }
      const savedNotes = localStorage.getItem("gz_notes");
      if (savedNotes) setNotes(JSON.parse(savedNotes));
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      const serializable = courses.map((c) => ({ ...c, pdfDataUrl: undefined }));
      localStorage.setItem("gz_courses", JSON.stringify(serializable));
    } catch {
      // Ignore
    }
  }, [courses]);

  useEffect(() => {
    try {
      localStorage.setItem("gz_flashcards", JSON.stringify(flashcards));
    } catch {
      // Ignore
    }
  }, [flashcards]);

  useEffect(() => {
    try {
      localStorage.setItem("gz_notes", JSON.stringify(notes));
    } catch {
      // Ignore
    }
  }, [notes]);

  const activeCourse: Course | null =
    courses.find((c) => c.id === activeCourseId) || courses[0] || null;

  const handleJumpToPdfPage = (pageNumber: number) => {
    setReaderJumpPage(pageNumber);
    setActiveNav("library");
  };

  const handleDeleteCourse = (courseId: string) => {
    setCourses((prev) => {
      const next = prev.filter((c) => c.id !== courseId);
      if (activeCourseId === courseId) {
        setActiveCourseId(next[0]?.id || "");
      }
      return next;
    });
    setFlashcards((prev) => prev.filter((f) => f.courseId !== courseId));
    setNotes((prev) => prev.filter((n) => n.courseId !== courseId));
  };

  const emptyCourseGuard = (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-10 text-center space-y-4 max-w-lg mx-auto mt-10">
      <div className="w-12 h-12 rounded-2xl bg-teal-700/10 text-teal-700 dark:text-teal-300 flex items-center justify-center mx-auto">
        <BookOpen className="w-6 h-6" />
      </div>
      <h3 className="font-bold text-lg text-[var(--text-primary)]">
        {lang === "ar" ? "لا توجد مادة دراسية محددة" : "No Course Selected"}
      </h3>
      <p className="text-sm text-[var(--text-muted)]">
        {lang === "ar"
          ? "يرجى رفع ملف PDF لمقررك الدراسي من مكتبة المواد أولاً لتفعيل هذه الأداة."
          : "Please upload a course PDF from the Library first to use this module."}
      </p>
      <button
        onClick={() => setActiveNav("library")}
        className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors"
      >
        {lang === "ar" ? "الذهاب إلى مكتبة المواد" : "Go to Course Library"}
      </button>
    </div>
  );

  return (
    <AppShell
      lang={lang}
      onToggleLang={() => setLang((l) => (l === "ar" ? "en" : "ar"))}
      theme={theme}
      onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
      activeNav={activeNav}
      onSelectNav={setActiveNav}
      courses={courses}
      activeCourse={activeCourse}
      onSelectCourse={setActiveCourseId}
    >
      {activeNav === "library" && (
        <LibraryModule
          lang={lang}
          courses={courses}
          activeCourse={activeCourse}
          initialReaderPage={readerJumpPage}
          onSelectCourse={setActiveCourseId}
          onAddCourse={(course) => setCourses((prev) => [course, ...prev])}
          onDeleteCourse={handleDeleteCourse}
          onNavigate={setActiveNav}
          onQuickActionProfessor={(prompt) => {
            setProfessorPrompt(prompt);
            setActiveNav("professor");
          }}
          onQuickActionQuiz={(topicText) => {
            setQuizTopicPrompt(topicText);
            setActiveNav("quizzes");
          }}
          onQuickActionFlashcard={(text, pageNumber) => {
            if (!activeCourse) return;
            const card = generateFlashcardsFromText(
              activeCourse.id,
              text,
              pageNumber,
              activeCourse.title
            );
            setFlashcards((prev) => [card, ...prev]);
          }}
        />
      )}

      {activeNav === "professor" &&
        (activeCourse ? (
          <ProfessorModule
            lang={lang}
            course={activeCourse}
            initialPrompt={professorPrompt}
            onConsumeInitialPrompt={() => setProfessorPrompt(null)}
            onJumpToPdfPage={handleJumpToPdfPage}
          />
        ) : (
          emptyCourseGuard
        ))}

      {activeNav === "quizzes" &&
        (activeCourse ? (
          <QuizzesModule
            lang={lang}
            course={activeCourse}
            initialTopicPrompt={quizTopicPrompt}
            onConsumeInitialTopic={() => setQuizTopicPrompt(null)}
            onJumpToPdfPage={handleJumpToPdfPage}
          />
        ) : (
          emptyCourseGuard
        ))}

      {activeNav === "study-tools" &&
        (activeCourse ? (
          <StudyToolsModule
            lang={lang}
            course={activeCourse}
            flashcards={flashcards}
            onUpdateFlashcard={(updated) =>
              setFlashcards((prev) =>
                prev.map((c) => (c.id === updated.id ? updated : c))
              )
            }
            onAddFlashcard={(card) => setFlashcards((prev) => [card, ...prev])}
            notes={notes}
            onAddNote={(note) => setNotes((prev) => [note, ...prev])}
            onDeleteNote={(id) =>
              setNotes((prev) => prev.filter((n) => n.id !== id))
            }
          />
        ) : (
          emptyCourseGuard
        ))}

      {activeNav === "podcast" &&
        (activeCourse ? (
          <PodcastModule
            lang={lang}
            course={activeCourse}
            onPauseAndAskProfessor={(question) => {
              setProfessorPrompt(question);
              setActiveNav("professor");
            }}
          />
        ) : (
          emptyCourseGuard
        ))}

      {activeNav === "whiteboard" &&
        (activeCourse ? (
          <WhiteboardModule lang={lang} course={activeCourse} />
        ) : (
          emptyCourseGuard
        ))}

      {activeNav === "planner" &&
        (activeCourse ? (
          <PlannerModule lang={lang} course={activeCourse} />
        ) : (
          emptyCourseGuard
        ))}
    </AppShell>
  );
}
