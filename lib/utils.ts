export { cn } from "cn"

/** Parse a JSON string array stored in SQLite; never throws. */
export function parseList(s: string | null | undefined): string[] {
  if (!s) return []
  try {
    const v = JSON.parse(s)
    return Array.isArray(v) ? v.map(String) : []
  } catch {
    return []
  }
}

export const MODE_LABEL: Record<string, string> = { mcq: "Multiple choice", qa: "Q & A", mixed: "Mixed" }
