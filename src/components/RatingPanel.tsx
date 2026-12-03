import { useEffect, useState } from 'react'
import { useStore } from '../store'

export default function RatingPanel() {
  const rating = useStore((s) => s.rating)
  const setRating = useStore((s) => s.setRating)
  // The number box keeps its own text while typing, so it can be briefly empty.
  const [text, setText] = useState(String(rating))
  useEffect(() => setText(String(rating)), [rating])

  return (
    <div className="rating-row">
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={rating}
        onChange={(e) => setRating(Number(e.target.value))}
        aria-label="Rating"
        className="slider"
      />
      <input
        type="number"
        min={0}
        max={100}
        inputMode="numeric"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          if (e.target.value !== '') setRating(Number(e.target.value))
        }}
        onBlur={() => setText(String(rating))}
        aria-label="Rating number"
        className="rating-number"
      />
    </div>
  )
}
