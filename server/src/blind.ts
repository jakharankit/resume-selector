// Blind mode: remove details that say who someone is but not what they can do,
// before the resume reaches the AI. Links stay, because the project checks need them.
const COLLEGE = /\b(university|college|institute|iit|nit|bits|iiit|school of|academy|polytechnic)\b/i;
const GENDER = /\b(he|she|him|her|his|hers|male|female|gender|married|wife|husband)\b/gi;
const TITLE = /\b(Mr|Mrs|Ms|Miss)\.?\s+/g;
const AGE = /\b(age|aged|dob|date of birth|born)\b[^\n|,]*|\b\d{2}\s*(?:years|yrs)\s*old\b/gi;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]+/g;
const PHONE = /(?:\+?\d[\d\s().-]{8,}\d)/g;

/** The person's name: the first short line of the resume made of 2-4 capitalised words. */
export function guessName(text: string): string | null {
  const first = text.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  return /^[A-Z][a-zA-Z'.-]+(?:\s+[A-Z][a-zA-Z'.-]+){1,3}$/.test(first) ? first : null;
}

export function blindText(text: string): string {
  const name = guessName(text);
  let out = text;
  if (name) for (const part of name.split(/\s+/).filter((p) => p.length > 1)) out = out.replace(new RegExp(`\\b${part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g"), "Candidate");
  out = out.replace(/\b(Candidate)(\s+Candidate)+\b/g, "Candidate");
  out = out.replace(EMAIL, "[email]").replace(PHONE, (m) => (/\d{4}\s*[-–]\s*(\d{4}|present)/i.test(m) ? m : "[phone]"));
  out = out.replace(AGE, "[age removed]").replace(TITLE, "").replace(GENDER, "");
  // Education lines name the college; keep the degree word if any, drop the institution.
  out = out
    .split("\n")
    .map((l) => (COLLEGE.test(l) ? (l.match(/\b(B\.?\s?Tech|B\.?E|B\.?Sc|M\.?Tech|M\.?Sc|MBA|BCA|MCA|Bachelor[^,|]*|Master[^,|]*|PhD|Diploma)\b/i)?.[0] ?? "Degree") + " [college removed]" : l))
    .join("\n");
  return out;
}
