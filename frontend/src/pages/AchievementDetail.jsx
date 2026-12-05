import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import EmptyState from "../components/EmptyState.jsx";
import Loading from "../components/Loading.jsx";
import { ACHIEVEMENT_LEVELS } from "../lib/achievements.js";
import { api } from "../lib/api.js";
import { formatDateRange } from "../lib/format.js";

function formatSingleDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return formatDateRange(value, value);
}

export default function AchievementDetail() {
  const { id } = useParams();
  const [achievement, setAchievement] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadAchievementDetail() {
      setLoading(true);
      setError("");
      setNotFound(false);
      try {
        const data = await api(`/achievements/${id}`);
        if (!active) return;
        setAchievement(data?.achievement ?? data ?? null);
      } catch (err) {
        if (!active) return;
        if (err?.status === 404) {
          setNotFound(true);
          setAchievement(null);
        } else {
          setError(err?.message ?? "Gagal memuat detail prestasi");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAchievementDetail();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <Loading />;

  if (notFound || (!error && !achievement)) {
    return (
      <div className="space-y-4">
        <EmptyState
          title="Prestasi tidak ditemukan"
          description="Data prestasi yang kamu cari tidak tersedia atau belum dipublikasikan."
        />
        <div>
          <Link to="/apresiasits">Kembali ke ApresiasITS</Link>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <EmptyState title="Gagal memuat detail prestasi" description={error} />
        <div>
          <Link to="/apresiasits">Kembali ke ApresiasITS</Link>
        </div>
      </div>
    );
  }

  const levelLabel = ACHIEVEMENT_LEVELS[achievement.level] ?? achievement.level;
  const achievementDate = formatSingleDate(
    achievement.achievedAt ??
      achievement.eventDate ??
      achievement.date ??
      achievement.createdAt,
  );
  const eventTitle =
    achievement.eventName ??
    achievement.organizer ??
    achievement.penyelenggara ??
    null;
  const proofUrl =
    achievement.proofUrl ??
    achievement.certificateUrl ??
    achievement.linkUrl ??
    null;

  return (
    <article className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-fg-secondary">
        <Link to="/apresiasits">&larr; Kembali ke ApresiasITS</Link>
        {levelLabel && <span>{levelLabel}</span>}
      </div>

      <header className="space-y-4">
        {achievement.photoUrl && (
          <img
            src={achievement.photoUrl}
            alt={achievement.title}
            className="max-h-96 w-full object-cover"
          />
        )}

        <div className="space-y-2">
          {achievement.rank && (
            <p className="text-sm font-medium text-accent">
              {achievement.rank}
              {levelLabel ? ` · ${levelLabel}` : ""}
            </p>
          )}
          <h1>{achievement.title}</h1>
          {achievement.user && (
            <p className="text-fg-secondary">
              Mahasiswa:{" "}
              {achievement.user.id ? (
                <Link to={`/mahasiswa/${achievement.user.id}`}>
                  {achievement.user.name}
                </Link>
              ) : (
                <span>{achievement.user.name}</span>
              )}
            </p>
          )}
        </div>
      </header>

      <section
        aria-label="Informasi prestasi"
        className="grid gap-4 sm:grid-cols-2"
      >
        {levelLabel && (
          <div>
            <h2 className="text-sm font-medium text-fg-secondary">Tingkat</h2>
            <p>{levelLabel}</p>
          </div>
        )}

        {achievement.rank && (
          <div>
            <h2 className="text-sm font-medium text-fg-secondary">
              Peringkat / Capaian
            </h2>
            <p>{achievement.rank}</p>
          </div>
        )}

        {eventTitle && (
          <div>
            <h2 className="text-sm font-medium text-fg-secondary">
              Ajang / Penyelenggara
            </h2>
            <p>{eventTitle}</p>
          </div>
        )}

        {achievementDate && (
          <div>
            <h2 className="text-sm font-medium text-fg-secondary">
              Tanggal Perolehan
            </h2>
            <p>{achievementDate}</p>
          </div>
        )}
      </section>

      {(achievement.description || achievement.summary) && (
        <section aria-label="Deskripsi prestasi" className="space-y-2">
          <h2>Deskripsi</h2>
          <p className="whitespace-pre-line">
            {achievement.description ?? achievement.summary}
          </p>
        </section>
      )}

      {proofUrl && (
        <section aria-label="Bukti prestasi" className="space-y-2">
          <h2>Tautan Bukti / Sertifikat</h2>
          <p>
            <a href={proofUrl} target="_blank" rel="noopener noreferrer">
              {proofUrl}
            </a>
          </p>
        </section>
      )}
    </article>
  );
}
