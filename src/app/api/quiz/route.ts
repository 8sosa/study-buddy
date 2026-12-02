import { NextResponse } from "next/server";
import * as z from "zod/v4";
import { DEMO_MODE, structured } from "@/lib/claude";
import { QuizSchema, quizSystem } from "@/lib/prompts";
import { demoQuiz } from "@/lib/demo";
import { errorResponse } from "@/lib/api";
import { LEVELS, type Quiz } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

const Body = z.object({
  courseTitle: z.string(),
  level: z.enum(LEVELS),
  module: z.object({
    title: z.string(),
    objectives: z.array(z.string()),
    sourceText: z.string().max(2_000_000),
  }),
  previousQuestions: z.array(z.string()).max(100).optional(),
});

export async function POST(req: Request) {
  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
    const { courseTitle, level, module, previousQuestions } = parsed.data;

    if (DEMO_MODE) return NextResponse.json({ quiz: demoQuiz(module.sourceText) });

    const avoid = previousQuestions?.length
      ? `\n\nThe learner has already seen these questions. Write new ones that test the same objectives from different angles:\n${previousQuestions.map((q) => `- ${q}`).join("\n")}`
      : "";

    const out = await structured({
      schema: QuizSchema,
      system: quizSystem(level),
      effort: "high",
      maxTokens: 16000,
      content: [
        {
          type: "text",
          text: `Course: ${courseTitle}\nModule: ${module.title}\nLearning objectives:\n${module.objectives.map((o) => `- ${o}`).join("\n")}\n\n<source>\n${module.sourceText}\n</source>${avoid}\n\nWrite the end-of-module quiz.`,
        },
      ],
    });

    // Drop malformed multiple-choice items rather than show a broken question.
    const quiz: Quiz = {
      questions: out.questions.filter(
        (q) =>
          q.type === "short_answer" ||
          (q.options.length >= 2 && Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < q.options.length),
      ),
    };
    return NextResponse.json({ quiz });
  } catch (err) {
    return errorResponse(err);
  }
}
