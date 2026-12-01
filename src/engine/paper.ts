import type { PageGeometry } from './geometry'
import type { PaperSettings } from './settings'

export const PAPER_COLORS = {
  background: '#fdfcf6',
  rule: '#b7c7e4',
  grid: '#d3ddef',
  marginRule: '#e2a1a1',
} as const

/**
 * Draws the sheet. Text baselines come from the same `PageGeometry`, so the
 * writing always sits on the printed rules.
 */
export function drawPaper(
  ctx: CanvasRenderingContext2D,
  g: PageGeometry,
  paper: PaperSettings,
  rtl: boolean,
): void {
  ctx.fillStyle = PAPER_COLORS.background
  ctx.fillRect(0, 0, g.width, g.height)
  ctx.lineWidth = 1

  if (paper.style === 'lined') {
    ctx.strokeStyle = PAPER_COLORS.rule
    ctx.beginPath()
    for (let k = 0; k < g.linesPerPage; k++) {
      const y = Math.round(g.firstRule + k * g.lineHeight) + 0.5
      ctx.moveTo(0, y)
      ctx.lineTo(g.width, y)
    }
    ctx.stroke()
    if (paper.marginRule) {
      const x = Math.round(rtl ? g.contentRight + 8 : g.contentLeft - 8) + 0.5
      ctx.strokeStyle = PAPER_COLORS.marginRule
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, g.height)
      ctx.stroke()
    }
  } else if (paper.style === 'grid') {
    const cell = g.lineHeight / 2
    ctx.strokeStyle = PAPER_COLORS.grid
    ctx.beginPath()
    for (let y = g.firstRule % cell; y <= g.height; y += cell) {
      ctx.moveTo(0, Math.round(y) + 0.5)
      ctx.lineTo(g.width, Math.round(y) + 0.5)
    }
    for (let x = g.contentLeft % cell; x <= g.width; x += cell) {
      ctx.moveTo(Math.round(x) + 0.5, 0)
      ctx.lineTo(Math.round(x) + 0.5, g.height)
    }
    ctx.stroke()
  }
}
