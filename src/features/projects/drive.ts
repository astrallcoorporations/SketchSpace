/** Google Drive links and the optional Google file picker. */

import { supabase } from '@/lib/supabase'

const API_KEY = import.meta.env.VITE_GOOGLE_API_KEY as string | undefined
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
const PICK_SCOPE = 'https://www.googleapis.com/auth/drive.file'
/** File names only, never contents. Asked for when someone opens a folder that is not link-shared. */
const BROWSE_SCOPE = 'https://www.googleapis.com/auth/drive.metadata.readonly'

export const isPickerConfigured = Boolean(API_KEY && CLIENT_ID)

export type DriveKind = 'doc' | 'sheet' | 'slides' | 'form' | 'folder' | 'image' | 'pdf' | 'video' | 'file'

export type DriveFile = {
  file_id: string
  name: string
  url: string
  icon_url: string | null
  mime_type: string | null
}

export const DRIVE_KIND_LABEL: Record<DriveKind, string> = {
  doc: 'Google Doc',
  sheet: 'Google Sheet',
  slides: 'Google Slides',
  form: 'Google Form',
  folder: 'Drive folder',
  image: 'Image',
  pdf: 'PDF',
  video: 'Video',
  file: 'Drive file',
}

const GOOGLE_MIME = 'application/vnd.google-apps.'

export function driveKind(mime: string | null): DriveKind {
  if (!mime) return 'file'
  if (mime === `${GOOGLE_MIME}document`) return 'doc'
  if (mime === `${GOOGLE_MIME}spreadsheet`) return 'sheet'
  if (mime === `${GOOGLE_MIME}presentation`) return 'slides'
  if (mime === `${GOOGLE_MIME}form`) return 'form'
  if (mime === `${GOOGLE_MIME}folder`) return 'folder'
  if (mime === 'application/pdf') return 'pdf'
  if (mime.startsWith('image/')) return 'image'
  if (mime.startsWith('video/')) return 'video'
  return 'file'
}

const PATH_MIME: Record<string, string> = {
  document: `${GOOGLE_MIME}document`,
  spreadsheets: `${GOOGLE_MIME}spreadsheet`,
  presentation: `${GOOGLE_MIME}presentation`,
  forms: `${GOOGLE_MIME}form`,
}

/** Reads a pasted Drive or Docs link. Null when it is not one. */
export function parseDriveLink(raw: string): Omit<DriveFile, 'name'> | null {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || url.username || url.port) return null
  if (url.hostname !== 'drive.google.com' && url.hostname !== 'docs.google.com') return null

  const folder = url.pathname.match(/\/folders\/([\w-]{10,})/)
  const file = url.pathname.match(/\/d\/(?:e\/)?([\w-]{10,})/)
  const id = folder?.[1] ?? file?.[1] ?? url.searchParams.get('id')
  if (!id || !/^[\w-]{10,}$/.test(id)) return null

  return {
    file_id: id,
    url: url.href,
    icon_url: null,
    mime_type: folder ? `${GOOGLE_MIME}folder` : (PATH_MIME[url.pathname.split('/')[1]] ?? null),
  }
}

/** Google's own address for showing a file inside another page. */
export function driveEmbedUrl({ url, file_id, mime_type }: Pick<DriveFile, 'url' | 'file_id' | 'mime_type'>) {
  // Links from "Publish to web" are already made for embedding.
  if (url.includes('/d/e/')) return url
  const id = encodeURIComponent(file_id)
  switch (driveKind(mime_type)) {
    case 'doc':
      return `https://docs.google.com/document/d/${id}/edit`
    case 'sheet':
      return `https://docs.google.com/spreadsheets/d/${id}/edit`
    case 'slides':
      return `https://docs.google.com/presentation/d/${id}/edit`
    case 'form':
      return `https://docs.google.com/forms/d/${id}/viewform?embedded=true`
    case 'folder':
      return `https://drive.google.com/embeddedfolderview?id=${id}#grid`
    default:
      return `https://drive.google.com/file/d/${id}/preview`
  }
}

type PickerDoc = { id: string; name: string; url: string; iconUrl?: string; mimeType?: string }
type TokenResponse = { access_token?: string; expires_in?: string | number; error?: string }
type PickerView = {
  setIncludeFolders(on: boolean): PickerView
  setSelectFolderEnabled(on: boolean): PickerView
}
type PickerBuilder = {
  addView(view: PickerView): PickerBuilder
  enableFeature(feature: string): PickerBuilder
  setOAuthToken(token: string): PickerBuilder
  setDeveloperKey(key: string): PickerBuilder
  setAppId(id: string): PickerBuilder
  setCallback(cb: (data: { action: string; docs?: PickerDoc[] }) => void): PickerBuilder
  build(): { setVisible(on: boolean): void }
}
type GoogleGlobals = {
  gapi: { load(name: string, opts: { callback: () => void; onerror: () => void }): void }
  google: {
    accounts: {
      oauth2: {
        initTokenClient(opts: {
          client_id: string
          scope: string
          callback: (r: TokenResponse) => void
          error_callback: (e: { type: string }) => void
        }): { requestAccessToken(): void }
      }
    }
    picker: {
      PickerBuilder: new () => PickerBuilder
      DocsView: new () => PickerView
      Feature: { MULTISELECT_ENABLED: string }
    }
  }
}

const googleWindow = () => window as unknown as GoogleGlobals

const scripts = new Map<string, Promise<void>>()
function loadScript(src: string) {
  let pending = scripts.get(src)
  if (!pending) {
    pending = new Promise<void>((resolve, reject) => {
      const el = document.createElement('script')
      el.src = src
      el.async = true
      el.onload = () => resolve()
      el.onerror = () => {
        scripts.delete(src)
        el.remove()
        reject(new Error('Could not reach Google. Check your connection or ad blocker.'))
      }
      document.head.append(el)
    })
    scripts.set(src, pending)
  }
  return pending
}

/** Load ahead of the click, so the sign-in popup opens inside it and is not blocked. */
export async function preloadPicker() {
  await Promise.all([
    loadScript('https://apis.google.com/js/api.js'),
    loadScript('https://accounts.google.com/gsi/client'),
  ])
  await new Promise<void>((resolve, reject) =>
    googleWindow().gapi.load('picker', {
      callback: resolve,
      onerror: () => reject(new Error('Could not load the Google file picker.')),
    }),
  )
}

// Held in memory only: the token never reaches our database or browser storage.
const tokens = new Map<string, { value: string; expires: number }>()
let tokenOwner: string | null = null

// On a shared computer the next person must not inherit someone else's Google access.
supabase.auth.onAuthStateChange((_event, session) => {
  const user = session?.user.id ?? null
  if (user !== tokenOwner) tokens.clear()
  tokenOwner = user
})

function heldToken(scope: string) {
  const held = tokens.get(scope)
  return held && held.expires > Date.now() ? held.value : null
}

function requestToken(scope: string): Promise<string | null> {
  const held = heldToken(scope)
  if (held) return Promise.resolve(held)
  const askedBy = tokenOwner
  return new Promise((resolve, reject) => {
    googleWindow()
      .google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID!,
        scope,
        callback: (r) => {
          if (askedBy !== tokenOwner) resolve(null)
          else if (r.access_token) {
            tokens.set(scope, {
              value: r.access_token,
              expires: Date.now() + (Number(r.expires_in ?? 3600) - 60) * 1000,
            })
            resolve(r.access_token)
          } else if (r.error === 'access_denied') resolve(null)
          else reject(new Error('Google did not allow access to Drive.'))
        },
        error_callback: (e) =>
          e.type === 'popup_closed' ? resolve(null) : reject(new Error('The Google sign-in window was blocked.')),
      })
      .requestAccessToken()
  })
}

/** Listing a folder needs Google's Drive API. Without a key, folders open in Google's own folder view. */
export const canBrowseFolders = Boolean(API_KEY)
export const canSignInToGoogle = Boolean(CLIENT_ID)

export async function signInForFolders() {
  await loadScript('https://accounts.google.com/gsi/client')
  return (await requestToken(BROWSE_SCOPE)) !== null
}

type ListedFile = { id: string; name: string; mimeType: string; webViewLink?: string }

/** Everything directly inside a Drive folder, folders first. */
export async function listFolder(folderId: string): Promise<DriveFile[]> {
  const files: DriveFile[] = []
  let page: string | undefined
  do {
    const url = new URL('https://www.googleapis.com/drive/v3/files')
    url.search = new URLSearchParams({
      q: `'${folderId.replace(/[^\w-]/g, '')}' in parents and trashed = false`,
      fields: 'nextPageToken, files(id, name, mimeType, webViewLink)',
      orderBy: 'folder, name_natural',
      pageSize: '200',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
      key: API_KEY!,
      ...(page && { pageToken: page }),
    }).toString()
    const token = heldToken(BROWSE_SCOPE)
    const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} }).catch(() => null)
    if (!response) throw new Error('Could not reach Google Drive. Check your connection.')
    if (!response.ok) throw new Error('Google would not open this folder. Share it as "Anyone with the link", or sign in.')
    const body = (await response.json()) as { nextPageToken?: string; files?: ListedFile[] }
    for (const f of body.files ?? []) {
      const link = f.webViewLink && parseDriveLink(f.webViewLink) ? f.webViewLink : `https://drive.google.com/open?id=${f.id}`
      files.push({ file_id: f.id, name: f.name, url: link, mime_type: f.mimeType, icon_url: null })
    }
    page = body.nextPageToken
  } while (page && files.length < 1000)
  return files
}

/** Opens Google's own picker. Resolves to what was chosen, or nothing if it was closed. */
export async function pickFromDrive(): Promise<DriveFile[]> {
  await preloadPicker()
  const accessToken = await requestToken(PICK_SCOPE)
  if (!accessToken) return []
  const { picker } = googleWindow().google
  return new Promise((resolve) => {
    new picker.PickerBuilder()
      .addView(new picker.DocsView().setIncludeFolders(true).setSelectFolderEnabled(true))
      .enableFeature(picker.Feature.MULTISELECT_ENABLED)
      .setOAuthToken(accessToken)
      .setDeveloperKey(API_KEY!)
      .setAppId(CLIENT_ID!.split('-')[0])
      .setCallback((data) => {
        if (data.action === 'cancel') resolve([])
        if (data.action === 'picked')
          resolve(
            (data.docs ?? []).map((d) => ({
              file_id: d.id,
              name: d.name.slice(0, 300),
              url: d.url,
              icon_url: null,
              mime_type: d.mimeType ?? null,
            })),
          )
      })
      .build()
      .setVisible(true)
  })
}
