import type { Script } from '../script'
import { createGraphemeRenderer } from './graphemeRenderer'
import type { ScriptRenderer } from './types'
import { createWholeRunRenderer } from './wholeRunRenderer'

const renderers: Partial<Record<Script, ScriptRenderer>> = {
  latin: createGraphemeRenderer('latin'),
  hebrew: createGraphemeRenderer('hebrew'),
  // Arabic: dedicated renderer + fonts land in the next release. Until then
  // it falls back to whole-run drawing so letters stay joined.
}

const fallback = new Map<Script, ScriptRenderer>()

export function rendererFor(script: Script): ScriptRenderer {
  const r = renderers[script]
  if (r) return r
  let f = fallback.get(script)
  if (!f) fallback.set(script, (f = createWholeRunRenderer(script)))
  return f
}

/** Lets a later module (or a test) plug in a renderer for a script. */
export function registerRenderer(renderer: ScriptRenderer): void {
  renderers[renderer.script] = renderer
}
