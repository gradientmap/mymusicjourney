// Saved background presets, kept on this device (IndexedDB). A preset is the
// background settings only, not the palette, so it works with any album.
import { get, set } from 'idb-keyval'
import { create } from 'zustand'
import { DEFAULT_BACKGROUND, DEFAULT_TEXTURES, type BackgroundSettings } from './render/settings'

export interface Preset {
  id: string
  name: string
  createdAt: string
  background: BackgroundSettings
}

const KEY = 'presets'

export const usePresets = create<{ presets: Preset[]; loaded: boolean }>(() => ({ presets: [], loaded: false }))

/** Fill in settings added in later versions, so old presets still load. */
export function upgradeBackground(bg: Partial<BackgroundSettings>): BackgroundSettings {
  const t = (bg.textures ?? {}) as Partial<BackgroundSettings['textures']>
  return {
    ...DEFAULT_BACKGROUND,
    seed: 1,
    ...bg,
    textures: {
      grain: { ...DEFAULT_TEXTURES.grain, ...t.grain },
      halftone: { ...DEFAULT_TEXTURES.halftone, ...t.halftone },
      iridescence: { ...DEFAULT_TEXTURES.iridescence, ...t.iridescence },
      blur: { ...DEFAULT_TEXTURES.blur, ...t.blur },
      vignette: { ...DEFAULT_TEXTURES.vignette, ...t.vignette },
    },
  }
}

export async function loadPresets() {
  try {
    const list = ((await get<Preset[]>(KEY)) ?? []).map((p) => ({ ...p, background: upgradeBackground(p.background) }))
    usePresets.setState({ presets: list, loaded: true })
  } catch {
    usePresets.setState({ loaded: true }) // storage blocked (e.g. private window): presets just won't persist
  }
}

async function save(presets: Preset[]) {
  usePresets.setState({ presets })
  try {
    await set(KEY, presets)
  } catch {
    // ignore: kept in memory for this visit
  }
}

export function addPreset(name: string, background: BackgroundSettings) {
  const p: Preset = {
    id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || 'Untitled',
    createdAt: new Date().toISOString(),
    background: structuredClone(background),
  }
  return save([p, ...usePresets.getState().presets])
}

/** Adds presets from a backup that this device doesn't have yet. Returns how many were added. */
export async function mergePresets(incoming: Preset[]): Promise<number> {
  const have = new Set(usePresets.getState().presets.map((p) => p.id))
  const fresh = incoming
    .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.background && !have.has(p.id))
    .map((p) => ({ id: p.id, name: p.name, createdAt: p.createdAt ?? new Date().toISOString(), background: upgradeBackground(p.background) }))
  if (fresh.length) await save([...usePresets.getState().presets, ...fresh])
  return fresh.length
}

export function deletePreset(id: string) {
  return save(usePresets.getState().presets.filter((p) => p.id !== id))
}
