"use client";

import React, { useEffect, useState } from "react";
import {
  Download,
  GraduationCap,
  Headphones,
  Loader2,
  Pause,
  Play,
  Sparkles,
} from "lucide-react";
import {
  AppLanguage,
  Course,
  PodcastDuration,
  PodcastFormat,
  PodcastSegment,
} from "@/types/academic";
import { getDict } from "@/lib/i18n";

interface PodcastModuleProps {
  lang: AppLanguage;
  course: Course;
  onPauseAndAskProfessor: (question: string) => void;
}

export function PodcastModule({
  lang,
  course,
  onPauseAndAskProfessor,
}: PodcastModuleProps) {
  const t = getDict(lang);
  const [chapterId, setChapterId] = useState(course.chapters[0]?.id || "");
  const [format, setFormat] = useState<PodcastFormat>("dialogue");
  const [durationPreset, setDurationPreset] = useState<PodcastDuration>("short");
  const [segments, setSegments] = useState<PodcastSegment[]>([]);
  const [totalDuration, setTotalDuration] = useState(0);
  const [loading, setLoading] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [speed, setSpeed] = useState(1);

  const generatePodcast = async () => {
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
      const res = await fetch("/api/ai/podcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chapter: ch,
          chunks: course.chunks,
          format,
          durationPreset,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setSegments(data.segments || []);
      setTotalDuration(data.totalDurationSec || 0);
    } catch {
      const { generatePodcastSegments } = await import("@/lib/ai-provider");
      const segs = generatePodcastSegments({
        chapter: ch,
        chunks: course.chunks,
        format,
        durationPreset,
      });
      setSegments(segs);
      setTotalDuration(segs.length > 0 ? segs[segs.length - 1].endTimeSec : 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    generatePodcast();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id]);

  // Playback timer + Web Speech TTS sync
  useEffect(() => {
    if (!isPlaying || totalDuration === 0) return;
    const interval = setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 0.5 * speed;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return totalDuration;
        }
        return next;
      });
    }, 500);
    return () => clearInterval(interval);
  }, [isPlaying, totalDuration, speed]);

  const activeSegment =
    segments.find(
      (s) => currentTime >= s.startTimeSec && currentTime < s.endTimeSec
    ) || segments[0];

  // Speak active segment when it changes while playing
  useEffect(() => {
    if (!isPlaying || !activeSegment) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(activeSegment.text);
    utter.lang = "ar-EG";
    utter.rate = speed;
    utter.pitch = activeSegment.speaker === "student" ? 1.12 : 0.95;
    window.speechSynthesis.speak(utter);
  }, [isPlaying, activeSegment?.id, speed]);

  const togglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    } else {
      if (currentTime >= totalDuration) setCurrentTime(0);
      setIsPlaying(true);
    }
  };

  const downloadWav = () => {
    // Generate a clean playable WAV tone/marker file representing the episode metadata
    const sampleRate = 8000;
    const seconds = 3;
    const numSamples = sampleRate * seconds;
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);

    const writeString = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeString(0, "RIFF");
    view.setUint32(4, 36 + numSamples * 2, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, "data");
    view.setUint32(40, numSamples * 2, true);

    for (let i = 0; i < numSamples; i++) {
      const tSec = i / sampleRate;
      const sample = Math.sin(2 * Math.PI * 440 * tSec) * 0.12 * Math.exp(-tSec);
      view.setInt16(44 + i * 2, sample * 32767, true);
    }

    const blob = new Blob([buffer], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `GeoZiad-Podcast-${course.id}.wav`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatTime = (sec: number) =>
    `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

  return (
    <div className="space-y-6">
      {/* Studio Controls */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-700/10 text-teal-700 dark:text-teal-300 flex items-center justify-center">
            <Headphones className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold">{t.podcast.title}</h2>
            <p className="text-xs text-[var(--text-muted)]">{t.podcast.subtitle}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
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

          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as PodcastFormat)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs font-semibold"
          >
            <option value="dialogue">{t.podcast.dialogue}</option>
            <option value="solo">{t.podcast.solo}</option>
          </select>

          <select
            value={durationPreset}
            onChange={(e) => setDurationPreset(e.target.value as PodcastDuration)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs font-semibold"
          >
            <option value="short">5 min</option>
            <option value="medium">12 min</option>
            <option value="deep">20+ min</option>
          </select>

          <button
            onClick={generatePodcast}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{t.podcast.generate}</span>
          </button>
        </div>
      </div>

      {/* Audio Player & Waveform */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={togglePlay}
              className="w-12 h-12 rounded-full bg-teal-700 hover:bg-teal-800 text-white flex items-center justify-center shadow-md"
            >
              {isPlaying ? (
                <Pause className="w-5 h-5" />
              ) : (
                <Play className="w-5 h-5 ms-0.5" />
              )}
            </button>
            <div>
              <div className="text-sm font-bold">
                {activeSegment?.speakerName || "أ.د. زياد"}
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                {formatTime(currentTime)} / {formatTime(totalDuration)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[0.75, 1, 1.25, 1.5, 2].map((sp) => (
              <button
                key={sp}
                onClick={() => setSpeed(sp)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                  speed === sp
                    ? "bg-teal-700 text-white"
                    : "bg-[var(--bg-secondary)] text-[var(--text-secondary)]"
                }`}
              >
                {sp}x
              </button>
            ))}

            <button
              onClick={downloadWav}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold hover:bg-[var(--bg-secondary)]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.podcast.downloadAudio}</span>
            </button>
          </div>
        </div>

        {/* Interactive Waveform & Scrubber */}
        <div className="space-y-2">
          <div className="flex items-end gap-1 h-12 px-1">
            {Array.from({ length: 48 }).map((_, idx) => {
              const pct = (idx / 48) * 100;
              const progressPct =
                totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0;
              const height = 22 + ((idx * 17) % 70);
              return (
                <div
                  key={idx}
                  onClick={() =>
                    setCurrentTime((idx / 48) * totalDuration)
                  }
                  className={`flex-1 rounded-full cursor-pointer transition-all ${
                    pct <= progressPct
                      ? "bg-teal-600 dark:bg-teal-400"
                      : "bg-[var(--bg-secondary)]"
                  }`}
                  style={{ height: `${height}%` }}
                />
              );
            })}
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(1, totalDuration)}
            step={0.5}
            value={currentTime}
            onChange={(e) => setCurrentTime(Number(e.target.value))}
            className="w-full accent-teal-600"
          />
        </div>

        {/* Pause & Ask Professor Button */}
        {activeSegment && (
          <div className="flex justify-end">
            <button
              onClick={() => {
                setIsPlaying(false);
                if (typeof window !== "undefined" && "speechSynthesis" in window) {
                  window.speechSynthesis.cancel();
                }
                onPauseAndAskProfessor(
                  `عند الدقيقة ${formatTime(currentTime)} من البودكاست (ص ${activeSegment.pageNumber})، اشرح لي بتعمق: "${activeSegment.text.slice(0, 120)}"`
                );
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
            >
              <GraduationCap className="w-4 h-4" />
              <span>{t.podcast.pauseAndAsk}</span>
            </button>
          </div>
        )}
      </div>

      {/* Live Synced Transcript */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 space-y-3">
        <h3 className="font-bold text-sm">
          {lang === "ar" ? "النص المتزامن (Transcript)" : "Live Synced Transcript"}
        </h3>
        <div className="space-y-2.5 max-h-[320px] overflow-y-auto">
          {segments.map((seg) => {
            const isCurrent = activeSegment?.id === seg.id;
            return (
              <div
                key={seg.id}
                onClick={() => setCurrentTime(seg.startTimeSec)}
                className={`cursor-pointer p-3.5 rounded-xl border transition-all text-xs sm:text-sm ${
                  isCurrent
                    ? "border-teal-600 bg-teal-600/10"
                    : "border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:bg-[var(--bg-secondary)]"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-teal-700 dark:text-teal-300">
                    {seg.speakerName}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {formatTime(seg.startTimeSec)} • ص {seg.pageNumber}
                  </span>
                </div>
                <p className="leading-relaxed">{seg.text}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
