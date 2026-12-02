import { DEMO_MODE, transcribePdf } from "./claude";
import { MAX_SCANNED_PDF_BYTES, MAX_TEXT_CHARS, MIN_TEXT_CHARS, normalise } from "./text";

export class ExtractError extends Error {}

export function checkText(raw: string): string {
  const text = normalise(raw);
  if (text.length < MIN_TEXT_CHARS) throw new ExtractError("We couldn't find enough readable text in that file.");
  if (text.length > MAX_TEXT_CHARS) {
    throw new ExtractError("That document is too long for one course. Split it into smaller parts and upload each one.");
  }
  return text;
}

/** For scanned PDFs with no text layer: the browser sends the file and Claude reads the pages. */
export async function transcribeScannedPdf(file: File): Promise<string> {
  if (file.size > MAX_SCANNED_PDF_BYTES) {
    throw new ExtractError("This looks like a scanned PDF and it's over 4 MB. Try a smaller file or one with selectable text.");
  }
  if (DEMO_MODE) throw new ExtractError("Scanned PDFs need an API key to read. This one has no selectable text.");
  return checkText(await transcribePdf(Buffer.from(await file.arrayBuffer())));
}
