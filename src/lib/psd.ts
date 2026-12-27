/** Reads the flattened picture stored in a Photoshop file. Layers are ignored. */
export function decodePsd(buffer: ArrayBuffer): { width: number; height: number; rgba: Uint8ClampedArray<ArrayBuffer> } {
  const view = new DataView(buffer)
  const bytes = new Uint8Array(buffer)
  if (buffer.byteLength < 40 || view.getUint32(0) !== 0x38425053) throw new Error('This is not a Photoshop file.')

  const big = view.getUint16(4) === 2
  const channels = view.getUint16(12)
  const height = view.getUint32(14)
  const width = view.getUint32(18)
  const depth = view.getUint16(22)
  const mode = view.getUint16(24)
  const needed = { 1: 1, 3: 3, 4: 4 }[mode]
  if (!needed || channels < needed || (depth !== 8 && depth !== 16)) {
    throw new Error('This Photoshop colour mode is not supported. Save it as 8-bit RGB, or export a PNG.')
  }
  if (width * height > 120_000_000) throw new Error('This file is too large to open here. Export a PNG instead.')

  let at = 26
  at += 4 + view.getUint32(at)

  const resourcesEnd = at + 4 + view.getUint32(at)
  at += 4
  while (at + 12 <= resourcesEnd && view.getUint32(at) === 0x3842494d) {
    const id = view.getUint16(at + 4)
    const nameLength = bytes[at + 6] + 1
    const sizeAt = at + 6 + nameLength + (nameLength % 2)
    const size = view.getUint32(sizeAt)
    // Resource 1057 says whether the flattened picture was really saved.
    if (id === 1057 && bytes[sizeAt + 8] === 0) {
      throw new Error('This file was saved without a preview. Turn on "Maximize compatibility", or export a PNG.')
    }
    at = sizeAt + 4 + size + (size % 2)
  }
  at = resourcesEnd
  at += big ? 8 + Number(view.getBigUint64(at)) : 4 + view.getUint32(at)

  const compression = view.getUint16(at)
  at += 2
  if (compression > 1) throw new Error('This Photoshop file uses a compression we cannot read. Export a PNG.')

  const step = depth / 8
  const rowBytes = width * step
  const planes = Array.from({ length: needed }, () => new Uint8Array(width * height))
  const row = new Uint8Array(rowBytes)
  const countSize = big ? 4 : 2
  const countsAt = at
  if (compression === 1) at += channels * height * countSize

  for (let c = 0; c < needed; c++) {
    for (let y = 0; y < height; y++) {
      if (compression === 0) {
        row.set(bytes.subarray(at, at + rowBytes))
        at += rowBytes
      } else {
        const countAt = countsAt + (c * height + y) * countSize
        const end = at + (big ? view.getUint32(countAt) : view.getUint16(countAt))
        let out = 0
        while (at < end && out < rowBytes) {
          const n = view.getInt8(at++)
          if (n >= 0) {
            row.set(bytes.subarray(at, at + Math.min(n + 1, rowBytes - out)), out)
            at += n + 1
            out += n + 1
          } else if (n !== -128) {
            row.fill(bytes[at++], out, out + 1 - n)
            out += 1 - n
          }
        }
        at = end
      }
      const plane = planes[c]
      for (let x = 0; x < width; x++) plane[y * width + x] = row[x * step]
    }
  }

  const rgba = new Uint8ClampedArray(width * height * 4)
  for (let i = 0, o = 0; i < width * height; i++, o += 4) {
    if (mode === 4) {
      // Photoshop stores CMYK inverted, so 255 means no ink.
      const k = planes[3][i] / 255
      rgba[o] = planes[0][i] * k
      rgba[o + 1] = planes[1][i] * k
      rgba[o + 2] = planes[2][i] * k
    } else {
      rgba[o] = planes[0][i]
      rgba[o + 1] = (planes[1] ?? planes[0])[i]
      rgba[o + 2] = (planes[2] ?? planes[0])[i]
    }
    rgba[o + 3] = 255
  }
  return { width, height, rgba }
}
