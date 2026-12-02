"use client";
import { MAX_FILE_BYTES, MIN_TEXT_CHARS, normalise } from "./text";

export type Extracted = { kind: "text"; text: string } | { kind: "scanned-pdf" };

/** Read a document's text in the browser so large files never have to be uploaded. */
export async function extractInBrowser(file: File): Promise<Extracted> {
  if (file.size > MAX_FILE_BYTES) throw new Error("That file is over 50 MB. Try a smaller one.");
  const name = file.name.toLowerCase();
  const buf = await file.arrayBuffer();

  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await extractText(pdf, { mergePages: false });
    const joined = normalise(text.join("\n\n"));
    return joined.length < MIN_TEXT_CHARS * 2 ? { kind: "scanned-pdf" } : { kind: "text", text: joined };
  }
  if (name.endsWith(".docx")) {
    const mammoth = (await import("mammoth")).default;
    const res = await mammoth.extractRawText({ arrayBuffer: buf });
    return { kind: "text", text: res.value };
  }
  if (name.endsWith(".txt") || name.endsWith(".md")) return { kind: "text", text: new TextDecoder().decode(buf) };
  if (name.endsWith(".doc")) throw new Error("Old .doc files aren't supported. Save it as .docx or PDF and try again.");
  throw new Error("Please upload a PDF, DOCX, TXT or MD file.");
}
