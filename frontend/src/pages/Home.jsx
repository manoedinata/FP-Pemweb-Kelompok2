import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../auth/AuthContext.jsx";
import AchievementCard from "../components/AchievementCard.jsx";
import ActivityCard from "../components/ActivityCard.jsx";
import HorizontalScroller from "../components/HorizontalScroller.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Loading from "../components/Loading.jsx";
import { api } from "../lib/api.js";
import { CATEGORIES } from "../lib/categories.js";
import { FIELD } from "../components/formClasses.js";

function getTimeGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return "Selamat pagi";
  if (hour >= 11 && hour < 15) return "Selamat siang";
  if (hour >= 15 && hour < 18) return "Selamat sore";
  return "Selamat malam";
}

function isPastActivity(activity, nowMs) {
  const referenceDate = activity.endDate ?? activity.startDate;
  if (!referenceDate) return false;
  return new Date(referenceDate).getTime() < nowMs;
}

function isRegistrationOpen(activity, nowMs) {
  if (!activity.registrationEnabled || activity.registrationClosed)
    return false;
  if (!activity.registrationDeadline) return true;
  return new Date(activity.registrationDeadline).getTime() >= nowMs;
}

export default function Home() {
  const { user, loading: authLoading } = useAuth();
  const [query, setQuery] = useState("");
  const [activities, setActivities] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadHome() {
      setLoading(true);
      setError("");
      try {
        const [activitiesRes, achievementsRes] = await Promise.allSettled([
          api("/activities?limit=100"),
          api("/achievements?limit=20"),
        ]);
        if (!active) return;

        if (activitiesRes.status === "fulfilled") {
          setActivities(
            Array.isArray(activitiesRes.value?.items)
              ? activitiesRes.value.items
              : [],
          );
        } else {
          setError(
            activitiesRes.reason?.message ?? "Gagal memuat data kegiatan",
          );
        }

        if (achievementsRes.status === "fulfilled") {
          const list = Array.isArray(achievementsRes.value?.items)
            ? achievementsRes.value.items
            : Array.isArray(achievementsRes.value)
              ? achievementsRes.value
              : [];
          setAchievements(list);
        } else {
          setAchievements([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadHome();
    return () => {
      active = false;
    };
  }, []);

  const filteredActivities = useMemo(() => {
    const nowMs = Date.now();
    const keyword = query.trim().toLowerCase();

    return activities
      .filter((item) => !isPastActivity(item, nowMs))
      .filter((item) =>
        !keyword
          ? true
          : String(item.title ?? "")
              .toLowerCase()
              .includes(keyword),
      )
      .sort((a, b) => {
        const openA = isRegistrationOpen(a, nowMs) ? 0 : 1;
        const openB = isRegistrationOpen(b, nowMs) ? 0 : 1;
        if (openA !== openB) return openA - openB;

        const deadlineA = a.registrationDeadline
          ? new Date(a.registrationDeadline).getTime()
          : Number.MAX_SAFE_INTEGER;
        const deadlineB = b.registrationDeadline
          ? new Date(b.registrationDeadline).getTime()
          : Number.MAX_SAFE_INTEGER;
        if (deadlineA !== deadlineB) return deadlineA - deadlineB;

        return (
          new Date(b.createdAt ?? 0).getTime() -
          new Date(a.createdAt ?? 0).getTime()
        );
      });
  }, [activities, query]);

  const filteredAchievements = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return achievements;
    return achievements.filter((ach) =>
      String(ach.title ?? "")
        .toLowerCase()
        .includes(keyword),
    );
  }, [achievements, query]);

  const greeting = getTimeGreeting();

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        {!authLoading && user ? (
          <div>
            <h1>
              {greeting}, {user.name}!
            </h1>
            <p className="text-fg-secondary">
              Temukan informasi kegiatan kampus dan prestasi mahasiswa ITS dalam
              satu pintu.
            </p>
          </div>
        ) : (
          <div>
            <h1>{greeting}!</h1>
            <p className="text-fg-secondary">
              Portal informasi kegiatan dan prestasi mahasiswa ITS.{" "}
              <Link to="/login">Login</Link> atau{" "}
              <Link to="/register">Daftar</Link> untuk mendaftar kegiatan,
              menyimpan bookmark, dan mengajukan prestasi.
            </p>
          </div>
        )}

        <div className="max-w-xl">
          <label htmlFor="home-global-search" className="sr-only">
            Cari judul kegiatan di semua kategori
          </label>
          <input
            id="home-global-search"
            type="search"
            className={`${FIELD} h-10`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul kegiatan di semua kategori"
          />
        </div>
      </section>

      {loading && <Loading />}

      {!loading && error && (
        <EmptyState title="Gagal memuat beranda" description={error} />
      )}

      {!loading &&
        !error &&
        CATEGORIES.map((category) => {
          const items = filteredActivities.filter(
            (item) => item.category === category.value,
          );
          return (
            <section key={category.value} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2>{category.label}</h2>
                <Link to={`/kategori/${category.slug}`}>Lihat semua</Link>
              </div>
              {items.length === 0 ? (
                <EmptyState
                  title={`Belum ada ${category.label.toLowerCase()}`}
                  description="Belum ada kegiatan aktif yang sesuai dengan pencarian atau kategori ini."
                />
              ) : (
                <HorizontalScroller label={category.label}>
                  {items.map((activity) => (
                    <ActivityCard key={activity.id} activity={activity} />
                  ))}
                </HorizontalScroller>
              )}
            </section>
          );
        })}

      {!loading && !error && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2>ApresiasITS</h2>
            <Link to="/apresiasits">Lihat semua</Link>
          </div>
          {filteredAchievements.length === 0 ? (
            <EmptyState
              title="Belum ada prestasi"
              description="Belum ada prestasi terverifikasi yang cocok dengan pencarian saat ini."
            />
          ) : (
            <HorizontalScroller label="ApresiasITS">
              {filteredAchievements.map((achievement) => (
                <AchievementCard
                  key={achievement.id}
                  achievement={achievement}
                />
              ))}
            </HorizontalScroller>
          )}
        </section>
      )}
    </div>
  );
}
