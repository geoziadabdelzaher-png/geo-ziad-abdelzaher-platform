import {
  Citation,
  Flashcard,
  MindMapNodeData,
  PDFChapter,
  PDFChunk,
  PodcastDuration,
  PodcastFormat,
  PodcastSegment,
  ProfessorStyle,
  ProfessorTone,
  QuestionDifficulty,
  QuestionType,
  QuizQuestion,
  SummaryData,
  WhiteboardScene,
  WhiteboardVisualType,
} from "@/types/academic";
import { retrieveRelevantChunks } from "./rag";

export function isLiveAIEnabled(): boolean {
  return Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY);
}

/**
 * Optional OpenAI / Gemini JSON completion helper when API keys are configured.
 */
async function callOpenAI(systemPrompt: string, userPrompt: string): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.4,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.choices?.[0]?.message?.content ?? null;
  } catch {
    return null;
  }
}

export async function generateProfessorResponse(params: {
  question: string;
  style: ProfessorStyle;
  tone: ProfessorTone;
  chunks: PDFChunk[];
  chapters: PDFChapter[];
  courseTitle: string;
}): Promise<{
  answer: string;
  citations: Citation[];
  socraticFollowUps: string[];
  conceptualLinks: string[];
  liveAI: boolean;
}> {
  const retrieved = retrieveRelevantChunks(params.question, params.chunks, params.chapters, 3);
  const citations = retrieved.map((r) => r.citation);
  const contextText = retrieved
    .map((r) => `[صفحة ${r.chunk.pageNumber}]: ${r.chunk.text}`)
    .join("\n\n");

  const styleDesc =
    params.style === "beginner"
      ? "شرح مبسط جداً من الصفر بأمثلة واضحة"
      : params.style === "academic"
      ? "شرح أكاديمي جامعي متعمق بالمصطلحات العلمية الدقيقة"
      : "مراجعة مركزة ليلة الامتحان مع نقاط الحفظ والفهم السريعة";

  const toneDesc =
    params.tone === "egyptian"
      ? "بالعامية المصرية المهذبة الواضحة مع الحفاظ على المصطلحات العلمية الإنجليزية"
      : "باللغة العربية الفصحى الأكاديمية الرصينة";

  const liveResult = await callOpenAI(
    `أنت أستاذ جامعي خبير في منصة "Geo Ziad Abd Elzaher". أجب حصراً من المقتطفات المرفقة من كتاب "${params.courseTitle}" دون أي هلوسة. الأسلوب: ${styleDesc}. اللهجة: ${toneDesc}. اذكر رقم الصفحة عند الاستشهاد.`,
    `السؤال: ${params.question}\n\nالمقتطفات الموثقة من الكتاب:\n${contextText}`
  );

  if (liveResult) {
    return {
      answer: liveResult,
      citations,
      socraticFollowUps: [
        "ما العلاقة السببية بين هذا المفهوم والنتائج التطبيقية المذكورة في نفس الفصل؟",
        "كيف يمكن أن يتغير التفسير إذا تغيرت ظروف الضغط أو الزمن المذكورة في النص؟",
      ],
      conceptualLinks: params.chapters.slice(0, 2).map((c) => `الربط مع ${c.title} (ص ${c.startPage}–${c.endPage})`),
      liveAI: true,
    };
  }

  // Grounded Smart Demo Engine using retrieved PDF excerpts
  const primary = retrieved[0];
  const secondary = retrieved[1];
  const mainExcerpt = primary?.chunk.text || "لم يتم العثور على نص كافٍ في المقرر.";
  const firstSentence = mainExcerpt.split(/[.!\n]/).filter((s) => s.trim().length > 15)[0] || mainExcerpt.slice(0, 160);

  let intro = "";
  let body = "";
  let outro = "";

  if (params.tone === "egyptian") {
    if (params.style === "beginner") {
      intro = `أهلاً بك يا بطل في محاضرة الأستاذ الدكتور. خلينا نبسط الموضوع ده من الصفر خطوة بخطوة بناءً على المذكور في صفحة (${primary?.chunk.pageNumber ?? 1}):`;
      body = `\n\nببساطة شديدة: ${firstSentence.trim()}.\n\nالمقصود هنا إن الفكرة الأساسية بتعتمد على فهم العلاقة بين السبب والنتيجة زي ما الكتاب موضح في صفحة ${primary?.chunk.pageNumber ?? 1}: "${mainExcerpt.slice(0, 240).trim()}..."`;
      if (secondary) {
        body += `\n\nوكمان في صفحة ${secondary.chunk.pageNumber} بيأكد لنا نقطة مكملة مهمة جداً: "${secondary.chunk.text.slice(0, 180).trim()}..."`;
      }
      outro = `\n\nالخلاصة اللي تفتكرها دايماً: ركز على المصطلح الإنجليزي المقابل لكل تعريف عشان ده بيجي في أسئلة الاختيارات!`;
    } else if (params.style === "exam") {
      intro = `🎯 **مراجعة ليلة الامتحان — تركيز عالي (موثق من ص ${primary?.chunk.pageNumber ?? 1}):**`;
      body = `\n• **النقطة الجوهرية:** ${firstSentence.trim()}.\n• **موضع السؤال المتوقع:** راجع بدقة التفاصيل في ص ${primary?.chunk.pageNumber ?? 1}: "${mainExcerpt.slice(0, 210).trim()}..."`;
      if (secondary) {
        body += `\n• **تريكة امتحان محتملة:** قارن ده مع اللي جه في ص ${secondary.chunk.pageNumber} عشان متتلخبطش في المصطلحات.`;
      }
      outro = `\n\n💡 نصيحة سريعة: لو جالك سؤال على الجزئية دي، ابدأ بكتابة المعادلة أو التعريف العلمي بالإنجليزي ثم اشرح التأثير.`;
    } else {
      intro = `بصفتنا بنناقش الموضوع ده على مستوى أكاديمي جامعي (استناداً إلى ص ${primary?.chunk.pageNumber ?? 1}):`;
      body = `\n\nالتحليل العلمي الدقيق بيوضح إن: ${mainExcerpt.slice(0, 300).trim()}...`;
      if (secondary) {
        body += `\n\nوبالربط المنهجي مع ما ورد في صفحة ${secondary.chunk.pageNumber}: ${secondary.chunk.text.slice(0, 200).trim()}...`;
      }
      outro = `\n\nوبالتالي، التفسير الأكاديمي السليم يجمع بين الآلية الفيزيائية/العلمية والشواهد المذكورة في المقرر.`;
    }
  } else {
    if (params.style === "beginner") {
      intro = `مرحباً بك. دعنا نشرح هذه النقطة العلمية من الأساس وبأسلوب واضح استناداً إلى صفحة (${primary?.chunk.pageNumber ?? 1}):`;
      body = `\n\n1. **الفكرة الأساسية:** ${firstSentence.trim()}.\n2. **التفصيل المبسط من المقرر:** يوضح النص في ص ${primary?.chunk.pageNumber ?? 1} أن: "${mainExcerpt.slice(0, 240).trim()}..."`;
      outro = `\n\nتذكر دائماً ربط التعريف العلمي بالمثال التطبيقي لتثبيت المعلومة.`;
    } else if (params.style === "exam") {
      intro = `📌 **ملخص ليلة الامتحان (المرجع: ص ${primary?.chunk.pageNumber ?? 1}):**`;
      body = `\n- **التعريف/القانون المحوري:** ${firstSentence.trim()}.\n- **نقاط المراجعة الحاسمة:** "${mainExcerpt.slice(0, 220).trim()}..."`;
      if (secondary) {
        body += `\n- **نقطة مقارنة هامة (ص ${secondary.chunk.pageNumber}):** "${secondary.chunk.text.slice(0, 160).trim()}..."`;
      }
      outro = `\n\nاحرص على مراجعة الوحدات القياسية والمصطلحات الإنجليزية المذكورة في هذه الصفحة.`;
    } else {
      intro = `تحليل أكاديمي موثق استناداً إلى متن المقرر الدراسي (ص ${primary?.chunk.pageNumber ?? 1}):`;
      body = `\n\nيُبيّن المرجع العلمي في الصفحة المذكورة الآتي:\n"${mainExcerpt.slice(0, 320).trim()}..."`;
      if (secondary) {
        body += `\n\nويتعزز هذا الطرح بما ورد في صفحة ${secondary.chunk.pageNumber} ضمن سياق متكامل: "${secondary.chunk.text.slice(0, 200).trim()}..."`;
      }
      outro = `\n\nيُستخلص من ذلك أن البنية المفاهيمية لهذا الموضوع تعتمد على الدقة في توصيف المتغيرات والشروط الحاكمة.`;
    }
  }

  return {
    answer: `${intro}${body}${outro}`,
    citations,
    socraticFollowUps: [
      `لماذا اعتبر المقرر في صفحة ${primary?.chunk.pageNumber ?? 1} هذه الآلية شرطاً أساسياً لحدوث الظاهرة؟`,
      `ماذا يحدث لو عكسنا اتجاه المؤثر المذكور في هذا الجزء؟`,
    ],
    conceptualLinks: params.chapters.slice(0, 3).map(
      (ch) => `${ch.title} (ص ${ch.startPage}–${ch.endPage})`
    ),
    liveAI: false,
  };
}

export async function generateAdaptiveQuestions(params: {
  chunks: PDFChunk[];
  chapters: PDFChapter[];
  difficulty: QuestionDifficulty;
  types: QuestionType[];
  count: number;
  seenIds: string[];
}): Promise<QuizQuestion[]> {
  const questions: QuizQuestion[] = [];
  const pool = params.chunks.length > 0 ? params.chunks : [];
  if (pool.length === 0) return [];

  for (let i = 0; i < params.count; i++) {
    const chunk = pool[(i + params.seenIds.length) % pool.length];
    const chapter = params.chapters.find((c) => c.id === chunk.chapterId);
    const topic = chapter?.title || `موضوع صفحة ${chunk.pageNumber}`;
    const qType = params.types[i % params.types.length];
    const sentences = chunk.text
      .split(/[.!\n]/)
      .map((s) => s.trim())
      .filter((s) => s.length > 25);
    const fact = sentences[0] || chunk.text.slice(0, 140);
    const uid = `q-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`;

    if (qType === "mcq") {
      const isTrick = params.difficulty === "trick";
      const prefix = isTrick
        ? `[سؤال تريكة - ص ${chunk.pageNumber}] أي العبارات التالية تصف بدقة متناهية ما ورد حول (${topic})؟`
        : `استناداً إلى صفحة ${chunk.pageNumber} (${topic})، أي العبارات التالية صحيحة؟`;

      const optA = fact.slice(0, 110);
      const optB = `عكس ما ورد في المقرر: لا توجد أي علاقة بين المتغيرات في ${topic}`;
      const optC = `يحدث هذا فقط في غياب العوامل المذكورة في صفحة ${chunk.pageNumber}`;
      const optD = `تعتمد الظاهرة كلياً على عوامل عشوائية غير محددة علمياً`;

      questions.push({
        id: uid,
        type: "mcq",
        difficulty: params.difficulty,
        topic,
        pageNumber: chunk.pageNumber,
        question: prefix,
        options: [optA, optB, optC, optD],
        correctAnswer: optA,
        explanation: `ورد هذا النص صراحةً في صفحة ${chunk.pageNumber}: "${fact}"`,
        distractorReasons: {
          [optB]: `خاطئ لأنه يناقض القاعدة العلمية المذكورة في ص ${chunk.pageNumber}.`,
          [optC]: `خاطئ لأن العوامل المذكورة في المرجع شرط أساسي وليست غائبة.`,
          [optD]: `خاطئ لأن المقرر يحدد آلية علمية دقيقة ومنتظمة وليس عشوائية.`,
        },
      });
    } else if (qType === "true_false") {
      const makeTrue = i % 2 === 0;
      const statement = makeTrue
        ? fact.slice(0, 130)
        : `وفقاً لصفحة ${chunk.pageNumber}، لا ينطبق أي مما يلي على ${topic}: "${fact.slice(0, 80)}"`;
      questions.push({
        id: uid,
        type: "true_false",
        difficulty: params.difficulty,
        topic,
        pageNumber: chunk.pageNumber,
        question: statement,
        options: ["صح", "خطأ"],
        correctAnswer: makeTrue ? "صح" : "خطأ",
        explanation: makeTrue
          ? `العبارة صحيحة ومطابقة تماماً لما ورد في صفحة ${chunk.pageNumber}.`
          : `العبارة خاطئة لأن النص في صفحة ${chunk.pageNumber} يثبت العكس: "${fact}"`,
        distractorReasons: {
          [makeTrue ? "خطأ" : "صح"]: `راجع الفقرة المرجعية في صفحة ${chunk.pageNumber} للتحقق من الصياغة الدقيقة.`,
        },
      });
    } else if (qType === "fill_blank") {
      const words = fact.split(/\s+/).filter((w) => w.length > 4);
      const targetWord = words[Math.min(2, words.length - 1)] || "الأساسي";
      const blanked = fact.replace(targetWord, "________");
      questions.push({
        id: uid,
        type: "fill_blank",
        difficulty: params.difficulty,
        topic,
        pageNumber: chunk.pageNumber,
        question: `أكمل الفراغ التالي بناءً على صفحة ${chunk.pageNumber}: "${blanked}"`,
        correctAnswer: targetWord,
        explanation: `الكلمة المفتاحية الدقيقة في صفحة ${chunk.pageNumber} هي "${targetWord}".`,
      });
    } else if (qType === "comparison") {
      questions.push({
        id: uid,
        type: "comparison",
        difficulty: params.difficulty,
        topic,
        pageNumber: chunk.pageNumber,
        question: `قارن تحليلياً بين المفاهيم الرئيسية الواردة في ${topic} (ص ${chunk.pageNumber}) من حيث الآلية والنتيجة:`,
        correctAnswer: `تعتمد المقارنة على النص الموثق في ص ${chunk.pageNumber}: ${fact}`,
        explanation: `الإجابة النموذجية توضح أوجه التشابه والاختلاف المذكورة في صفحة ${chunk.pageNumber}.`,
        comparisonRows: [
          { aspect: "المبدأ العلمي", itemA: "النمط الأول في الفصل", itemB: "النمط المقابل" },
          { aspect: "المرجع", itemA: `ص ${chunk.pageNumber}`, itemB: `ص ${chunk.pageNumber}` },
        ],
      });
    } else {
      questions.push({
        id: uid,
        type: "essay",
        difficulty: params.difficulty,
        topic,
        pageNumber: chunk.pageNumber,
        question: `اشرح وحلل بأسلوب أكاديمي النقطة العلمية التالية من ${topic} (ص ${chunk.pageNumber}): "${fact.slice(0, 110)}..."`,
        correctAnswer: chunk.text.slice(0, 260),
        explanation: `يجب أن تتضمن الإجابة الأكاديمية العناصر الأساسية المذكورة في صفحة ${chunk.pageNumber}.`,
      });
    }
  }

  return questions;
}

export function generateSummaryFromChunks(
  chapter: PDFChapter,
  chunks: PDFChunk[]
): SummaryData {
  const chChunks = chunks.filter((c) => c.pageNumber >= chapter.startPage && c.pageNumber <= chapter.endPage);
  const used = chChunks.length > 0 ? chChunks : chunks.slice(0, 3);

  const keyConcepts: string[] = [];
  const definitions: { term: string; definition: string; pageNumber: number }[] = [];

  used.forEach((c) => {
    const lines = c.text.split("\n").map((l) => l.trim()).filter((l) => l.length > 20);
    lines.slice(0, 3).forEach((line) => {
      if (keyConcepts.length < 6) keyConcepts.push(line.slice(0, 150));
      const colonIdx = line.indexOf(":");
      if (colonIdx > 3 && colonIdx < 55 && definitions.length < 5) {
        definitions.push({
          term: line.slice(0, colonIdx).replace(/^[-•\d.\s]+/, ""),
          definition: line.slice(colonIdx + 1).trim(),
          pageNumber: c.pageNumber,
        });
      }
    });
  });

  if (definitions.length === 0 && used[0]) {
    definitions.push({
      term: chapter.title,
      definition: used[0].text.slice(0, 160),
      pageNumber: used[0].pageNumber,
    });
  }

  return {
    chapterTitle: chapter.title,
    executiveSummary: used.map((u) => u.text.slice(0, 160)).join(" "),
    keyConcepts,
    definitions,
    comparisons: [
      {
        title: `مقارنة مفاهيمية — ${chapter.title}`,
        headers: ["وجه المقارنة", "المفهوم الأول", "المفهوم الثاني"],
        rows: [
          ["التعريف الأساسي", definitions[0]?.term || "المسار أ", definitions[1]?.term || "المسار ب"],
          ["الصفحة المرجعية", `ص ${chapter.startPage}`, `ص ${chapter.endPage}`],
          ["التطبيق العملي", "تحليل نظري ومختبري", "تفسير ميداني وتطبيقي"],
        ],
      },
    ],
  };
}

export function generateMindMapFromCourse(
  courseTitle: string,
  chapters: PDFChapter[],
  chunks: PDFChunk[]
): MindMapNodeData[] {
  const nodes: MindMapNodeData[] = [
    {
      id: "root",
      label: courseTitle,
      category: "root",
    },
  ];

  chapters.forEach((ch, idx) => {
    const chId = `ch-node-${idx}`;
    nodes.push({
      id: chId,
      label: ch.title,
      sublabel: `ص ${ch.startPage}–${ch.endPage}`,
      pageNumber: ch.startPage,
      category: "chapter",
      parentId: "root",
    });

    const chChunks = chunks.filter((c) => c.pageNumber >= ch.startPage && c.pageNumber <= ch.endPage);
    chChunks.slice(0, 3).forEach((c, cIdx) => {
      const snippet = c.text.split(/[:.\n]/).find((s) => s.trim().length > 12) || c.text;
      nodes.push({
        id: `concept-${idx}-${cIdx}`,
        label: snippet.trim().slice(0, 48),
        sublabel: `ص ${c.pageNumber}`,
        pageNumber: c.pageNumber,
        category: "concept",
        parentId: chId,
      });
    });
  });

  return nodes;
}

export function generatePodcastSegments(params: {
  chapter: PDFChapter;
  chunks: PDFChunk[];
  format: PodcastFormat;
  durationPreset: PodcastDuration;
}): PodcastSegment[] {
  const chChunks = params.chunks.filter(
    (c) => c.pageNumber >= params.chapter.startPage && c.pageNumber <= params.chapter.endPage
  );
  const used = chChunks.length > 0 ? chChunks : params.chunks.slice(0, 3);
  const targetTurns = params.durationPreset === "short" ? 4 : params.durationPreset === "medium" ? 6 : 8;

  const segments: PodcastSegment[] = [];
  let cursorSec = 0;

  for (let i = 0; i < targetTurns; i++) {
    const chunk = used[i % used.length];
    const excerpt = chunk?.text.slice(0, 170).trim() || params.chapter.title;
    const isDialogue = params.format === "dialogue";
    const isStudent = isDialogue && i % 2 === 1;
    const duration = isStudent ? 12 : 22;

    const text = isStudent
      ? `سؤال ممتاز يا دكتور! يعني لو بصينا على صفحة ${chunk?.pageNumber ?? 1}، إزاي نربط "${excerpt.slice(0, 65)}..." بالامتحان؟`
      : i === 0
      ? `أهلاً بكم في بودكاست Geo Ziad Abd Elzaher. اليوم بنناقش ${params.chapter.title}. النقطة الأولى من صفحة ${chunk?.pageNumber ?? 1}: ${excerpt}`
      : `بالضبط! في صفحة ${chunk?.pageNumber ?? 1} بنلاحظ تفصيلة محورية: ${excerpt}`;

    segments.push({
      id: `seg-${i + 1}`,
      speaker: isStudent ? "student" : "professor",
      speakerName: isStudent ? "الطالب (سيف)" : "أ.د. زياد",
      text,
      startTimeSec: cursorSec,
      endTimeSec: cursorSec + duration,
      pageNumber: chunk?.pageNumber ?? params.chapter.startPage,
    });
    cursorSec += duration;
  }

  return segments;
}

export function generateWhiteboardScenes(params: {
  chapter: PDFChapter;
  chunks: PDFChunk[];
}): WhiteboardScene[] {
  const chChunks = params.chunks.filter(
    (c) => c.pageNumber >= params.chapter.startPage && c.pageNumber <= params.chapter.endPage
  );
  const used = chChunks.length > 0 ? chChunks : params.chunks.slice(0, 4);
  const visualTypes: WhiteboardVisualType[] = [
    "diagram_layers",
    "equation",
    "flowchart",
    "comparison",
  ];

  return used.slice(0, 4).map((chunk, idx) => {
    const sentences = chunk.text.split(/[.!\n]/).filter((s) => s.trim().length > 15);
    const title = sentences[0]?.slice(0, 55) || `${params.chapter.title} - مشهد ${idx + 1}`;
    const eqMatch = chunk.text.match(/[σɛΔ=<>+\-*/A-Za-z0-9₀₁₂²³]{4,}/);

    return {
      id: `wb-scene-${idx + 1}`,
      sceneNumber: idx + 1,
      title,
      narration: chunk.text.slice(0, 220).trim(),
      visualType: visualTypes[idx % visualTypes.length],
      drawingInstructions: `رسم تخطيطي يدوي يوضح ${title} مع أسهم توضيحية وإبراز المصطلحات الأساسية`,
      keywords: chunk.tokens.slice(0, 4),
      equationOrFormula: eqMatch ? eqMatch[0] : "σ = F / A",
      durationSec: 10,
      pageNumber: chunk.pageNumber,
    };
  });
}

export function generateFlashcardsFromText(
  courseId: string,
  text: string,
  pageNumber: number,
  topic: string
): Flashcard {
  return {
    id: `fc-${Date.now()}`,
    courseId,
    front: `اشرح المفهوم التالي (ص ${pageNumber}): ${text.slice(0, 95)}...`,
    back: text.slice(0, 240),
    pageNumber,
    topic,
    interval: 1,
    repetitions: 0,
    easeFactor: 2.5,
    nextReviewDate: new Date().toISOString(),
  };
}
