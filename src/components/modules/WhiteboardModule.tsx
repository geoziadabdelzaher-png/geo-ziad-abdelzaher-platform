"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Download,
  Loader2,
  Pause,
  PenTool,
  Play,
  Sparkles,
  Video,
} from "lucide-react";
import { AppLanguage, Course, WhiteboardScene } from "@/types/academic";
import { getDict } from "@/lib/i18n";

interface WhiteboardModuleProps {
  lang: AppLanguage;
  course: Course;
}

export function WhiteboardModule({ lang, course }: WhiteboardModuleProps) {
  const t = getDict(lang);
  const [chapterId, setChapterId] = useState(course.chapters[0]?.id || "");
  const [scenes, setScenes] = useState<WhiteboardScene[]>([]);
  const [loading, setLoading] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [exporting, setExporting] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const totalDuration = scenes.reduce((sum, s) => sum + s.durationSec, 0);

  const generateScenes = async () => {
    const ch =
      course.chapters.find((c) => c.id === chapterId) || course.chapters[0];
    if (!ch) return;
    setLoading(true);
    setIsPlaying(false);
    setCurrentTime(0);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    try {
      const res = await fetch("/api/ai/whiteboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chapter: ch, chunks: course.chunks }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setScenes(data.scenes || []);
    } catch {
      const { generateWhiteboardScenes } = await import("@/lib/ai-provider");
      setScenes(generateWhiteboardScenes({ chapter: ch, chunks: course.chunks }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    generateScenes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id]);

  // Compute active scene & local progress (0..1)
  let acc = 0;
  let activeScene = scenes[0];
  let sceneProgress = 0;
  for (const s of scenes) {
    if (currentTime >= acc && currentTime < acc + s.durationSec) {
      activeScene = s;
      sceneProgress = (currentTime - acc) / Math.max(1, s.durationSec);
      break;
    }
    acc += s.durationSec;
  }
  if (currentTime >= totalDuration && scenes.length > 0) {
    activeScene = scenes[scenes.length - 1];
    sceneProgress = 1;
  }

  // Playback loop
  useEffect(() => {
    if (!isPlaying || totalDuration === 0) return;
    const interval = setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 0.1;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return totalDuration;
        }
        return next;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [isPlaying, totalDuration]);

  // Voiceover sync on scene change
  useEffect(() => {
    if (!isPlaying || !activeScene) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(activeScene.narration);
    utter.lang = "ar-EG";
    utter.rate = 1.05;
    window.speechSynthesis.speak(utter);
  }, [isPlaying, activeScene?.id]);

  // Stroke-by-stroke Whiteboard Canvas Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeScene) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;

    // Crisp whiteboard background
    ctx.fillStyle = "#fafaf7";
    ctx.fillRect(0, 0, W, H);

    // Subtle paper dots
    ctx.fillStyle = "#e2e8f0";
    for (let x = 24; x < W; x += 28) {
      for (let y = 24; y < H; y += 28) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    // Header badge
    ctx.fillStyle = "#0f766e";
    ctx.font = "bold 20px Cairo, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(
      `مشهد ${activeScene.sceneNumber}: ${activeScene.title.slice(0, 48)}`,
      W - 32,
      44
    );

    // Animated stroke-by-stroke diagram
    const p = Math.min(1, sceneProgress * 1.4);

    // Box 1 (left)
    ctx.strokeStyle = "#0f766e";
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (p > 0.05) {
      const boxW = 210 * Math.min(1, p * 3);
      ctx.roundRect(70, 95, boxW, 110, 12);
      ctx.stroke();
    }

    // Arrow connecting Box 1 -> Box 2
    if (p > 0.3) {
      const arrowLen = 150 * Math.min(1, (p - 0.3) * 3.5);
      ctx.strokeStyle = "#b45309";
      ctx.beginPath();
      ctx.moveTo(290, 150);
      ctx.lineTo(290 + arrowLen, 150);
      ctx.stroke();
      if (arrowLen > 120) {
        ctx.beginPath();
        ctx.moveTo(290 + arrowLen - 12, 142);
        ctx.lineTo(290 + arrowLen, 150);
        ctx.lineTo(290 + arrowLen - 12, 158);
        ctx.stroke();
      }
    }

    // Box 2 (right)
    if (p > 0.5) {
      ctx.strokeStyle = "#1e293b";
      ctx.beginPath();
      const boxW2 = 240 * Math.min(1, (p - 0.5) * 3);
      ctx.roundRect(455, 95, boxW2, 110, 12);
      ctx.stroke();
    }

    // Labels inside boxes
    ctx.textAlign = "center";
    if (p > 0.25) {
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 16px Cairo, sans-serif";
      ctx.fillText(activeScene.keywords[0] || "المفهوم الأساسي", 175, 145);
      ctx.font = "13px JetBrains Mono, monospace";
      ctx.fillStyle = "#475569";
      ctx.fillText(`Page ${activeScene.pageNumber}`, 175, 175);
    }

    if (p > 0.7) {
      ctx.fillStyle = "#0f766e";
      ctx.font = "bold 16px JetBrains Mono, monospace";
      ctx.fillText(activeScene.equationOrFormula || "σ = F / A", 575, 145);
      ctx.font = "13px Cairo, sans-serif";
      ctx.fillStyle = "#475569";
      ctx.fillText(activeScene.keywords[1] || "التطبيق العلمي", 575, 175);
    }

    // Synchronized Keywords Pills
    if (p > 0.4) {
      activeScene.keywords.slice(0, 4).forEach((kw, idx) => {
        const x = 95 + idx * 165;
        ctx.fillStyle = "#ccfbf1";
        ctx.beginPath();
        ctx.roundRect(x, 240, 140, 34, 8);
        ctx.fill();
        ctx.fillStyle = "#0f766e";
        ctx.font = "bold 13px Cairo, sans-serif";
        ctx.fillText(kw.slice(0, 16), x + 70, 262);
      });
    }

    // Animated hand-drawn pen indicator
    if (p < 0.95) {
      const penX = 80 + p * 560;
      const penY = 150 + Math.sin(p * 18) * 18;
      ctx.fillStyle = "#b45309";
      ctx.beginPath();
      ctx.arc(penX, penY, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Burned-in Subtitle Bar
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.fillRect(0, H - 74, W, 74);
    ctx.fillStyle = "#ffffff";
    ctx.font = "15px Cairo, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(activeScene.narration.slice(0, 95), W / 2, H - 32);
  }, [activeScene, sceneProgress]);

  const exportWebMVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === "undefined") return;
    setExporting(true);
    setCurrentTime(0);
    setIsPlaying(true);

    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `GeoZiad-Whiteboard-${course.id}.webm`;
      a.click();
      URL.revokeObjectURL(url);
      setExporting(false);
    };

    recorder.start();
    const recordMs = Math.min(8000, Math.max(3000, totalDuration * 250));
    setTimeout(() => {
      if (recorder.state !== "inactive") recorder.stop();
      setIsPlaying(false);
    }, recordMs);
  };

  const updateSceneNarration = (id: string, narration: string) => {
    setScenes((prev) =>
      prev.map((s) => (s.id === id ? { ...s, narration } : s))
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-700/10 text-teal-700 dark:text-teal-300 flex items-center justify-center">
            <PenTool className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold">{t.whiteboard.title}</h2>
            <p className="text-xs text-[var(--text-muted)]">
              {t.whiteboard.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={chapterId}
            onChange={(e) => setChapterId(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs font-semibold"
          >
            {course.chapters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.title}
              </option>
            ))}
          </select>

          <button
            onClick={generateScenes}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{t.whiteboard.generateScenes}</span>
          </button>

          <button
            onClick={exportWebMVideo}
            disabled={exporting || scenes.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
          >
            {exporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>{t.whiteboard.exportVideo}</span>
          </button>
        </div>
      </div>

      {/* Whiteboard Canvas Player + Scene Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3">
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[#fafaf7]">
            <canvas
              ref={canvasRef}
              width={780}
              height={390}
              className="w-full h-auto block"
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                if (isPlaying) {
                  setIsPlaying(false);
                  if (typeof window !== "undefined" && "speechSynthesis" in window) {
                    window.speechSynthesis.cancel();
                  }
                } else {
                  if (currentTime >= totalDuration) setCurrentTime(0);
                  setIsPlaying(true);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>{t.whiteboard.pause}</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>{t.whiteboard.play}</span>
                </>
              )}
            </button>

            <input
              type="range"
              min={0}
              max={Math.max(1, totalDuration)}
              step={0.2}
              value={currentTime}
              onChange={(e) => setCurrentTime(Number(e.target.value))}
              className="flex-1 accent-teal-600"
            />

            <span className="text-xs font-mono text-[var(--text-muted)]">
              {currentTime.toFixed(1)}s / {totalDuration}s
            </span>
          </div>
        </div>

        {/* Scene Editor */}
        <div className="lg:col-span-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3 max-h-[470px] overflow-y-auto">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Video className="w-4 h-4 text-teal-700 dark:text-teal-300" />
            <span>{t.whiteboard.sceneEditor}</span>
          </div>

          {scenes.map((scene) => {
            const isActive = activeScene?.id === scene.id;
            return (
              <div
                key={scene.id}
                className={`p-3 rounded-xl border space-y-2 ${
                  isActive
                    ? "border-teal-600 bg-teal-600/5"
                    : "border-[var(--border-subtle)] bg-[var(--bg-primary)]"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>
                    #{scene.sceneNumber} — {scene.title.slice(0, 35)}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {scene.durationSec}s • ص {scene.pageNumber}
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={scene.narration}
                  onChange={(e) => updateSceneNarration(scene.id, e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2 text-xs"
                />
                <div className="text-[11px] text-[var(--text-muted)]">
                  🎨 {scene.drawingInstructions}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
