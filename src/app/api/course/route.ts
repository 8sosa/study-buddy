import { NextResponse } from "next/server";
import { DEMO_MODE, structured } from "@/lib/claude";
import { checkText, ExtractError, transcribeScannedPdf } from "@/lib/extract";
import { chunkText } from "@/lib/text";
import { OUTLINE_SYSTEM, OutlineSchema } from "@/lib/prompts";
import { demoOutline } from "@/lib/demo";
import { errorResponse } from "@/lib/api";
import type { Course, ModuleOutline } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(req: Request) {
  try {
    // Normally the browser extracts the text and sends JSON. Scanned PDFs arrive as a file.
    let text: string;
    let fileName: string;
    if (req.headers.get("content-type")?.includes("application/json")) {
      const body = (await req.json()) as { fileName?: unknown; text?: unknown };
      if (typeof body.text !== "string" || typeof body.fileName !== "string") throw new ExtractError("Bad request.");
      fileName = body.fileName.slice(0, 200);
      text = checkText(body.text);
    } else {
      const file = (await req.formData()).get("file");
      if (!(file instanceof File)) throw new ExtractError("No file was uploaded.");
      fileName = file.name.slice(0, 200);
      text = await transcribeScannedPdf(file);
    }
    const chunks = chunkText(text);
    const numbered = chunks.map((c, i) => `<chunk n="${i + 1}">\n${c}\n</chunk>`).join("\n");

    const outline = DEMO_MODE
      ? demoOutline(chunks)
      : await structured({
          schema: OutlineSchema,
          system: OUTLINE_SYSTEM,
          effort: "medium",
          maxTokens: 8000,
          content: [
            {
              type: "text",
              text: `Document file name: ${fileName}\nThe document has ${chunks.length} chunks.\n\n<document>\n${numbered}\n</document>\n\nDesign the course outline.`,
            },
          ],
        });

    const modules = assignChunks(outline.modules, chunks);
    if (!modules.length) throw new ExtractError("We couldn't split that document into modules.");

    const course: Course = {
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      fileName,
      title: outline.title,
      subject: outline.subject,
      level: outline.level,
      levelReason: outline.levelReason,
      modules,
    };
    return NextResponse.json({ course, demo: DEMO_MODE });
  } catch (err) {
    return errorResponse(err);
  }
}

/** Turn the model's chunk ranges into contiguous, gap-free modules that cover the whole document. */
function assignChunks(
  raw: { title: string; startChunk: number; endChunk: number; overview: string; objectives: string[] }[],
  chunks: string[],
): ModuleOutline[] {
  const n = chunks.length;
  const sorted = raw
    .map((m) => ({ ...m, startChunk: clamp(m.startChunk, 1, n) }))
    .sort((a, b) => a.startChunk - b.startChunk)
    .filter((m, i, arr) => i === 0 || m.startChunk > arr[i - 1].startChunk);
  if (!sorted.length) return [];
  sorted[0].startChunk = 1;
  return sorted.map((m, i) => {
    const end = i + 1 < sorted.length ? sorted[i + 1].startChunk - 1 : n;
    return {
      title: m.title,
      overview: m.overview,
      objectives: m.objectives,
      sourceText: chunks.slice(m.startChunk - 1, end).join("\n\n"),
    };
  });
}

function clamp(x: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, Math.round(x)));
}
