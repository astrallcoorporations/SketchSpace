/** Turns art-app files into ordinary pictures, on this device, before anything is uploaded. */

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const MB = 1024 * 1024
const MAX_IMAGE = 10 * MB
const MAX_ART_FILE = 300 * MB

/** Zip-based formats, with the pictures they carry inside, best first. */
const ZIPPED: Record<string, { app: string; pictures: string[] }> = {
  procreate: { app: 'Procreate', pictures: ['QuickLook/Thumbnail.png'] },
  kra: { app: 'Krita', pictures: ['mergedimage.png', 'preview.png'] },
  ora: { app: 'OpenRaster', pictures: ['mergedimage.png', 'Thumbnails/thumbnail.png'] },
}

export const ART_ACCEPT = [...IMAGE_TYPES, '.procreate', '.psd', '.psb', '.kra', '.ora'].join(',')

const extension = (name: string) => name.split('.').pop()?.toLowerCase() ?? ''
const rename = (name: string) => name.replace(/\.[^.]+$/, '') + '.png'

export type OpenedArt = { file: File; note: string | null }

export async function openArtFile(file: File): Promise<OpenedArt> {
  if (IMAGE_TYPES.includes(file.type)) {
    if (file.size > MAX_IMAGE) throw new Error('Too large. Pictures can be up to 10 MB.')
    return { file, note: null }
  }
  const ext = extension(file.name)
  const zipped = ZIPPED[ext]
  if (!zipped && ext !== 'psd' && ext !== 'psb') {
    throw new Error('Not a format we can open. Use PNG, JPEG, WebP, Procreate, Photoshop or Krita.')
  }
  if (file.size > MAX_ART_FILE) throw new Error('Too large to open here. Export a PNG from your app instead.')
  const buffer = await file.arrayBuffer()

  if (!zipped) {
    const { decodePsd } = await import('./psd')
    const { width, height, rgba } = decodePsd(buffer)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d')?.putImageData(new ImageData(rgba, width, height), 0, 0)
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
    if (!blob) throw new Error('Could not convert this Photoshop file. Export a PNG instead.')
    return { file: new File([blob], rename(file.name), { type: 'image/png' }), note: null }
  }

  const { unzip } = await import('fflate')
  const entries = await new Promise<Record<string, Uint8Array>>((resolve, reject) =>
    unzip(new Uint8Array(buffer), { filter: (f) => zipped.pictures.includes(f.name) }, (error, data) =>
      error ? reject(new Error(`This ${zipped.app} file looks damaged.`)) : resolve(data),
    ),
  )
  const found = zipped.pictures.find((name) => entries[name])
  if (!found) throw new Error(`No picture found inside this ${zipped.app} file. Export a PNG instead.`)
  const picture = new File([entries[found] as Uint8Array<ArrayBuffer>], rename(file.name), { type: 'image/png' })
  if (ext !== 'procreate') return { file: picture, note: null }

  const { width, height } = await createImageBitmap(picture)
  return {
    file: picture,
    note: `Procreate keeps a ${width} by ${height} preview in this file, so that is what we use. For full size, share it from Procreate as PSD or PNG.`,
  }
}
