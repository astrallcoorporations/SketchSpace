/** Reads a table from Google Sheets, a CSV file or pasted cells. Everything stays in this browser. */
import { driveKind, parseDriveLink } from './drive'

export const MAX_ROWS = 2000

export function parseTable(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '')
  const firstLine = source.slice(0, source.search(/[\r\n]|$/))
  const count = (c: string) => firstLine.split(c).length - 1
  const separator = count('\t') > 0 ? '\t' : count(';') > count(',') ? ';' : ','

  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const endRow = () => {
    row.push(cell.trim())
    if (row.some(Boolean)) rows.push(row)
    row = []
    cell = ''
  }
  for (let i = 0; i < source.length && rows.length < MAX_ROWS; i++) {
    const c = source[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (source[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = false
    } else if (c === '"' && cell.trim() === '') {
      quoted = true
      cell = ''
    } else if (c === separator) {
      row.push(cell.trim())
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && source[i + 1] === '\n') i++
      endRow()
    } else cell += c
  }
  if (rows.length < MAX_ROWS) endRow()
  return rows
}

const EMAIL = /[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi

export function findEmails(rows: string[][]): string[] {
  const found = new Map<string, string>()
  for (const row of rows) {
    for (const cell of row) for (const email of cell.match(EMAIL) ?? []) if (!found.has(email.toLowerCase())) found.set(email.toLowerCase(), email)
  }
  return [...found.values()]
}

export async function readGoogleSheet(link: string): Promise<string[][]> {
  const parsed = parseDriveLink(link)
  if (!parsed || driveKind(parsed.mime_type) !== 'sheet') {
    throw new Error('That is not a Google Sheets link. Copy it from the address bar of your sheet.')
  }
  const url = new URL(`https://docs.google.com/spreadsheets/d/${parsed.file_id}/gviz/tq`)
  url.searchParams.set('tqx', 'out:csv')
  // Without this, Google guesses column types and blanks out cells that do not match.
  url.searchParams.set('headers', '0')
  const tab = parsed.url.match(/[#?&]gid=(\d+)/)?.[1]
  if (tab) url.searchParams.set('gid', tab)

  const response = await fetch(url, { credentials: 'omit' }).catch(() => null)
  if (!response?.ok || !response.headers.get('content-type')?.includes('csv')) {
    throw new Error('Google would not share that sheet. Set it to "Anyone with the link", or paste the cells below.')
  }
  return parseTable(await response.text())
}
