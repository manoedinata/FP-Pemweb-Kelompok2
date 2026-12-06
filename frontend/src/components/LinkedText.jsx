import { Fragment } from 'react'

// split() with a capture group puts every match at an odd index
const URL_PATTERN = /(https?:\/\/[^\s<>"']+)/g
const TRAILING_PUNCTUATION = /[.,;:!?)\]]+$/

// Plain text where http(s) addresses become links, e.g. the "link grup peserta" an organizer writes in a note.
// Only http and https match, so a javascript: address can never become a link; everything else stays escaped text.
export default function LinkedText({ text }) {
  return text.split(URL_PATTERN).map((part, i) => {
    if (i % 2 === 0) return part
    const url = part.replace(TRAILING_PUNCTUATION, '')
    return (
      <Fragment key={i}>
        <a href={url} target="_blank" rel="noopener noreferrer">{url}</a>
        {part.slice(url.length)}
      </Fragment>
    )
  })
}
