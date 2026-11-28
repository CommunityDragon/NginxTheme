// How `npm run parity` compares two snapshots: element by element for the computed styles, pixel
// by pixel for the screenshots.
import { readFileSync, writeFileSync } from 'node:fs'
import type { Page } from 'playwright'
import type { ElementStyle } from './snapshot.ts'

/** The elements whose computed style differs between the builds, with what differs. */
export function diffStyles(before: ElementStyle[], after: ElementStyle[]): string[] {
  if (before.length !== after.length) {
    // name the elements one build has more of
    const count = (styles: ElementStyle[]) => {
      const counts = new Map<string, number>()
      for (const [label] of styles) counts.set(label, (counts.get(label) ?? 0) + 1)
      return counts
    }
    const countsBefore = count(before)
    const countsAfter = count(after)
    const labels = new Set([...countsBefore.keys(), ...countsAfter.keys()])
    const changed = [...labels]
      .filter(label => countsBefore.get(label) !== countsAfter.get(label))
      .map(label => `${label}: ${countsBefore.get(label) ?? 0} -> ${countsAfter.get(label) ?? 0}`)
    return [`${before.length} elements, now ${after.length}: ${changed.join(' | ')}`]
  }
  const diffs: string[] = []
  for (let index = 0; index < before.length; index++) {
    const [labelBefore, hashBefore, propertiesBefore] = before[index]
    const [labelAfter, hashAfter, propertiesAfter] = after[index]
    if (labelBefore !== labelAfter) {
      diffs.push(`element ${index} was ${labelBefore}, now ${labelAfter}`)
      break
    }
    if (hashBefore === hashAfter) continue
    const valuesBefore = new Map(propertiesBefore)
    const valuesAfter = new Map(propertiesAfter)
    const names = new Set([...valuesBefore.keys(), ...valuesAfter.keys()])
    const changed = [...names]
      .filter(name => valuesBefore.get(name) !== valuesAfter.get(name))
      .map(name => `${name}: ${valuesAfter.get(name)} (was ${valuesBefore.get(name)})`)
    diffs.push(`${labelBefore}: ${changed.join('; ')}`)
  }
  return diffs
}

export interface PixelDiff {
  /** the pixels where a channel differs by more than 24 (of 255) */
  differing: number
  total: number
  /** the two screenshots are not the same size */
  sizeMismatch?: boolean
}

/**
 * Compares two PNG screenshots in `page` (a Chromium page, which decodes them in a canvas) and
 * writes `diffFile`: the first screenshot dimmed, with the differing pixels in red.
 */
export async function diffPixels(
  page: Page,
  fileBefore: string,
  fileAfter: string,
  diffFile: string,
): Promise<PixelDiff> {
  const toDataUrl = (file: string) =>
    `data:image/png;base64,${readFileSync(file).toString('base64')}`
  const result = await page.evaluate(
    async ([sourceBefore, sourceAfter]) => {
      const load = (source: string) =>
        new Promise<HTMLImageElement>(resolve => {
          const image = new Image()
          image.onload = () => resolve(image)
          image.src = source
        })
      const [before, after] = await Promise.all([load(sourceBefore), load(sourceAfter)])
      if (before.width !== after.width || before.height !== after.height)
        return { differing: 0, total: 0, sizeMismatch: true, diff: '' }
      const canvas = document.createElement('canvas')
      canvas.width = before.width
      canvas.height = before.height
      const context = canvas.getContext('2d') as CanvasRenderingContext2D
      context.drawImage(before, 0, 0)
      const pixelsBefore = context.getImageData(0, 0, canvas.width, canvas.height).data
      context.drawImage(after, 0, 0)
      const pixelsAfter = context.getImageData(0, 0, canvas.width, canvas.height).data
      const diff = context.createImageData(canvas.width, canvas.height)
      let differing = 0
      for (let index = 0; index < pixelsBefore.length; index += 4) {
        let changed = false
        for (let channel = 0; channel < 3; channel++)
          if (Math.abs(pixelsBefore[index + channel] - pixelsAfter[index + channel]) > 24)
            changed = true
        if (changed) differing++
        diff.data[index] = changed ? 255 : pixelsBefore[index] / 4
        diff.data[index + 1] = changed ? 0 : pixelsBefore[index + 1] / 4
        diff.data[index + 2] = changed ? 0 : pixelsBefore[index + 2] / 4
        diff.data[index + 3] = 255
      }
      context.putImageData(diff, 0, 0)
      return { differing, total: canvas.width * canvas.height, diff: canvas.toDataURL('image/png') }
    },
    [toDataUrl(fileBefore), toDataUrl(fileAfter)],
  )
  const { diff, ...pixelDiff } = result
  if (diff) writeFileSync(diffFile, Buffer.from(diff.split(',')[1], 'base64'))
  return pixelDiff
}
