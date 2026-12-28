"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  Controls,
  Edge,
  MiniMap,
  Node,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  BookOpen,
  Download,
  FileDown,
  Layers,
  Network,
  Plus,
  Printer,
  RotateCw,
  StickyNote,
  Trash2,
} from "lucide-react";
import {
  AppLanguage,
  Course,
  Flashcard,
  MindMapNodeData,
  NoteItem,
  SummaryData,
} from "@/types/academic";
import { getDict } from "@/lib/i18n";
import { scheduleSM2, SM2Rating } from "@/lib/sm2";

interface StudyToolsModuleProps {
  lang: AppLanguage;
  course: Course;
  flashcards: Flashcard[];
  onUpdateFlashcard: (updated: Flashcard) => void;
  onAddFlashcard: (card: Flashcard) => void;
  notes: NoteItem[];
  onAddNote: (note: NoteItem) => void;
  onDeleteNote: (id: string) => void;
}

type ToolTab = "summaries" | "flashcards" | "mindmap" | "notes";

export function StudyToolsModule({
  lang,
  course,
  flashcards,
  onUpdateFlashcard,
  onAddFlashcard,
  notes,
  onAddNote,
  onDeleteNote,
}: StudyToolsModuleProps) {
  const t = getDict(lang);
  const [activeTab, setActiveTab] = useState<ToolTab>("summaries");

  // Summaries state
  const [selectedChapterId, setSelectedChapterId] = useState(
    course.chapters[0]?.id || ""
  );
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  // Flashcards state
  const courseCards = useMemo(
    () => flashcards.filter((c) => c.courseId === course.id),
    [flashcards, course.id]
  );
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [newFront, setNewFront] = useState("");
  const [newBack, setNewBack] = useState("");

  // Mind map state
  const [rawMapNodes, setRawMapNodes] = useState<MindMapNodeData[]>([]);
  const [collapsedChapters, setCollapsedChapters] = useState<Set<string>>(
    new Set()
  );
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const mindMapWrapperRef = useRef<HTMLDivElement>(null);

  // Notes state
  const [noteTitle, setNoteTitle] = useState("");
  const [notePage, setNotePage] = useState(1);
  const [noteContent, setNoteContent] = useState("");

  // Fetch summary when chapter changes
  useEffect(() => {
    const ch =
      course.chapters.find((c) => c.id === selectedChapterId) ||
      course.chapters[0];
    if (!ch) return;
    setSelectedChapterId(ch.id);
    setLoadingSummary(true);
    fetch("/api/ai/study-tools", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "summary",
        chapter: ch,
        chunks: course.chunks,
      }),
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => setSummary(d.summary || null))
      .catch(async () => {
        const { generateSummaryFromChunks } = await import("@/lib/ai-provider");
        setSummary(generateSummaryFromChunks(ch, course.chunks));
      })
      .finally(() => setLoadingSummary(false));
  }, [course.id, course.chapters, course.chunks, selectedChapterId]);

  // Fetch mind map data
  useEffect(() => {
    fetch("/api/ai/study-tools", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "mindmap",
        courseTitle: lang === "ar" ? course.title : course.titleEn,
        chapters: course.chapters,
        chunks: course.chunks,
      }),
    })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => setRawMapNodes(d.nodes || []))
      .catch(async () => {
        const { generateMindMapFromCourse } = await import("@/lib/ai-provider");
        setRawMapNodes(
          generateMindMapFromCourse(
            lang === "ar" ? course.title : course.titleEn,
            course.chapters,
            course.chunks
          )
        );
      });
  }, [course.id, course.title, course.titleEn, course.chapters, course.chunks, lang]);

  // Convert rawMapNodes -> React Flow nodes & edges with collapse support
  useEffect(() => {
    if (rawMapNodes.length === 0) return;
    const rfNodes: Node[] = [];
    const rfEdges: Edge[] = [];

    const root = rawMapNodes.find((n) => n.category === "root");
    const chapters = rawMapNodes.filter((n) => n.category === "chapter");

    if (root) {
      rfNodes.push({
        id: root.id,
        position: { x: 320, y: 20 },
        data: { label: root.label },
        style: {
          background: "#0f766e",
          color: "#ffffff",
          fontWeight: 700,
          borderRadius: 14,
          padding: "10px 18px",
          border: "none",
          width: 240,
          textAlign: "center",
        },
      });
    }

    chapters.forEach((ch, cIdx) => {
      const chX = cIdx * 280 + 40;
      const isCollapsed = collapsedChapters.has(ch.id);
      rfNodes.push({
        id: ch.id,
        position: { x: chX, y: 150 },
        data: {
          label: `${isCollapsed ? "▸ " : "▾ "}${ch.label} (${ch.sublabel || ""})`,
        },
        style: {
          background: "#f0fdfa",
          color: "#0f766e",
          fontWeight: 700,
          borderRadius: 12,
          border: "1.5px solid #0f766e",
          padding: "8px 12px",
          width: 220,
          cursor: "pointer",
        },
      });
      if (root) {
        rfEdges.push({
          id: `e-${root.id}-${ch.id}`,
          source: root.id,
          target: ch.id,
          animated: true,
          style: { stroke: "#0f766e" },
        });
      }

      if (!isCollapsed) {
        const children = rawMapNodes.filter((n) => n.parentId === ch.id);
        children.forEach((child, kIdx) => {
          rfNodes.push({
            id: child.id,
            position: { x: chX + 10, y: 270 + kIdx * 90 },
            data: { label: `${child.label} (${child.sublabel || ""})` },
            style: {
              background: "#ffffff",
              color: "#1e293b",
              fontSize: 12,
              borderRadius: 10,
              border: "1px solid #cbd5e1",
              padding: "8px 10px",
              width: 200,
            },
          });
          rfEdges.push({
            id: `e-${ch.id}-${child.id}`,
            source: ch.id,
            target: child.id,
            style: { stroke: "#64748b" },
          });
        });
      }
    });

    setNodes(rfNodes);
    setEdges(rfEdges);
  }, [rawMapNodes, collapsedChapters, setNodes, setEdges]);

  const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
    if (node.id.startsWith("ch-node-")) {
      setCollapsedChapters((prev) => {
        const next = new Set(prev);
        if (next.has(node.id)) next.delete(node.id);
        else next.add(node.id);
        return next;
      });
    }
  }, []);

  const exportSummaryMarkdown = () => {
    if (!summary) return;
    const md = [
      `# ${summary.chapterTitle}`,
      "",
      `## ${lang === "ar" ? "الملخص التنفيذي" : "Executive Summary"}`,
      summary.executiveSummary,
      "",
      `## ${lang === "ar" ? "المفاهيم الأساسية" : "Key Concepts"}`,
      ...summary.keyConcepts.map((k) => `- ${k}`),
      "",
      `## ${lang === "ar" ? "التعريفات والقوانين" : "Definitions & Laws"}`,
      ...summary.definitions.map(
        (d) => `- **${d.term}** (ص ${d.pageNumber}): ${d.definition}`
      ),
    ].join("\n");

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${summary.chapterTitle.slice(0, 30)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportMindMapSvg = () => {
    const svgEl = mindMapWrapperRef.current?.querySelector("svg");
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgEl);
    const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${course.fileName.replace(/\.pdf$/i, "")}-mindmap.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeCard = courseCards[cardIndex % Math.max(1, courseCards.length)];

  const handleRateCard = (rating: SM2Rating) => {
    if (!activeCard) return;
    const updated = scheduleSM2(activeCard, rating);
    onUpdateFlashcard(updated);
    setFlipped(false);
    setCardIndex((i) => (i + 1) % Math.max(1, courseCards.length));
  };

  const courseNotes = notes.filter((n) => n.courseId === course.id);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{t.studyTools.title}</h2>

        {/* Sub-tabs */}
        <div className="flex flex-wrap gap-1.5 bg-[var(--bg-card)] p-1.5 rounded-2xl border border-[var(--border-subtle)]">
          {(
            [
              { id: "summaries", icon: BookOpen },
              { id: "flashcards", icon: Layers },
              { id: "mindmap", icon: Network },
              { id: "notes", icon: StickyNote },
            ] as const
          ).map(({ id, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                activeTab === id
                  ? "bg-teal-700 text-white"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.studyTools.tabs[id]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 1. SMART SUMMARIES */}
      {activeTab === "summaries" && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={selectedChapterId}
              onChange={(e) => setSelectedChapterId(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-sm font-semibold"
            >
              {course.chapters.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.title} (ص {ch.startPage}–{ch.endPage})
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <button
                onClick={exportSummaryMarkdown}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--bg-secondary)] text-xs font-semibold"
              >
                <FileDown className="w-4 h-4 text-teal-700 dark:text-teal-300" />
                <span>Markdown</span>
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold"
              >
                <Printer className="w-4 h-4" />
                <span>PDF</span>
              </button>
            </div>
          </div>

          {loadingSummary || !summary ? (
            <p className="text-sm text-[var(--text-muted)]">
              {lang === "ar" ? "جاري إعداد الملخص الأكاديمي..." : "Generating summary..."}
            </p>
          ) : (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-[var(--bg-secondary)] space-y-2">
                <h3 className="font-bold text-sm text-teal-700 dark:text-teal-300">
                  {lang === "ar" ? "الملخص التنفيذي" : "Executive Summary"}
                </h3>
                <p className="text-sm leading-relaxed">{summary.executiveSummary}</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-[var(--border-subtle)] space-y-2">
                  <h4 className="font-bold text-sm">
                    {lang === "ar" ? "أهم المفاهيم والنقاط" : "Key Concepts"}
                  </h4>
                  <ul className="space-y-2 text-xs sm:text-sm list-disc list-inside text-[var(--text-secondary)]">
                    {summary.keyConcepts.map((kc, i) => (
                      <li key={i}>{kc}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl border border-[var(--border-subtle)] space-y-2">
                  <h4 className="font-bold text-sm">
                    {lang === "ar" ? "ورقة التعريفات والقوانين" : "Definitions & Laws Cheat Sheet"}
                  </h4>
                  <div className="space-y-2">
                    {summary.definitions.map((d, i) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-lg bg-[var(--bg-secondary)] text-xs space-y-1"
                      >
                        <div className="flex justify-between font-bold">
                          <span>{d.term}</span>
                          <span className="text-teal-700 dark:text-teal-300">
                            ص {d.pageNumber}
                          </span>
                        </div>
                        <p className="text-[var(--text-secondary)]">{d.definition}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {summary.comparisons.map((comp, idx) => (
                <div key={idx} className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                  <table className="w-full text-xs sm:text-sm text-start">
                    <thead className="bg-[var(--bg-secondary)]">
                      <tr>
                        {comp.headers.map((h, hIdx) => (
                          <th key={hIdx} className="p-3 text-start font-bold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {comp.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="border-t border-[var(--border-subtle)]">
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="p-3">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. FLASHCARDS (SM-2) */}
      {activeTab === "flashcards" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 flex flex-col items-center justify-center space-y-5 min-h-[340px]">
            {activeCard ? (
              <>
                <div className="w-full flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span>
                    {activeCard.topic} • ص {activeCard.pageNumber}
                  </span>
                  <span>
                    {cardIndex + 1} / {courseCards.length} • Interval: {activeCard.interval}d
                  </span>
                </div>

                <div
                  onClick={() => setFlipped((f) => !f)}
                  className="w-full cursor-pointer rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-8 text-center min-h-[190px] flex flex-col items-center justify-center gap-3 hover:border-teal-600/50 transition-all"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                    {flipped
                      ? lang === "ar"
                        ? "الإجابة"
                        : "Answer"
                      : lang === "ar"
                      ? "السؤال (اضغط للقلب)"
                      : "Question (Click to flip)"}
                  </span>
                  <p className="text-base sm:text-lg font-bold leading-relaxed">
                    {flipped ? activeCard.back : activeCard.front}
                  </p>
                  <RotateCw className="w-4 h-4 text-[var(--text-muted)] mt-2" />
                </div>

                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    onClick={() => handleRateCard("again")}
                    className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold"
                  >
                    {lang === "ar" ? "أعد الآن (10د)" : "Again"}
                  </button>
                  <button
                    onClick={() => handleRateCard("hard")}
                    className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold"
                  >
                    {lang === "ar" ? "صعب" : "Hard"}
                  </button>
                  <button
                    onClick={() => handleRateCard("medium")}
                    className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold"
                  >
                    {lang === "ar" ? "متوسط" : "Medium"}
                  </button>
                  <button
                    onClick={() => handleRateCard("easy")}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                  >
                    {lang === "ar" ? "سهل" : "Easy"}
                  </button>
                </div>
              </>
            ) : (
              <p className="text-sm text-[var(--text-muted)]">
                {lang === "ar"
                  ? "لا توجد بطاقات لهذا المقرر بعد. أضف بطاقة جديدة أو ظلل نصاً من القارئ."
                  : "No flashcards yet for this course."}
              </p>
            )}
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 space-y-3">
            <h3 className="font-bold text-sm">
              {lang === "ar" ? "إضافة بطاقة جديدة" : "Add New Flashcard"}
            </h3>
            <input
              type="text"
              value={newFront}
              onChange={(e) => setNewFront(e.target.value)}
              placeholder={lang === "ar" ? "الوجه الأمامي (السؤال)" : "Front (Question)"}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              value={newBack}
              onChange={(e) => setNewBack(e.target.value)}
              placeholder={lang === "ar" ? "الوجه الخلفي (الإجابة)" : "Back (Answer)"}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
            />
            <button
              onClick={() => {
                if (!newFront.trim() || !newBack.trim()) return;
                onAddFlashcard({
                  id: `fc-${Date.now()}`,
                  courseId: course.id,
                  front: newFront.trim(),
                  back: newBack.trim(),
                  pageNumber: 1,
                  topic: course.chapters[0]?.title || "عام",
                  interval: 1,
                  repetitions: 0,
                  easeFactor: 2.5,
                  nextReviewDate: new Date().toISOString(),
                });
                setNewFront("");
                setNewBack("");
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === "ar" ? "حفظ البطاقة" : "Save Card"}</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. INTERACTIVE MIND MAP */}
      {activeTab === "mindmap" && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--text-muted)]">
              {lang === "ar"
                ? "اضغط على أي عقدة فصل لطي/توسيع المفاهيم الفرعية، واسحب للتكبير والتنقل."
                : "Click any chapter node to collapse/expand concepts. Drag to pan & zoom."}
            </p>
            <button
              onClick={exportMindMapSvg}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === "ar" ? "تصدير SVG" : "Export SVG"}</span>
            </button>
          </div>

          <div
            ref={mindMapWrapperRef}
            className="h-[480px] w-full rounded-xl border border-[var(--border-subtle)] overflow-hidden bg-[var(--bg-primary)]"
          >
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeClick={onNodeClick}
              fitView
            >
              <Background />
              <Controls />
              <MiniMap />
            </ReactFlow>
          </div>
        </div>
      )}

      {/* 4. NOTES & HIGHLIGHTS */}
      {activeTab === "notes" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 space-y-3">
            <h3 className="font-bold text-sm">
              {lang === "ar" ? "إضافة ملاحظة مرتبطة بصفحة" : "Add Page-Linked Note"}
            </h3>
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder={lang === "ar" ? "عنوان الملاحظة" : "Note title"}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={1}
              max={course.totalPages}
              value={notePage}
              onChange={(e) => setNotePage(Number(e.target.value) || 1)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
              placeholder={lang === "ar" ? "رقم الصفحة" : "Page number"}
            />
            <textarea
              rows={4}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder={lang === "ar" ? "اكتب ملاحظتك الدراسية..." : "Write your study note..."}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs"
            />
            <button
              onClick={() => {
                if (!noteTitle.trim() || !noteContent.trim()) return;
                onAddNote({
                  id: `note-${Date.now()}`,
                  courseId: course.id,
                  pageNumber: notePage,
                  title: noteTitle.trim(),
                  content: noteContent.trim(),
                  createdAt: new Date().toLocaleDateString(),
                });
                setNoteTitle("");
                setNoteContent("");
              }}
              className="w-full py-2 rounded-xl bg-teal-700 text-white text-xs font-bold"
            >
              {lang === "ar" ? "حفظ الملاحظة" : "Save Note"}
            </button>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {courseNotes.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-8 text-center text-xs text-[var(--text-muted)]">
                {lang === "ar"
                  ? "لا توجد ملاحظات مسجلة لهذا المقرر حتى الآن."
                  : "No notes recorded for this course yet."}
              </div>
            ) : (
              courseNotes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm">{note.title}</h4>
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-2 py-0.5 rounded bg-teal-600/10 text-teal-700 dark:text-teal-300 font-semibold">
                        ص {note.pageNumber}
                      </span>
                      <button
                        onClick={() => onDeleteNote(note.id)}
                        className="text-red-500 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {note.content}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
