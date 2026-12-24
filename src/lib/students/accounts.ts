/** Address domain of accounts issued by a teacher. It can never receive mail. */
export const STUDENT_EMAIL_DOMAIN = 'students.vrass.invalid'

export const MAX_STUDENTS_PER_REQUEST = 40

/** One alias per line; blank lines are ignored and long names are cut. */
export function parseAliases(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim().slice(0, 40))
    .filter(Boolean)
}

/** True when the request comes from a page of this site. */
export function isSameOrigin(headers: Headers): boolean {
  const origin = headers.get('origin')
  if (!origin) return false
  try {
    return new URL(origin).host === headers.get('host')
  } catch {
    return false
  }
}
