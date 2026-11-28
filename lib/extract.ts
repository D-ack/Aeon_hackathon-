import "server-only";

/** Turn an uploaded file into plain text. PDFs via pdf-parse, Word via mammoth. */
export async function extractText(buf: Buffer, mimeType: string, filename: string): Promise<string> {
  const name = filename.toLowerCase();
  if (mimeType === "application/pdf" || name.endsWith(".pdf")) {
    // import the lib file directly: pdf-parse's index runs a debug test on import
    const pdfParse = (await import("pdf-parse/lib/pdf-parse.js")).default;
    const out = await pdfParse(buf);
    return clean(out.text);
  }
  if (
    name.endsWith(".docx") ||
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const mammoth = await import("mammoth");
    const out = await mammoth.extractRawText({ buffer: buf });
    return clean(out.value);
  }
  if (mimeType.startsWith("text/") || name.endsWith(".txt") || name.endsWith(".md")) {
    return clean(buf.toString("utf8"));
  }
  throw new Error("Unsupported file type. Upload PDF, Word (.docx) or text.");
}

function clean(t: string) {
  return t.replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
