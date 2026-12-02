import type { LucideIcon } from 'lucide-react'

/** One icon set (lucide), one size and stroke everywhere. Directional icons mirror in RTL. */
export function Icon({ as: Component, directional = false }: { as: LucideIcon; directional?: boolean }) {
  return <Component className={directional ? 'icon icon-directional' : 'icon'} size={16} strokeWidth={1.5} aria-hidden="true" />
}
