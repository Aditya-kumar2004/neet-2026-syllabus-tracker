const OPTION_LETTERS = ["A", "B", "C", "D"];

export function getOptionLetter(index) {
  return OPTION_LETTERS[index] || "?";
}

export function normalizeAnswerIndex(value) {
  if (typeof value === "number" && Number.isInteger(value)) {
    return value >= 0 && value <= 3 ? value : -1;
  }
  const clean = String(value || "").trim().toUpperCase();
  if (clean === "A" || clean === "0" || clean === "1") {
    return clean === "1" ? 1 : 0;
  }
  if (clean === "B") return 1;
  if (clean === "C" || clean === "2") return 2;
  if (clean === "D" || clean === "3") return 3;
  return -1;
}

export function normalizeAnswerLetterOrIndex(value) {
  if (typeof value === "number" && Number.isInteger(value)) {
    return value >= 0 && value <= 3 ? value : -1;
  }
  const clean = String(value || "").trim().toUpperCase();
  if (clean === "A" || clean === "0") return 0;
  if (clean === "B" || clean === "1") return 1;
  if (clean === "C" || clean === "2") return 2;
  if (clean === "D" || clean === "3") return 3;
  return -1;
}

export function formatTestDuration(totalSeconds) {
  const sec = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  if (mins === 0) {
    return `${rem}s`;
  }
  return `${mins}m ${String(rem).padStart(2, "0")}s`;
}

export function getSubjectThemeStyle(subject) {
  const s = String(subject || "").toLowerCase();
  if (s === "physics") {
    return {
      soft: "var(--color-physics-soft)",
      ink: "var(--color-physics-ink)",
      border: "var(--color-physics-border)",
      accent: "var(--color-physics)",
    };
  }
  if (s === "chemistry") {
    return {
      soft: "var(--color-chemistry-soft)",
      ink: "var(--color-chemistry-ink)",
      border: "var(--color-chemistry-border)",
      accent: "var(--color-chemistry)",
    };
  }
  if (s === "biology") {
    return {
      soft: "var(--color-biology-soft)",
      ink: "var(--color-biology-ink)",
      border: "var(--color-biology-border)",
      accent: "var(--color-biology)",
    };
  }
  return {
    soft: "var(--color-primary-soft)",
    ink: "var(--color-primary)",
    border: "var(--color-primary-border)",
    accent: "var(--color-primary)",
  };
}

/**
 * Checks whether the current browser is a mobile phone or cramped mobile viewport.
 * Proctored tests require a laptop/desktop workspace (even if Chrome "Desktop site" is enabled).
 */
export function detectExamDeviceRestriction() {
  if (typeof window === "undefined") {
    return { blocked: false, reason: "" };
  }
  const ua = String(window.navigator?.userAgent || "");
  const uaMobileHint = Boolean(window.navigator?.userAgentData?.mobile);
  const phoneUa =
    uaMobileHint ||
    /iPhone|iPod|BlackBerry|IEMobile|Opera Mini|Windows Phone/i.test(ua) ||
    (/Android/i.test(ua) && /Mobile/i.test(ua));
  const smallViewport = window.innerWidth < 768;
  const minScreenEdge = Math.min(
    window.screen?.width || 9999,
    window.screen?.height || 9999,
  );
  const hasCoarseOnlyPointer =
    Boolean(window.matchMedia?.("(pointer: coarse)")?.matches) &&
    !window.matchMedia?.("(any-pointer: fine)")?.matches;
  const smallHardwarePhone = minScreenEdge < 600 && hasCoarseOnlyPointer;

  if (phoneUa || smallHardwarePhone || smallViewport) {
    return {
      blocked: true,
      isSmallWindowOnly: !phoneUa && !smallHardwarePhone && smallViewport,
      title: "Please Give Exam From Laptop",
      message:
        !phoneUa && !smallHardwarePhone && smallViewport
          ? "Your browser window is too narrow for proctored mode. Maximize your laptop/desktop window (at least 768px wide) to start the exam."
          : "Online proctored exams cannot be taken from a mobile phone. Please give this exam from a laptop or desktop computer.",
    };
  }

  return { blocked: false, isSmallWindowOnly: false, title: "", message: "" };
}

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === '"') {
      if (inQuotes && next === '"') {
        cell += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      row.push(cell.trim());
      cell = "";
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && next === "\n") {
        i += 1;
      }
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) {
        rows.push(row);
      }
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) {
    rows.push(row);
  }
  return rows;
}

function splitInlineOptionsOnLine(line) {
  // Turns "A) Foo  B) Bar  C) Baz  D) Qux" or "(a) Foo (b) Bar" into separate lines
  return line
    .replace(/\s+(?=\(?[B-Db-d]\)[).:\s])/g, "\n")
    .replace(/\s+(?=[B-Db-d][).]\s)/g, "\n")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
}

function extractAnswerKeyMap(answerSectionText) {
  const map = new Map();
  const pairRegex = /(?:Q\s*)?(\d+)\s*[.):\-\s]+\s*\(?([A-Da-d])\)?/g;
  let match = pairRegex.exec(answerSectionText);
  while (match !== null) {
    const qNum = Number(match[1]);
    const ansIdx = normalizeAnswerLetterOrIndex(match[2]);
    if (qNum > 0 && ansIdx >= 0) {
      map.set(qNum, ansIdx);
    }
    match = pairRegex.exec(answerSectionText);
  }
  return map;
}

/**
 * Parses JSON, CSV, numbered plain text (inline or multi-line options),
 * or numbered questions with a separate Answer Key block at the bottom.
 */
export function parseBulkQuestionsInput(rawText) {
  const trimmed = String(rawText || "").trim();
  if (!trimmed) {
    return {
      questions: [],
      skipped: [],
      error: "Paste questions (Text, CSV, or JSON) or upload a .txt / .csv / .json file first.",
    };
  }

  // 1. JSON Array / Object
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.questions)
          ? parsed.questions
          : null;
      if (!arr) {
        return {
          questions: [],
          skipped: [],
          error: "JSON must be an array of question objects or { questions: [...] }.",
        };
      }
      const mapped = [];
      const skipped = [];
      arr.forEach((q, idx) => {
        const opts = Array.isArray(q.options)
          ? q.options.slice(0, 4).map((o) => String(o || "").trim())
          : [
              String(q.optionA ?? q.option_a ?? q.a ?? q.A ?? "").trim(),
              String(q.optionB ?? q.option_b ?? q.b ?? q.B ?? "").trim(),
              String(q.optionC ?? q.option_c ?? q.c ?? q.C ?? "").trim(),
              String(q.optionD ?? q.option_d ?? q.d ?? q.D ?? "").trim(),
            ];
        const corr = normalizeAnswerLetterOrIndex(
          q.correctOption ?? q.correct ?? q.answer ?? q.ans,
        );
        if (!String(q.question || "").trim() || opts.some((o) => !o) || corr < 0) {
          skipped.push(`Item ${idx + 1}`);
          return;
        }
        mapped.push({
          id: String(q.id || `q-${Date.now()}-${idx + 1}`),
          question: String(q.question).trim(),
          options: opts,
          correctOption: corr,
          explanation: String(q.explanation || "").trim(),
        });
      });

      if (mapped.length === 0) {
        return {
          questions: [],
          skipped,
          error:
            "No valid questions found in JSON. Ensure each item has question, 4 options, and answer/correctOption (A-D or 0-3).",
        };
      }
      return { questions: mapped, skipped, error: "" };
    } catch (err) {
      return {
        questions: [],
        skipped: [],
        error: `Invalid JSON: ${err.message}`,
      };
    }
  }

  // 2. CSV (e.g. from Excel / Google Sheets: question,optionA,optionB,optionC,optionD,answer,explanation)
  const firstLine = trimmed.split(/\r?\n/, 1)[0] || "";
  if (
    firstLine.includes(",") &&
    (/question/i.test(firstLine) || firstLine.split(",").length >= 6)
  ) {
    const rows = parseCsvRows(trimmed);
    const hasHeader =
      rows.length > 0 && /question|option/i.test(rows[0][0] || "");
    const dataRows = hasHeader ? rows.slice(1) : rows;
    if (dataRows.length > 0 && dataRows[0].length >= 6) {
      const mapped = [];
      const skipped = [];
      dataRows.forEach((cols, idx) => {
        const [qText = "", optA = "", optB = "", optC = "", optD = "", ans = "", exp = ""] = cols;
        const corr = normalizeAnswerLetterOrIndex(ans);
        if (
          !qText.trim() ||
          !optA.trim() ||
          !optB.trim() ||
          !optC.trim() ||
          !optD.trim() ||
          corr < 0
        ) {
          skipped.push(`Row ${idx + (hasHeader ? 2 : 1)}`);
          return;
        }
        mapped.push({
          id: `q-${Date.now()}-${idx + 1}`,
          question: qText.trim(),
          options: [optA.trim(), optB.trim(), optC.trim(), optD.trim()],
          correctOption: corr,
          explanation: String(exp || "").trim(),
        });
      });

      if (mapped.length > 0) {
        return { questions: mapped, skipped, error: "" };
      }
    }
  }

  // 3. Numbered Plain Text (+ optional separate Answer Key block at bottom)
  let mainText = trimmed.replace(/\r\n/g, "\n");
  let bottomAnswerKeyMap = new Map();
  const keySectionMatch = mainText.match(
    /\n\s*(?:Answer\s*Key|Answers)\s*[:=-]?\s*\n([\s\S]+)$/i,
  );
  if (keySectionMatch) {
    bottomAnswerKeyMap = extractAnswerKeyMap(keySectionMatch[1]);
    mainText = mainText.slice(0, keySectionMatch.index);
  }

  const expandedLines = mainText
    .split("\n")
    .flatMap((raw) => splitInlineOptionsOnLine(raw.trim()));

  const blocks = [];
  let current = null;

  for (const line of expandedLines) {
    if (!line) {
      continue;
    }

    const qStart = line.match(/^(?:Q(?:uestion)?\s*)?(\d+)[.):-]\s*(.+)$/i);
    if (qStart && (!current || current.optionsCount === 4 || current.hasAnswer)) {
      if (current) {
        blocks.push(current);
      }
      current = {
        num: Number(qStart[1]),
        questionLines: [qStart[2].trim()],
        options: ["", "", "", ""],
        optionsCount: 0,
        answer: -1,
        hasAnswer: false,
        explanationLines: [],
        inExplanation: false,
      };
      continue;
    }

    if (!current) {
      current = {
        num: blocks.length + 1,
        questionLines: [line.replace(/^(?:Q(?:uestion)?\s*\d*[.):-]?\s*)/i, "").trim()],
        options: ["", "", "", ""],
        optionsCount: 0,
        answer: -1,
        hasAnswer: false,
        explanationLines: [],
        inExplanation: false,
      };
      continue;
    }

    const optMatch = line.match(/^\(?([A-Da-d])\)?[).:\s-]\s*(.+)$/);
    if (optMatch && !current.hasAnswer) {
      const idx = OPTION_LETTERS.indexOf(optMatch[1].toUpperCase());
      if (idx !== -1) {
        current.options[idx] = optMatch[2].trim();
        current.optionsCount = current.options.filter(Boolean).length;
        continue;
      }
    }

    const ansMatch = line.match(
      /^(?:Ans(?:wer)?|Correct(?:\s*(?:Answer|Option))?)\s*[:=-]\s*\(?([A-Da-d0-3])\)?(.*)$/i,
    );
    if (ansMatch) {
      current.answer = normalizeAnswerLetterOrIndex(ansMatch[1]);
      current.hasAnswer = true;
      current.inExplanation = false;
      continue;
    }

    const expMatch = line.match(/^(?:Explanation|Solution|Sol\.?)\s*[:=-]\s*(.+)$/i);
    if (expMatch) {
      current.explanationLines.push(expMatch[1].trim());
      current.inExplanation = true;
      continue;
    }

    if (current.inExplanation) {
      current.explanationLines.push(line);
    } else if (current.optionsCount === 0) {
      current.questionLines.push(line);
    }
  }

  if (current) {
    blocks.push(current);
  }

  const parsedQuestions = [];
  const skipped = [];

  blocks.forEach((b, idx) => {
    const qLabel = `Q${b.num || idx + 1}`;
    const qText = b.questionLines.join(" ").trim();
    const opts = b.options.map((o) => o.trim());
    let ans = b.answer;
    if (ans < 0 && bottomAnswerKeyMap.has(b.num || idx + 1)) {
      ans = bottomAnswerKeyMap.get(b.num || idx + 1);
    }

    if (!qText || opts.some((o) => !o) || ans < 0 || ans > 3) {
      skipped.push(qLabel);
      return;
    }
    parsedQuestions.push({
      id: `q-${Date.now()}-${idx + 1}`,
      question: qText,
      options: opts,
      correctOption: ans,
      explanation: b.explanationLines.join(" ").trim(),
    });
  });

  if (parsedQuestions.length === 0) {
    return {
      questions: [],
      skipped,
      error:
        "Could not parse questions. Paste numbered text (`1. Question`, `A) ... B) ... C) ... D) ...`, `Answer: B`), CSV rows, or a JSON array.",
    };
  }

  return { questions: parsedQuestions, skipped, error: "" };
}
