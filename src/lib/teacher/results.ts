export type MissionResult = {
  studentId: string
  regionId: string
  level: number
  completed: boolean
  attempts: number
  firstScore: number | null
  bestScore: number | null
  total: number | null
  quizTries: number
  reflection: string | null
  lastActivity: string | null
}

export function findResult(
  results: MissionResult[],
  studentId: string,
  regionId: string,
  level: number
): MissionResult | undefined {
  return results.find(
    (r) => r.studentId === studentId && r.regionId === regionId && r.level === level
  )
}

/** Totals for one mission. The average uses each student's first quiz. */
export function summarize(results: MissionResult[], studentIds: string[], regionId: string, level: number) {
  const own = studentIds.flatMap((id) => findResult(results, id, regionId, level) ?? [])
  const scored = own.filter((r) => r.firstScore !== null && r.total)
  return {
    completed: own.filter((r) => r.completed).length,
    quizzed: scored.length,
    averagePercent: scored.length
      ? Math.round(scored.reduce((sum, r) => sum + r.firstScore! / r.total!, 0) / scored.length * 100)
      : null,
  }
}

/**
 * One cell of a semicolon separated file. Spreadsheets run cells that start
 * with these characters as formulas, and students write the reflections.
 */
function cell(value: string | number | null): string {
  let text = value === null ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** Semicolons suit spreadsheets set to Indonesian; the mark tells Excel it is UTF-8. */
export function toCsv(rows: (string | number | null)[][]): string {
  return `\uFEFF${rows.map((row) => row.map(cell).join(';')).join('\r\n')}\r\n`
}
