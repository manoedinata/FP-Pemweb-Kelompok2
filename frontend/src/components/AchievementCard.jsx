import { Link } from 'react-router'
import { ACHIEVEMENT_LEVELS } from '../lib/achievements.js'
import './cards.css'

// achievement: object from GET /api/achievements (id, title, rank, level, photoUrl, user: { id, name })
export default function AchievementCard({ achievement }) {
  return (
    <article className="card">
      {achievement.photoUrl ? (
        <img className="card-image" src={achievement.photoUrl} alt="" loading="lazy" />
      ) : (
        <div className="card-image card-image-empty" aria-hidden="true">ApresiasITS</div>
      )}
      <div className="card-body">
        <p className="card-rank">{achievement.rank} &middot; {ACHIEVEMENT_LEVELS[achievement.level]}</p>
        <h3 className="card-title">
          {/* stretched link: the whole card opens the detail page */}
          <Link to={`/apresiasits/${achievement.id}`} className="card-link">{achievement.title}</Link>
        </h3>
        <p className="card-meta">{achievement.user?.name}</p>
      </div>
    </article>
  )
}
