export interface Component {
  label: number
  area: number
  minX: number
  minY: number
  maxX: number
  maxY: number
  /** Centroid. */
  cx: number
  cy: number
}

/**
 * 8-connected component labelling of a binary mask (1 = foreground).
 * Returns per-pixel labels (0 = background, 1..n) and stats per component.
 * Iterative flood fill — no recursion, so large blobs can't blow the stack.
 */
export function connectedComponents(
  mask: Uint8Array,
  width: number,
  height: number,
): { labels: Int32Array; components: Component[] } {
  const labels = new Int32Array(width * height)
  const components: Component[] = []
  const stack = new Int32Array(width * height)
  let next = 0
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || labels[start]) continue
    const label = ++next
    let sp = 0
    stack[sp++] = start
    labels[start] = label
    const c: Component = { label, area: 0, minX: width, minY: height, maxX: 0, maxY: 0, cx: 0, cy: 0 }
    while (sp > 0) {
      const p = stack[--sp]
      const x = p % width
      const y = (p - x) / width
      c.area++
      c.cx += x
      c.cy += y
      if (x < c.minX) c.minX = x
      if (x > c.maxX) c.maxX = x
      if (y < c.minY) c.minY = y
      if (y > c.maxY) c.maxY = y
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy
        if (ny < 0 || ny >= height) continue
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx
          if (nx < 0 || nx >= width) continue
          const q = ny * width + nx
          if (mask[q] && !labels[q]) {
            labels[q] = label
            stack[sp++] = q
          }
        }
      }
    }
    c.cx /= c.area
    c.cy /= c.area
    components.push(c)
  }
  return { labels, components }
}
