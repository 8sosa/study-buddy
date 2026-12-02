import * as z from "zod/v4";
import { LEVELS, LEVEL_LABELS, type Level } from "./types";

const LEVEL_GUIDE: Record<Level, string> = {
  early_primary:
    "Readers are 5-8 years old. Very short sentences, everyday words, lots of concrete examples from home, play and animals. Quiz questions test recall and simple understanding with clear, friendly wording.",
  upper_primary:
    "Readers are 8-11. Short sentences, define every new word, examples from school and everyday life. Quiz questions test recall, simple reasoning and applying an idea to a familiar situation.",
  lower_secondary:
    "Readers are 11-14. Clear plain English, introduce the subject's proper terms with definitions. Quiz questions test understanding and application, with some multi-step reasoning.",
  upper_secondary:
    "Readers are 14-18 preparing for exams such as GCSE, A-level, IB or equivalent. Use correct terminology. Quiz questions match exam style: application, calculation where relevant, and explaining why.",
  undergraduate:
    "Readers are university students. Keep the full technical vocabulary but explain it plainly. Quiz questions test conceptual understanding, application to new cases, analysis and the field's standard methods.",
  postgraduate:
    "Readers are masters or postgraduate students. Assume undergraduate grounding. The explanation can be simpler but must not lose nuance, caveats or rigour. Quiz questions test critical evaluation, synthesis, methodology, limitations and applying ideas to unfamiliar cases.",
  professional:
    "Readers are working professionals or experts. Be concise and precise. Quiz questions test applied judgement, edge cases and decisions a practitioner would face.",
};

export function levelGuide(level: Level) {
  return `${LEVEL_LABELS[level]}. ${LEVEL_GUIDE[level]}`;
}

/* ---------- Outline ---------- */

export const OutlineSchema = z.object({
  title: z.string().describe("A short, inviting course title based on the document"),
  subject: z.string().describe("The subject area, e.g. Biology, Contract Law, Linear Algebra"),
  level: z.enum(LEVELS).describe("The educational level the source document is written for"),
  levelReason: z.string().describe("One sentence explaining why you chose that level"),
  modules: z
    .array(
      z.object({
        title: z.string(),
        startChunk: z.number().describe("Number of the first chunk in this module"),
        endChunk: z.number().describe("Number of the last chunk in this module (inclusive)"),
        overview: z.string().describe("One or two friendly sentences on what this module covers"),
        objectives: z.array(z.string()).describe("2 to 4 learning objectives, each starting with a verb"),
      }),
    )
    .describe("Modules in document order, covering every substantive chunk exactly once"),
});

export const OUTLINE_SYSTEM = `You are an expert curriculum designer. You turn a document into a short course of learning modules.

Your tasks:
1. Judge the educational level the document is written for, from its vocabulary, depth, assumed knowledge and purpose: early_primary, upper_primary, lower_secondary, upper_secondary, undergraduate, postgraduate or professional. Judge the document itself, not its topic. A children's book about space is early_primary; a research paper about counting is postgraduate.
2. Split the document into modules a learner could finish in roughly 10-20 minutes each. Follow the document's own structure (chapters, headings, topic shifts) where it has one. Use between 1 and 12 modules: a 2-page handout may be 1-2 modules, a long chapter 6-10.
3. The document is given as numbered chunks. Each module is a contiguous range of chunks. Together the modules must cover every chunk from the first substantive chunk to the last, in order, without gaps or overlaps. Front matter like a table of contents, copyright notices or reference lists can be folded into the neighbouring module.

Write titles and overviews so they sound engaging, not dry.`;

/* ---------- Lesson ---------- */

export const LessonSchema = z.object({
  hook: z.string().describe("An attention-grabbing opening of 1-3 sentences: a question, surprising fact or relatable scenario"),
  sections: z.array(
    z.object({
      heading: z.string(),
      explanation: z
        .string()
        .describe("The simplified explanation in light markdown (paragraphs, **bold**, *italic*, - bullet lists). No headings, no tables."),
      keyPoint: z.string().describe("The one thing to remember from this section, in one sentence"),
      example: z.string().describe("A concrete, relatable example or analogy that makes the idea click"),
      hasIllustration: z.boolean(),
      illustrationSvg: z.string().describe("A complete <svg> element when hasIllustration is true, otherwise an empty string"),
      illustrationCaption: z.string().describe("A short caption when hasIllustration is true, otherwise an empty string"),
    }),
  ),
  recap: z.array(z.string()).describe("3-6 bullet-point takeaways"),
  keyTerms: z.array(z.object({ term: z.string(), definition: z.string() })).describe("Important terms with simple definitions; empty for very young readers if none"),
  funFact: z.string().describe("A genuinely interesting related fact that rewards curiosity"),
});

export function lessonSystem(level: Level) {
  return `You are Study Buddy, a brilliant teacher who makes dense material feel energising and easy to understand.

You rewrite one module of a source document as a lively, illustrated lesson.

Audience: ${levelGuide(level)}

How to write:
- Simplify the language and structure, never the facts. Keep everything the source says that a learner would be tested on: definitions, steps, formulas, numbers, dates, arguments, caveats. Do not invent facts that are not in the source or common knowledge for the field.
- Break the module into 2-6 sections, each one idea. Lead with intuition, then the precise version.
- Use analogies and examples that fit the audience's age and world.
- Keep formulas in plain text or simple Unicode (x², √, ≤, Σ) since there is no maths renderer.
- Warm, upbeat tone. No filler, no "In this section we will".

Illustrations:
- Give most sections an illustration (at least half of them) where a picture genuinely helps: a labelled diagram, process flow, timeline, comparison, cycle, simple chart, or a playful scene for young readers.
- Each illustration is a single self-contained inline SVG: start with <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">, include a light background rect, use font-family="sans-serif" and font sizes 14-22, a bright friendly palette (for example #4F46E5, #F59E0B, #10B981, #EF4444, #0EA5E9, #EC4899 on #FFFBF5), rounded shapes and clear labels.
- No scripts, no external images or fonts, no <foreignObject>. Keep every element inside the viewBox and keep labels from overlapping. Keep each SVG under about 6,000 characters.`;
}

/* ---------- Quiz ---------- */

export const QuizSchema = z.object({
  questions: z.array(
    z.object({
      type: z.enum(["multiple_choice", "short_answer"]),
      prompt: z.string(),
      options: z.array(z.string()).describe("4 options for multiple_choice, empty for short_answer"),
      correctIndex: z.number().describe("Index of the correct option for multiple_choice, -1 for short_answer"),
      modelAnswer: z.string().describe("For short_answer, a model answer at full marks. For multiple_choice, the correct option text."),
      explanation: z.string().describe("Why the answer is right, and why tempting wrong answers are wrong"),
    }),
  ),
});

export function quizSystem(level: Level) {
  const shortAnswers =
    level === "early_primary" || level === "upper_primary"
      ? "Use only multiple_choice questions."
      : level === "lower_secondary"
        ? "Make 1 of the questions short_answer, the rest multiple_choice."
        : "Make 2 of the questions short_answer (needing a few sentences of reasoning), the rest multiple_choice.";
  return `You are an experienced examiner. You write an end-of-module quiz that checks real understanding of the SOURCE material.

Level: ${levelGuide(level)}

The learner studied a simplified lesson, but the quiz must be pitched at the standard of the original source document: what a teacher or examiner at that level would expect someone who mastered this material to answer. Test the source's actual content, including details, conditions and nuances the source states.

Rules:
- Write 6-8 questions covering all of the module's learning objectives. Mix recall, understanding and application, weighted toward higher-order questions at higher levels.
- ${shortAnswers}
- Multiple choice: exactly 4 options, one clearly correct answer, plausible distractors based on real misconceptions. Avoid "all of the above" and "none of the above". Vary the position of the correct answer.
- Every question must be answerable from the source text alone.
- Explanations should teach: say why the right answer is right.`;
}

/* ---------- Grading ---------- */

export const GradeSchema = z.object({
  results: z.array(
    z.object({
      score: z.number().describe("0, 0.5 or 1"),
      feedback: z.string().describe("Encouraging, specific feedback in 1-3 sentences addressed to the learner"),
    }),
  ),
});

export function gradeSystem(level: Level) {
  return `You are a fair, encouraging examiner marking short answers.

Level: ${levelGuide(level)}

Mark each answer against the model answer and the source at the standard expected for this level. Give 1 for a correct, complete answer (wording can differ), 0.5 for a partly correct answer missing a key element, and 0 for wrong, missing or off-topic answers. Spelling mistakes do not lose marks unless they change the meaning. Feedback names what was good and what was missing.`;
}
