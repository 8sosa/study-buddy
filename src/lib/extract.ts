import mammoth from "mammoth";
import { extractText } from "unpdf";
import { DEMO_MODE, transcribePdf } from "./claude";

export const MAX_FILE_BYTES = 30 * 1024 * 1024;
// ~600k tokens of text: well inside the model's 1M context with room for instructions.
export const MAX_TEXT_CHARS = 2_000_000;

export class ExtractError extends Error {}

function normalise(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractDocumentText(file: File): Promise<string> {
  if (file.size > MAX_FILE_BYTES) throw new ExtractError("That file is over 30 MB. Try a smaller one.");
  const name = file.name.toLowerCase();
  const buf = Buffer.from(await file.arrayBuffer());

  let text: string;
  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const { text: pages } = await extractText(new Uint8Array(buf), { mergePages: false });
    text = pages.join("\n\n");
    // Scanned PDFs have no text layer; let Claude read the page images instead.
    if (normalise(text).length < 200 && !DEMO_MODE) {
      if (buf.length > 30 * 1024 * 1024) throw new ExtractError("This scanned PDF is too large to read.");
      text = await transcribePdf(buf);
    }
  } else if (name.endsWith(".docx")) {
    const res = await mammoth.extractRawText({ buffer: buf });
    text = res.value;
  } else if (name.endsWith(".txt") || name.endsWith(".md")) {
    text = buf.toString("utf8");
  } else if (name.endsWith(".doc")) {
    throw new ExtractError("Old .doc files aren't supported. Save it as .docx or PDF and try again.");
  } else {
    throw new ExtractError("Please upload a PDF, DOCX, TXT or MD file.");
  }

  text = normalise(text);
  if (text.length < 80) throw new ExtractError("We couldn't find enough readable text in that file.");
  if (text.length > MAX_TEXT_CHARS) {
    throw new ExtractError("That document is too long for one course. Split it into smaller parts and upload each one.");
  }
  return text;
}

/**
 * Split text into numbered chunks of roughly paragraph size so the model can point at
 * module boundaries by number instead of copying text back.
 */
export function chunkText(text: string): string[] {
  const paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  // Keep the chunk count manageable for very long documents.
  const target = Math.max(400, Math.ceil(text.length / 1500));
  const chunks: string[] = [];
  let cur = "";
  for (const p of paras) {
    if (cur && cur.length + p.length > target) {
      chunks.push(cur);
      cur = p;
    } else {
      cur = cur ? `${cur}\n\n${p}` : p;
    }
  }
  if (cur) chunks.push(cur);
  // A document with no blank lines (common in PDFs) is one giant paragraph: split on lines.
  if (chunks.length === 1 && chunks[0].length > target * 2) {
    const lines = chunks[0].split("\n");
    const out: string[] = [];
    let c = "";
    for (const l of lines) {
      if (c && c.length + l.length > target) {
        out.push(c);
        c = l;
      } else c = c ? `${c}\n${l}` : l;
    }
    if (c) out.push(c);
    return out;
  }
  return chunks;
}
