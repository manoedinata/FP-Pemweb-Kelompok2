import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import AchievementCard from "../components/AchievementCard.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Loading from "../components/Loading.jsx";
import { ACHIEVEMENT_LEVELS } from "../lib/achievements.js";
import { api } from "../lib/api.js";
import { FIELD, LABEL, SECONDARY_BUTTON } from "../components/formClasses.js";

const LEVEL_OPTIONS = Object.entries(ACHIEVEMENT_LEVELS);
const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from({ length: 10 }, (_, i) => String(CURRENT_YEAR - i));

function normalizeAchievementList(data) {
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.achievements)) return data.achievements;
  if (Array.isArray(data)) return data;
  return [];
}

export default function Achievements() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(() => searchParams.get("q") ?? "");
  const [level, setLevel] = useState(() => searchParams.get("level") ?? "");
  const [year, setYear] = useState(() => searchParams.get("year") ?? "");
  const [page, setPage] = useState(() =>
    Math.max(1, Number(searchParams.get("page")) || 1),
  );

  const [achievements, setAchievements] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const next = new URLSearchParams();
    if (q.trim()) next.set("q", q.trim());
    if (level) next.set("level", level);
    if (year) next.set("year", year);
    if (page > 1) next.set("page", String(page));
    setSearchParams(next, { replace: true });
  }, [q, level, year, page, setSearchParams]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        if (level) params.set("level", level);
        if (year) params.set("year", year);
        params.set("page", String(page));
        params.set("limit", "12");

        const queryStr = params.toString();
        const data = await api(
          `/achievements${queryStr ? `?${queryStr}` : ""}`,
        );
        if (!active) return;

        const list = normalizeAchievementList(data);
        const keyword = q.trim().toLowerCase();
        const filtered = list.filter((item) => {
          const matchLevel = !level || item.level === level;
          const matchYear =
            !year || String(new Date(item.date).getFullYear()) === year;
          const matchQuery =
            !keyword ||
            String(item.title ?? "")
              .toLowerCase()
              .includes(keyword) ||
            String(item.user?.name ?? "")
              .toLowerCase()
              .includes(keyword) ||
            String(item.competitionName ?? "")
              .toLowerCase()
              .includes(keyword);
          return matchLevel && matchYear && matchQuery;
        });

        setAchievements(filtered);
        if (data?.pagination) {
          setPagination({
            page: data.pagination.page ?? page,
            limit: data.pagination.limit ?? 12,
            total: data.pagination.total ?? filtered.length,
            totalPages: data.pagination.totalPages ?? 1,
          });
        } else {
          setPagination({
            page,
            limit: 12,
            total: filtered.length,
            totalPages: 1,
          });
        }
      } catch (err) {
        if (!active) return;
        setError(err?.message ?? "Gagal memuat daftar prestasi ApresiasITS");
        setAchievements([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, level, year, page]);

  function handleReset() {
    setQ("");
    setLevel("");
    setYear("");
    setPage(1);
  }

  const hasFilter = Boolean(q.trim() || level || year);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1>ApresiasITS</h1>
          <p className="text-fg-secondary">
            Katalog prestasi mahasiswa ITS lintas tingkat departemen, institut,
            regional, nasional, hingga internasional.
          </p>
        </div>
        <Link to="/dashboard/prestasi" className="button">
          Ajukan Prestasi
        </Link>
      </header>

      <section aria-label="Filter prestasi ApresiasITS" className="space-y-4 rounded-card border border-hairline bg-surface p-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="ach-search"
              className={LABEL}
            >
              Cari judul prestasi, mahasiswa, atau ajang
            </label>
            <input
              className={FIELD}
              id="ach-search"
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Ketik kata kunci prestasi..."
            />
          </div>

          <div>
            <label
              htmlFor="ach-level"
              className={LABEL}
            >
              Tingkat prestasi
            </label>
            <select
              className={FIELD}
              id="ach-level"
              value={level}
              onChange={(e) => {
                setLevel(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua tingkat</option>
              {LEVEL_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="ach-year"
              className={LABEL}
            >
              Tahun
            </label>
            <select
              className={FIELD}
              id="ach-year"
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua tahun</option>
              {YEAR_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3 text-sm text-fg-secondary tabular-nums">
          <span>Menampilkan {achievements.length} prestasi</span>
          {hasFilter && (
            <button className={SECONDARY_BUTTON} type="button" onClick={handleReset}>
              Reset filter
            </button>
          )}
        </div>
      </section>

      {loading && <Loading />}

      {!loading && error && (
        <EmptyState title="Gagal memuat prestasi">{error}</EmptyState>
      )}

      {!loading && !error && achievements.length === 0 && (
        <EmptyState title="Belum ada prestasi ditemukan">
          Coba ubah kata kunci pencarian atau filter tingkat dan tahun.
        </EmptyState>
      )}

      {!loading && !error && achievements.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {achievements.map((achievement) => (
              <AchievementCard key={achievement.id} achievement={achievement} />
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <nav
              aria-label="Navigasi halaman prestasi"
              className="flex items-center justify-center gap-3 pt-2"
            >
              <button
                className={SECONDARY_BUTTON}
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Sebelumnya
              </button>
              <span className="text-sm text-fg-secondary">
                Halaman {pagination.page} dari {pagination.totalPages}
              </span>
              <button
                className={SECONDARY_BUTTON}
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() =>
                  setPage((p) => Math.min(pagination.totalPages, p + 1))
                }
              >
                Berikutnya
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
