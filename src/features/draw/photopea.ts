/** Talks to the Photopea editor in a frame. See photopea.com/api/live. */

const ORIGIN = 'https://www.photopea.com'
const SAVE = 'sketchspace:save'

export const PHOTOPEA_SRC = `${ORIGIN}#${encodeURIComponent(
  JSON.stringify({ environment: { customIO: { save: `app.echoToOE("${SAVE}");` } } }),
)}`

type Reply = { file: ArrayBuffer | null }
type Job = { message: string | ArrayBuffer; resolve: (r: Reply) => void; reject: (e: Error) => void }

/** Photopea answers every message with "done", so messages go one at a time. */
export function connectPhotopea(frame: HTMLIFrameElement, onSaveShortcut: () => void) {
  const jobs: Job[] = []
  let file: ArrayBuffer | null = null
  let started = false
  let running: Job | null = null
  let timer = 0
  let announceReady: () => void = () => undefined
  const ready = new Promise<void>((resolve) => {
    announceReady = resolve
  })

  function next() {
    if (running || !started) return
    running = jobs.shift() ?? null
    if (!running) return
    file = null
    const job = running
    timer = window.setTimeout(() => {
      running = null
      job.reject(new Error('The editor did not answer. Try again.'))
      next()
    }, 60_000)
    frame.contentWindow?.postMessage(job.message, ORIGIN)
  }

  function receive(event: MessageEvent) {
    if (event.origin !== ORIGIN || event.source !== frame.contentWindow) return
    if (event.data instanceof ArrayBuffer) {
      file = event.data
    } else if (event.data === SAVE) {
      onSaveShortcut()
    } else if (event.data === 'done') {
      if (!started) {
        started = true
        announceReady()
      } else if (running) {
        window.clearTimeout(timer)
        running.resolve({ file })
        running = null
      }
      next()
    }
  }
  window.addEventListener('message', receive)

  const send = (message: string | ArrayBuffer) =>
    new Promise<Reply>((resolve, reject) => {
      jobs.push({ message, resolve, reject })
      next()
    })

  return {
    ready,
    open: async (data: ArrayBuffer) => {
      await send(data)
    },
    async export(format: 'png' | 'psd') {
      const { file: data } = await send(`app.activeDocument.saveToOE("${format === 'psd' ? 'psd:true' : 'png'}");`)
      if (!data) throw new Error('Nothing is open in the editor.')
      return data
    },
    disconnect() {
      window.removeEventListener('message', receive)
      window.clearTimeout(timer)
    },
  }
}

export type Editor = ReturnType<typeof connectPhotopea>
