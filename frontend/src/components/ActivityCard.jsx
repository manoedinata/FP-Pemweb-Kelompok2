import { Link } from 'react-router'
import BookmarkButton from './BookmarkButton.jsx'
import { CATEGORIES } from '../lib/categories.js'
import { formatDateRange } from '../lib/format.js'
import { BODY, CARD, IMAGE, IMAGE_EMPTY, META, TITLE } from './cardClasses.js'

// activity: object from GET /api/activities (id, title, summary, posterUrl, category, startDate, endDate)
export default function ActivityCard({ activity }) {
  const category = CATEGORIES.find((c) => c.value === activity.category)?.label
  return (
    <article className={CARD}>
      {activity.posterUrl ? (
        <img className={`${IMAGE} block aspect-[4/3]`} src={activity.posterUrl} alt="" loading="lazy" />
      ) : (
        <div className={`${IMAGE} ${IMAGE_EMPTY} aspect-[4/3]`} aria-hidden="true">{category}</div>
      )}
      <div className={BODY}>
        <h3 className={TITLE}>{activity.title}</h3>
        {activity.startDate && (
          <p className={META}>{formatDateRange(activity.startDate, activity.endDate)}</p>
        )}
        {/* summary clamped to 3 lines so cards in a row stay the same height */}
        <p className="m-0 mt-1 line-clamp-3 text-sm text-fg-secondary">{activity.summary}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <Link to={`/kegiatan/${activity.id}`} className="button">Informasi detail</Link>
          <BookmarkButton activityId={activity.id} />
        </div>
      </div>
    </article>
  )
}
