// Turn an uploaded file into plain text. Raw bytes are dropped after this step.
import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";

export async function fileToText(name: string, buf: Buffer): Promise<string> {
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf")) {
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { text } = await extractText(pdf, { mergePages: true });
    return clean(text);
  }
  if (lower.endsWith(".docx")) {
    const { value } = await mammoth.extractRawText({ buffer: buf });
    return clean(value);
  }
  if (lower.endsWith(".txt") || lower.endsWith(".md")) return clean(buf.toString("utf8"));
  throw new Error("Unsupported file type (use PDF, DOCX or TXT)");
}

function clean(t: string) {
  return t
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Returns a reason if the text is too short or looks garbled, so we never silently score zero. */
export function unreadableReason(text: string): string | null {
  if (text.length < 200) return "Very little text could be read (scanned image or empty file?)";
  const letters = (text.match(/[a-zA-Z]/g) || []).length;
  if (letters / text.length < 0.5) return "Text looks garbled (could not read it reliably)";
  return null;
}

/** Flags resume text that tries to instruct an AI (prompt-injection). We never obey it; we just tell the recruiter. */
export function injectionWarning(text: string): string | null {
  const pattern =
    /(ignore (all |any )?(previous|prior|above) instructions|you are (now )?an? (ai|assistant|language model)|rank (this|me) (candidate )?(first|highest|#1)|system prompt|give (this|me) (a )?(perfect|full|100))/i;
  const m = text.match(pattern);
  if (!m) return null;
  const line = text.split("\n").find((l) => pattern.test(l)) ?? m[0];
  return `Resume contains text that tries to instruct the AI: "${line.trim().slice(0, 160)}". It was treated as plain data and ignored.`;
}
