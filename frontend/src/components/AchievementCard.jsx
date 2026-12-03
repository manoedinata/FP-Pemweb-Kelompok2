import { Link } from 'react-router'
import { ACHIEVEMENT_LEVELS } from '../lib/achievements.js'
import { BODY, CARD, IMAGE, IMAGE_EMPTY, META, TITLE } from './cardClasses.js'

// achievement: object from GET /api/achievements (id, title, rank, level, photoUrl, user: { id, name })
export default function AchievementCard({ achievement }) {
  return (
    <article className={`${CARD} has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-accent`}>
      {achievement.photoUrl ? (
        <img className={`${IMAGE} block aspect-square`} src={achievement.photoUrl} alt="" loading="lazy" />
      ) : (
        <div className={`${IMAGE} ${IMAGE_EMPTY} aspect-square`} aria-hidden="true">ApresiasITS</div>
      )}
      <div className={BODY}>
        <p className="m-0 text-xs font-medium text-accent">{achievement.rank} &middot; {ACHIEVEMENT_LEVELS[achievement.level]}</p>
        <h3 className={TITLE}>
          {/* stretched link: the whole card opens the detail page */}
          <Link to={`/apresiasits/${achievement.id}`} className="text-inherit no-underline after:absolute after:inset-0 after:content-[''] hover:text-inherit hover:underline focus-visible:outline-none">{achievement.title}</Link>
        </h3>
        <p className={META}>{achievement.user?.name}</p>
      </div>
    </article>
  )
}
