import { Link } from 'react-router'
import BookmarkButton from './BookmarkButton.jsx'
import { CATEGORIES } from '../lib/categories.js'
import { formatDateRange } from '../lib/format.js'
import './cards.css'

// activity: object from GET /api/activities (id, title, summary, posterUrl, category, startDate, endDate)
export default function ActivityCard({ activity }) {
  const category = CATEGORIES.find((c) => c.value === activity.category)?.label
  return (
    <article className="card">
      {activity.posterUrl ? (
        <img className="card-image poster" src={activity.posterUrl} alt="" loading="lazy" />
      ) : (
        <div className="card-image poster card-image-empty" aria-hidden="true">{category}</div>
      )}
      <div className="card-body">
        <h3 className="card-title">{activity.title}</h3>
        {activity.startDate && (
          <p className="card-meta">{formatDateRange(activity.startDate, activity.endDate)}</p>
        )}
        <p className="card-text">{activity.summary}</p>
        <div className="card-actions">
          <Link to={`/kegiatan/${activity.id}`} className="button">Informasi detail</Link>
          <BookmarkButton activityId={activity.id} />
        </div>
      </div>
    </article>
  )
}
