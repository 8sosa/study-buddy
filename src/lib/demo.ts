// Canned responses used when no ANTHROPIC_API_KEY is set, so the whole flow can be tried offline.
import type { Lesson, Quiz } from "./types";

const DEMO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" rx="24" fill="#FFFBF5"/><circle cx="160" cy="180" r="80" fill="#4F46E5"/><text x="160" y="187" font-family="sans-serif" font-size="20" fill="#fff" text-anchor="middle">Big idea</text><path d="M250 180 H390" stroke="#F59E0B" stroke-width="8" stroke-linecap="round"/><path d="M380 165 L400 180 L380 195" fill="none" stroke="#F59E0B" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><rect x="420" y="120" width="160" height="120" rx="20" fill="#10B981"/><text x="500" y="187" font-family="sans-serif" font-size="20" fill="#fff" text-anchor="middle">Example</text><text x="320" y="320" font-family="sans-serif" font-size="16" fill="#334155" text-anchor="middle">Demo illustration (add an API key for real ones)</text></svg>`;

function sentences(text: string) {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 40 && s.length < 260);
}

export function demoOutline(chunks: string[]) {
  const n = Math.min(3, chunks.length);
  const per = Math.ceil(chunks.length / n);
  const modules = Array.from({ length: n }, (_, i) => ({
    title: `Part ${i + 1}`,
    startChunk: i * per + 1,
    endChunk: Math.min(chunks.length, (i + 1) * per),
    overview: "Demo mode: add an ANTHROPIC_API_KEY to get real module titles and overviews.",
    objectives: ["Read the key ideas in this part", "Answer questions about them"],
  }));
  return {
    title: "Demo course",
    subject: "General",
    level: "upper_secondary" as const,
    levelReason: "Demo mode does not analyse the document.",
    modules,
  };
}

export function demoLesson(source: string): Lesson {
  const s = sentences(source);
  const parts = [s.slice(0, 3), s.slice(3, 6), s.slice(6, 9)].filter((p) => p.length);
  return {
    hook: "Demo mode is on, so this lesson just quotes your document. Add an API key to get the real energised version!",
    sections: (parts.length ? parts : [[source.slice(0, 400)]]).map((p, i) => ({
      heading: `Key idea ${i + 1}`,
      explanation: p.join(" "),
      keyPoint: p[0] ?? "",
      example: "Real examples and analogies appear once an API key is configured.",
      illustration: i % 2 === 0 ? { svg: DEMO_SVG, caption: "A sample illustration" } : null,
    })),
    recap: s.slice(0, 3),
    keyTerms: [{ term: "Demo mode", definition: "The app runs without AI and shows placeholder content." }],
    funFact: "Study Buddy writes a fresh quiz every time you retry a module.",
  };
}

export function demoQuiz(source: string): Quiz {
  const s = sentences(source).slice(0, 4);
  return {
    questions: s.map((sent, i) => {
      const words = sent.split(" ");
      const idx = Math.min(words.length - 1, 3 + i);
      const answer = words[idx].replace(/[^\w-]/g, "") || "this";
      const options = [answer, "banana", "orbit", "seventeen"];
      return {
        type: "multiple_choice" as const,
        prompt: `Fill the gap: "${words.map((w, j) => (j === idx ? "_____" : w)).join(" ")}"`,
        options,
        correctIndex: 0,
        modelAnswer: answer,
        explanation: "Demo question generated from your text.",
      };
    }),
  };
}
