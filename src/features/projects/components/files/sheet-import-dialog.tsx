import { useEffect, useMemo, useState } from 'react'
import { Copy, Loader2, Mail } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { findEmails, parseTable, readGoogleSheet } from '@/features/projects/sheet-import'

const MAX_TASKS = 200
// Mail apps cut off very long links.
const MAX_MAILTO = 1900

type Props = {
  open: boolean
  initialLink: string
  projectName: string
  onClose: () => void
  /** Adds one task. Resolves to false when it could not be saved. */
  onAddTask: (title: string) => Promise<boolean>
}

export function SheetImportDialog({ open, initialLink, projectName, onClose, onAddTask }: Props) {
  const [link, setLink] = useState('')
  const [pasted, setPasted] = useState('')
  const [rows, setRows] = useState<string[][] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  const [headings, setHeadings] = useState(true)
  const [column, setColumn] = useState(0)
  const [added, setAdded] = useState<number | null>(null)
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set())

  useEffect(() => {
    if (!open) return
    setLink(initialLink)
    setPasted('')
    setRows(null)
    setError(null)
    setHeadings(true)
    setColumn(0)
    setSkipped(new Set())
  }, [open, initialLink])

  function show(table: string[][]) {
    if (table.length === 0) {
      setError('That table is empty.')
      return
    }
    setHeadings(table.length > 1)
    setRows(table)
    setError(null)
  }

  async function readLink() {
    setReading(true)
    setError(null)
    try {
      show(await readGoogleSheet(link))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read that sheet.')
    } finally {
      setReading(false)
    }
  }

  const width = useMemo(() => (rows ?? []).reduce((max, r) => Math.max(max, r.length), 0), [rows])
  const titles = useMemo(
    () => (rows ?? []).slice(headings ? 1 : 0).map((r) => (r[column] ?? '').slice(0, 200)).filter(Boolean),
    [rows, headings, column],
  )
  const emails = useMemo(() => findEmails(rows ?? []), [rows])
  const chosen = emails.filter((e) => !skipped.has(e))
  const ready = titles.slice(0, MAX_TASKS)

  async function addTasks() {
    setAdded(0)
    let done = 0
    for (const title of ready) {
      if (!(await onAddTask(title))) break
      done++
      setAdded(done)
    }
    setAdded(null)
    if (done === ready.length) {
      toast.success(`Added ${done} task${done === 1 ? '' : 's'} to To do.`)
      onClose()
    } else setError(`Stopped after ${done} of ${ready.length} tasks. The rest were not added.`)
  }

  async function copyEmails() {
    try {
      await navigator.clipboard.writeText(chosen.join(', '))
      toast.success(`Copied ${chosen.length} email${chosen.length === 1 ? '' : 's'}.`)
    } catch {
      toast.error('Your browser blocked copying.')
    }
  }

  const mailto = `mailto:?bcc=${chosen.map(encodeURIComponent).join(',')}&subject=${encodeURIComponent(
    `Join me on ${projectName}`,
  )}&body=${encodeURIComponent(
    `I am planning ${projectName} on SketchSpace. Make an account here and send me your username, and I will add you:\n\n${window.location.origin}/signup`,
  )}`

  return (
    <Dialog open={open} onOpenChange={(next) => !next && added === null && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Import a sheet</DialogTitle>
          <DialogDescription>Turn rows into tasks, or pull out every email address. It is read on this device only.</DialogDescription>
        </DialogHeader>

        {!rows ? (
          <div className="min-w-0 space-y-5">
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault()
                void readLink()
              }}
            >
              <Label htmlFor="sheet-link">Google Sheets link</Label>
              <div className="flex gap-2">
                <Input id="sheet-link" type="url" value={link} placeholder="https://docs.google.com/spreadsheets/…" onChange={(e) => setLink(e.target.value)} />
                <Button type="submit" variant="brand" disabled={reading || !link.trim()}>
                  {reading && <Loader2 className="animate-spin" aria-hidden="true" />} Read
                </Button>
              </div>
            </form>
            <div className="space-y-2">
              <Label htmlFor="sheet-cells">Or paste cells</Label>
              <Textarea id="sheet-cells" rows={5} value={pasted} placeholder="Copy cells from any spreadsheet and paste them here" onChange={(e) => setPasted(e.target.value)} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Input
                  type="file"
                  accept=".csv,.tsv,.txt,text/csv"
                  aria-label="Choose a CSV file"
                  className="w-auto max-w-full"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file && file.size > 5 * 1024 * 1024) setError('That file is over 5 MB.')
                    else if (file) void file.text().then((text) => show(parseTable(text)))
                  }}
                />
                <Button variant="secondary" disabled={!pasted.trim()} onClick={() => show(parseTable(pasted))}>
                  Use cells
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <Tabs defaultValue="tasks" className="min-w-0">
            <TabsList aria-label="What to take from the sheet">
              <TabsTrigger value="tasks">
                Tasks <span className="font-code text-xs">{titles.length}</span>
              </TabsTrigger>
              <TabsTrigger value="emails">
                Emails <span className="font-code text-xs">{emails.length}</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="tasks" className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                <Select value={String(column)} onValueChange={(v) => setColumn(Number(v))}>
                  <SelectTrigger aria-label="Column with the task names" className="max-w-full min-w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: width }, (_, i) => (
                      <SelectItem key={i} value={String(i)}>
                        {(headings && rows[0][i]) || `Column ${i + 1}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Label className="flex items-center gap-2.5">
                  <Checkbox checked={headings} onCheckedChange={(v) => setHeadings(v === true)} /> First row is headings
                </Label>
              </div>
              <ul className="max-h-64 divide-y-2 divide-border overflow-y-auto rounded-md border-2 border-border">
                {ready.map((title, i) => (
                  <li key={i} className="truncate px-3 py-2 text-sm">
                    {title}
                  </li>
                ))}
                {ready.length === 0 && <li className="px-3 py-6 text-center text-muted-foreground">Nothing in this column.</li>}
              </ul>
              {titles.length > MAX_TASKS && <p className="text-muted-foreground">Only the first {MAX_TASKS} rows are added.</p>}
              <div className="flex justify-end gap-2">
                <Button variant="ghost" disabled={added !== null} onClick={() => setRows(null)}>
                  Back
                </Button>
                <Button variant="brand" disabled={ready.length === 0 || added !== null} onClick={() => void addTasks()}>
                  {added === null ? `Add ${ready.length} task${ready.length === 1 ? '' : 's'}` : `Added ${added} of ${ready.length}`}
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="emails" className="mt-4 space-y-4">
              <ul className="max-h-64 divide-y-2 divide-border overflow-y-auto rounded-md border-2 border-border">
                {emails.map((email) => (
                  <li key={email}>
                    <Label className="flex items-center gap-3 px-3 py-2 font-normal">
                      <Checkbox
                        checked={!skipped.has(email)}
                        onCheckedChange={(v) =>
                          setSkipped((prev) => {
                            const next = new Set(prev)
                            if (v === true) next.delete(email)
                            else next.add(email)
                            return next
                          })
                        }
                      />
                      <span className="min-w-0 truncate">{email}</span>
                    </Label>
                  </li>
                ))}
                {emails.length === 0 && <li className="px-3 py-6 text-center text-muted-foreground">No email addresses in this sheet.</li>}
              </ul>
              {emails.length > 0 && (
                <p className="text-muted-foreground">
                  {mailto.length > MAX_MAILTO
                    ? 'Too many for one email link. Copy them into the Bcc line instead.'
                    : 'Invite opens a draft in your own mail app. Nothing is sent until you send it.'}
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="ghost" onClick={() => setRows(null)}>
                  Back
                </Button>
                <Button variant="secondary" disabled={chosen.length === 0} onClick={() => void copyEmails()}>
                  <Copy aria-hidden="true" /> Copy {chosen.length}
                </Button>
                {chosen.length > 0 && mailto.length <= MAX_MAILTO && (
                  <Button asChild variant="brand">
                    <a href={mailto}>
                      <Mail aria-hidden="true" /> Write invite
                    </a>
                  </Button>
                )}
              </div>
            </TabsContent>
          </Tabs>
        )}
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}
