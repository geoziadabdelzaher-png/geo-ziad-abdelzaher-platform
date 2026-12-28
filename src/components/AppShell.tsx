"use client";

import React, { useState } from "react";
import {
  BookOpen,
  BrainCircuit,
  CalendarClock,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Headphones,
  Languages,
  Menu,
  Moon,
  PenTool,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { AppLanguage, Course, NavSection, ThemeMode } from "@/types/academic";
import { getDict } from "@/lib/i18n";

interface AppShellProps {
  lang: AppLanguage;
  onToggleLang: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  courses: Course[];
  activeCourse: Course | null;
  onSelectCourse: (courseId: string) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavSection; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "library", icon: BookOpen },
  { id: "professor", icon: GraduationCap },
  { id: "quizzes", icon: CheckSquare },
  { id: "study-tools", icon: BrainCircuit },
  { id: "podcast", icon: Headphones },
  { id: "whiteboard", icon: PenTool },
  { id: "planner", icon: CalendarClock },
];

export function AppShell({
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  activeNav,
  onSelectNav,
  courses,
  activeCourse,
  onSelectCourse,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = getDict(lang);

  const CollapseIcon =
    lang === "ar"
      ? collapsed
        ? ChevronLeft
        : ChevronRight
      : collapsed
      ? ChevronRight
      : ChevronLeft;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[var(--bg-card)] border-e border-[var(--border-subtle)] select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-teal-700 dark:bg-teal-500/20 text-white dark:text-teal-300 flex items-center justify-center shrink-0 font-bold text-lg shadow-sm">
            GZ
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <h1 className="font-bold text-sm tracking-tight truncate text-[var(--text-primary)]">
                {t.brandName}
              </h1>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                {t.brandTagline}
              </p>
            </div>
          )}
        </div>
        <button
          onClick={() => setCollapsed((v) => !v)}
          className="hidden lg:flex p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] transition-colors"
          aria-label="Toggle sidebar"
        >
          <CollapseIcon className="w-4 h-4" />
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-secondary)]"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
        {NAV_ITEMS.map(({ id, icon: Icon }) => {
          const isActive = activeNav === id;
          return (
            <button
              key={id}
              onClick={() => {
                onSelectNav(id);
                setMobileOpen(false);
              }}
              title={collapsed ? t.nav[id] : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? "bg-teal-700 text-white dark:bg-teal-500/20 dark:text-teal-300 shadow-sm"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]"
              } ${collapsed ? "justify-center" : ""}`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              {!collapsed && <span className="truncate">{t.nav[id]}</span>}
            </button>
          );
        })}
      </nav>

      {/* Footer Status */}
      {!collapsed && (
        <div className="p-3 border-t border-[var(--border-subtle)]">
          <div className="rounded-xl bg-[var(--bg-secondary)] p-3 text-xs space-y-1.5">
            <div className="flex items-center gap-1.5 font-semibold text-teal-700 dark:text-teal-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.demoMode}</span>
            </div>
            <p className="text-[var(--text-muted)] leading-relaxed">
              {lang === "ar"
                ? "يعمل بكامل الميزات محلياً مع استرجاع RAG موثق من ملفاتك."
                : "Fully interactive locally with grounded RAG citations from your PDFs."}
            </p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? "w-[74px]" : "w-64"
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-[var(--bg-card)]/90 backdrop-blur-md border-b border-[var(--border-subtle)] px-4 lg:px-6 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Active Course Selector */}
              <div className="flex items-center gap-2 min-w-0">
                <span className="hidden sm:inline text-xs font-medium text-[var(--text-muted)]">
                  {t.activeCourse}:
                </span>
                <select
                  value={activeCourse?.id || ""}
                  onChange={(e) => onSelectCourse(e.target.value)}
                  disabled={courses.length === 0}
                  className="max-w-[200px] sm:max-w-xs truncate rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5 text-sm font-semibold text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-teal-600 disabled:opacity-60"
                >
                  {courses.length === 0 ? (
                    <option value="">
                      {lang === "ar" ? "لا توجد مواد مرفوعة" : "No courses uploaded"}
                    </option>
                  ) : (
                    courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === "ar" ? c.title : c.titleEn} ({c.totalPages} {t.pages})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* Theme & Language Toggles */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={onToggleLang}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:bg-[var(--border-subtle)]/50 text-xs font-semibold transition-colors"
                title="Switch Language (AR / EN)"
              >
                <Languages className="w-4 h-4 text-teal-700 dark:text-teal-300" />
                <span>{lang === "ar" ? "EN" : "عربي"}</span>
              </button>

              <button
                onClick={onToggleTheme}
                className="p-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] hover:bg-[var(--border-subtle)]/50 transition-colors"
                aria-label="Toggle theme"
              >
                {theme === "dark" ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-700" />
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Active Module View */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
