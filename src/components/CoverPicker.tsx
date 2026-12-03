import { useRef } from 'react'
import { setCoverFromFile } from '../actions'

/** "Replace cover" button that opens the file picker. */
export function ReplaceCoverButton({ label = 'Replace cover' }: { label?: string }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" onClick={() => input.current?.click()}>
        {label}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void setCoverFromFile(file)
          e.target.value = '' // let the same file be picked again
        }}
      />
    </>
  )
}

/** Props that make any element accept a dropped image file as the cover. */
export function coverDropProps() {
  return {
    onDragOver: (e: React.DragEvent) => {
      if (e.dataTransfer.types.includes('Files')) {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
      }
    },
    onDrop: (e: React.DragEvent) => {
      const file = e.dataTransfer.files?.[0]
      if (!file) return
      e.preventDefault()
      void setCoverFromFile(file)
    },
  }
}
