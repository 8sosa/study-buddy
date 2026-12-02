import { NextResponse } from "next/server";
import * as z from "zod/v4";
import { DEMO_MODE, structured } from "@/lib/claude";
import { LessonSchema, lessonSystem } from "@/lib/prompts";
import { demoLesson } from "@/lib/demo";
import { errorResponse, sanitiseSvg } from "@/lib/api";
import { LEVELS, type Lesson } from "@/lib/types";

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
});

export async function POST(req: Request) {
  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
    const { courseTitle, level, module } = parsed.data;

    if (DEMO_MODE) return NextResponse.json({ lesson: demoLesson(module.sourceText) });

    const out = await structured({
      schema: LessonSchema,
      system: lessonSystem(level),
      effort: "medium",
      maxTokens: 48000,
      content: [
        {
          type: "text",
          text: `Course: ${courseTitle}\nModule: ${module.title}\nLearning objectives:\n${module.objectives.map((o) => `- ${o}`).join("\n")}\n\n<source>\n${module.sourceText}\n</source>\n\nWrite the illustrated lesson for this module.`,
        },
      ],
    });

    const lesson: Lesson = {
      hook: out.hook,
      recap: out.recap,
      keyTerms: out.keyTerms,
      funFact: out.funFact,
      sections: out.sections.map((s) => {
        const svg = s.hasIllustration ? sanitiseSvg(s.illustrationSvg) : null;
        return {
          heading: s.heading,
          explanation: s.explanation,
          keyPoint: s.keyPoint,
          example: s.example,
          illustration: svg ? { svg, caption: s.illustrationCaption } : null,
        };
      }),
    };
    return NextResponse.json({ lesson });
  } catch (err) {
    return errorResponse(err);
  }
}
