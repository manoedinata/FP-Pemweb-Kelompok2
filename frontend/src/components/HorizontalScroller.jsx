import { Children, useEffect, useRef, useState } from 'react'
import './HorizontalScroller.css'

// One horizontal row of items. Touch: native swipe. Mouse: drag or the arrow buttons.
// Keyboard: Tab into the row, then Left/Right arrow keys (native scrolling of a focused element).
export default function HorizontalScroller({ label, children }) {
  const trackRef = useRef(null)
  const drag = useRef(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  function updateEdges() {
    const el = trackRef.current
    setEdges({ start: el.scrollLeft <= 1, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 })
  }

  useEffect(() => {
    updateEdges()
    const observer = new ResizeObserver(updateEdges)
    observer.observe(trackRef.current)
    return () => observer.disconnect()
  }, [])

  function scrollPage(direction) {
    const el = trackRef.current
    el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: 'smooth' })
  }

  function onPointerDown(e) {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    drag.current = { x: e.clientX, left: trackRef.current.scrollLeft, moved: false }
  }

  function onPointerMove(e) {
    if (!drag.current) return
    const dx = e.clientX - drag.current.x
    if (!drag.current.moved && Math.abs(dx) < 5) return
    if (!drag.current.moved) {
      drag.current.moved = true
      trackRef.current.setPointerCapture(e.pointerId)
      trackRef.current.classList.add('dragging')
    }
    trackRef.current.scrollLeft = drag.current.left - dx
  }

  function onPointerUp() {
    trackRef.current.classList.remove('dragging')
    // keep drag.moved until the click that follows this pointerup has been swallowed
    setTimeout(() => { drag.current = null })
  }

  function onClickCapture(e) {
    if (drag.current?.moved) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  return (
    <div className="scroller">
      <button type="button" className="scroller-button prev" aria-label="Sebelumnya" disabled={edges.start} onClick={() => scrollPage(-1)}>
        &#8249;
      </button>
      <div
        ref={trackRef}
        className="scroller-track"
        role="region"
        aria-label={label}
        tabIndex={0}
        onScroll={updateEdges}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
      >
        {Children.map(children, (child) => <div className="scroller-item">{child}</div>)}
      </div>
      <button type="button" className="scroller-button next" aria-label="Berikutnya" disabled={edges.end} onClick={() => scrollPage(1)}>
        &#8250;
      </button>
    </div>
  )
}
