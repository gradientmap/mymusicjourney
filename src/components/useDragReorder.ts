// Drag-to-reorder for a vertical list.
// Mouse: press and move. Touch: hold still for a moment, then move (so a
// normal swipe still scrolls the page). Rows keep their place in the page
// while dragging and only move visually; the new order is applied on release.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'

const HOLD_MS = 300 // touch: how long to hold before the row lifts
const TOUCH_SLOP = 8 // touch: moving further than this before the hold is a scroll
const MOUSE_SLOP = 5 // mouse: moving further than this starts a drag (less is a click)

interface Gesture {
  id: string
  from: number
  to: number
  pointerId: number
  touch: boolean
  startX: number
  startY: number
  pitch: number
  mids: number[]
  active: boolean
  timer: number
}

interface DragView {
  id: string
  from: number
  to: number
  dy: number
  pitch: number
}

export function useDragReorder<T extends HTMLElement>(onDrop: (id: string, index: number) => void) {
  const listRef = useRef<T>(null)
  const g = useRef<Gesture | null>(null)
  const dropRef = useRef(onDrop)
  dropRef.current = onDrop
  const [drag, setDrag] = useState<DragView | null>(null)

  // Created once, so the same functions can be added to and removed from window.
  const [h] = useState(() => {
    const view = (s: Gesture, dy: number) => setDrag({ id: s.id, from: s.from, to: s.to, dy, pitch: s.pitch })

    const begin = () => {
      const s = g.current
      if (!s) return
      s.active = true
      navigator.vibrate?.(12)
      view(s, 0)
    }

    const move = (e: PointerEvent) => {
      const s = g.current
      if (!s || e.pointerId !== s.pointerId) return
      const dx = e.clientX - s.startX
      const dy = e.clientY - s.startY
      if (!s.active) {
        if (s.touch) {
          if (Math.hypot(dx, dy) > TOUCH_SLOP) finish(false)
          return
        }
        if (Math.hypot(dx, dy) < MOUSE_SLOP) return
        begin()
      }
      e.preventDefault()
      // New place = how many other rows' middles the dragged row's middle has passed.
      const y = s.mids[s.from] + dy
      s.to = s.mids.filter((m, k) => k !== s.from && y > m).length
      view(s, dy)
    }

    const up = (e: PointerEvent) => {
      if (g.current && e.pointerId === g.current.pointerId) finish(e.type === 'pointerup')
    }

    const finish = (drop: boolean) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      const s = g.current
      if (!s) return
      clearTimeout(s.timer)
      g.current = null
      if (s.active) {
        // The release would also count as a click on the row (and open the
        // colour picker), so swallow that one click.
        const swallow = (ev: Event) => {
          ev.preventDefault()
          ev.stopPropagation()
        }
        window.addEventListener('click', swallow, { capture: true, once: true })
        setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0)
        if (drop && s.to !== s.from) dropRef.current(s.id, s.to)
      }
      setDrag(null)
    }

    const start = (s: Gesture) => {
      g.current = s
      if (s.touch) s.timer = window.setTimeout(begin, HOLD_MS)
      window.addEventListener('pointermove', move, { passive: false })
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', up)
    }

    return { start, finish }
  })

  // While a row is lifted, stop the finger from scrolling the page. This
  // needs a non-passive listener, which React's onTouchMove can't give.
  useEffect(() => {
    const el = listRef.current
    if (!el) return
    const block = (e: TouchEvent) => {
      if (g.current?.active) e.preventDefault()
    }
    el.addEventListener('touchmove', block, { passive: false })
    return () => el.removeEventListener('touchmove', block)
  }, [])

  useEffect(() => () => h.finish(false), [h])

  /** Props for each row. */
  function rowProps(id: string, index: number) {
    const style: CSSProperties = {}
    let className = ''
    if (drag) {
      if (id === drag.id) {
        style.transform = `translateY(${drag.dy}px)`
        className = 'dragging'
      } else if (drag.from < drag.to && index > drag.from && index <= drag.to) {
        style.transform = `translateY(${-drag.pitch}px)`
      } else if (drag.to < drag.from && index >= drag.to && index < drag.from) {
        style.transform = `translateY(${drag.pitch}px)`
      }
    }
    return {
      style,
      className,
      onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
      onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
        if (g.current || (e.pointerType === 'mouse' && e.button !== 0)) return
        // Buttons on the row (move, hide, lock) keep working as buttons.
        if ((e.target as HTMLElement).closest('button')) return
        const rows = [...(listRef.current?.children ?? [])].map((c) => c.getBoundingClientRect())
        h.start({
          id,
          from: index,
          to: index,
          pointerId: e.pointerId,
          touch: e.pointerType !== 'mouse',
          startX: e.clientX,
          startY: e.clientY,
          pitch: rows.length > 1 ? rows[1].top - rows[0].top : 0,
          mids: rows.map((r) => r.top + r.height / 2),
          active: false,
          timer: 0,
        })
      },
    }
  }

  return { listRef, rowProps, dragging: drag !== null }
}
