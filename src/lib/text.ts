// Text helpers shared by the browser (extraction) and the server (chunking).

// Vercel caps request bodies at 4.5 MB, so uploads are read in the browser and only text is sent.
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
// Scanned PDFs have to be sent whole for the AI to read, so they must fit under that cap.
export const MAX_SCANNED_PDF_BYTES = 4 * 1024 * 1024;
// ~350k tokens of text: well inside the model's context and under the request size cap.
export const MAX_TEXT_CHARS = 1_200_000;
export const MIN_TEXT_CHARS = 80;

export function normalise(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Split text into numbered chunks of roughly paragraph size so the model can point at
 * module boundaries by number instead of copying text back.
 */
export function chunkText(text: string): string[] {
  const paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const target = Math.max(400, Math.ceil(text.length / 1500));
  const pack = (parts: string[], sep: string) => {
    const out: string[] = [];
    let cur = "";
    for (const p of parts) {
      if (cur && cur.length + p.length > target) {
        out.push(cur);
        cur = p;
      } else cur = cur ? `${cur}${sep}${p}` : p;
    }
    if (cur) out.push(cur);
    return out;
  };
  const chunks = pack(paras, "\n\n");
  // A document with no blank lines (common in PDFs) is one giant paragraph: split on lines.
  if (chunks.length === 1 && chunks[0].length > target * 2) return pack(chunks[0].split("\n"), "\n");
  return chunks;
}
