import { Children, useEffect, useRef, useState } from 'react'

// arrow buttons only show on devices with a fine pointer (mouse); touch users swipe
const ARROW = 'absolute top-2/5 z-1 hidden size-10 rounded-full border border-border bg-surface text-2xl leading-none text-fg-secondary shadow-float transition-colors duration-150 ease-soft hover:bg-raised hover:text-fg pointer-fine:enabled:block'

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
    <div className="relative">
      <button type="button" className={`${ARROW} -left-3`} aria-label="Sebelumnya" disabled={edges.start} onClick={() => scrollPage(-1)}>
        &#8249;
      </button>
      <div
        ref={trackRef}
        className="flex snap-x snap-mandatory scroll-px-1 gap-4 overflow-x-auto overscroll-x-contain px-1 pt-1 pb-3 [scrollbar-width:none] focus-visible:rounded-card [&.dragging]:cursor-grabbing [&.dragging]:snap-none [&.dragging]:select-none"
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
        {Children.map(children, (child) => <div className="flex-[0_0_min(240px,75%)] snap-start">{child}</div>)}
      </div>
      <button type="button" className={`${ARROW} -right-3`} aria-label="Berikutnya" disabled={edges.end} onClick={() => scrollPage(1)}>
        &#8250;
      </button>
    </div>
  )
}
