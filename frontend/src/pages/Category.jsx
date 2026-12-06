import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import ActivityCard from "../components/ActivityCard.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Loading from "../components/Loading.jsx";
import { api } from "../lib/api.js";
import { CATEGORIES } from "../lib/categories.js";
import { FIELD, LABEL, SECONDARY_BUTTON } from "../components/formClasses.js";

export default function Category() {
  const { kategori } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const category = CATEGORIES.find((c) => c.slug === kategori);

  const [q, setQ] = useState(() => searchParams.get("q") ?? "");
  const [status, setStatus] = useState(() => searchParams.get("status") ?? "");
  const [from, setFrom] = useState(() => searchParams.get("from") ?? "");
  const [to, setTo] = useState(() => searchParams.get("to") ?? "");
  const [org, setOrg] = useState(() => searchParams.get("org") ?? "");
  const [sort, setSort] = useState(() => searchParams.get("sort") ?? "default");
  const [page, setPage] = useState(() =>
    Math.max(1, Number(searchParams.get("page")) || 1),
  );

  const [organizations, setOrganizations] = useState([]);
  const [activities, setActivities] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Ambil daftar Penyelenggara untuk dropdown filter (opsional jika endpoint tersedia)
  useEffect(() => {
    let active = true;
    api("/organizations")
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data?.organizations)
          ? data.organizations
          : Array.isArray(data?.items)
            ? data.items
            : Array.isArray(data)
              ? data
              : [];
        setOrganizations(list);
      })
      .catch(() => {
        if (active) setOrganizations([]);
      });
    return () => {
      active = false;
    };
  }, []);

  // Sinkronkan filter ke query string URL agar bisa di-share/di-refresh
  useEffect(() => {
    const next = new URLSearchParams();
    if (q.trim()) next.set("q", q.trim());
    if (status) next.set("status", status);
    if (from) next.set("from", from);
    if (to) next.set("to", to);
    if (org.trim()) next.set("org", org.trim());
    if (sort && sort !== "default") next.set("sort", sort);
    if (page > 1) next.set("page", String(page));
    setSearchParams(next, { replace: true });
  }, [q, status, from, to, org, sort, page, setSearchParams]);

  // Fetch daftar kegiatan terfilter dari GET /api/activities
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        if (category) params.set("category", category.value);
        if (q.trim()) params.set("q", q.trim());
        if (status) params.set("status", status);
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        if (org.trim()) params.set("org", org.trim());
        if (sort && sort !== "default") params.set("sort", sort);
        params.set("page", String(page));
        params.set("limit", "12");

        const data = await api(`/activities?${params.toString()}`);
        if (!active) return;
        setActivities(Array.isArray(data?.items) ? data.items : []);
        if (data?.pagination) {
          setPagination(data.pagination);
        }
      } catch (err) {
        if (!active) return;
        setError(err?.message ?? "Gagal memuat daftar kegiatan");
        setActivities([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [category, q, status, from, to, org, sort, page]);

  function handleResetFilters() {
    setQ("");
    setStatus("");
    setFrom("");
    setTo("");
    setOrg("");
    setSort("default");
    setPage(1);
  }

  const hasActiveFilter = Boolean(
    q.trim() || status || from || to || org.trim() || sort !== "default",
  );

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1>{category ? category.label : "Hasil Pencarian"}</h1>
        <p className="text-fg-secondary">
          {category
            ? `Jelajahi seluruh kegiatan kategori ${category.label} dan saring sesuai kebutuhanmu.`
            : "Cari dan saring kegiatan dari seluruh kategori di StudentHub ITS."}
        </p>
      </header>

      <section
        aria-label="Filter dan pencarian kegiatan"
        className="space-y-4 rounded-card border border-hairline bg-surface p-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="cat-search"
              className={LABEL}
            >
              Cari judul kegiatan
            </label>
            <input
              id="cat-search"
              className={FIELD}
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Judul kegiatan"
            />
          </div>

          <div>
            <label
              htmlFor="cat-status"
              className={LABEL}
            >
              Status pendaftaran
            </label>
            <select
              id="cat-status"
              className={FIELD}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua status</option>
              <option value="open">Pendaftaran buka</option>
              <option value="closed">Pendaftaran tutup</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="cat-sort"
              className={LABEL}
            >
              Urutkan
            </label>
            <select
              id="cat-sort"
              className={FIELD}
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
            >
              <option value="default">Buka & deadline terdekat</option>
              <option value="newest">Terbaru</option>
              <option value="deadline">Deadline terdekat</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="cat-from"
              className={LABEL}
            >
              Tanggal mulai dari
            </label>
            <input
              id="cat-from"
              className={FIELD}
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div>
            <label htmlFor="cat-to" className={LABEL}>
              Tanggal mulai sampai
            </label>
            <input
              id="cat-to"
              className={FIELD}
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="cat-org" className={LABEL}>
              Penyelenggara
            </label>
            {organizations.length > 0 ? (
              <select
                id="cat-org"
                className={FIELD}
                value={org}
                onChange={(e) => {
                  setOrg(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua penyelenggara</option>
                {organizations.map((item) => (
                  <option key={item.id ?? item.slug} value={item.slug}>
                    {item.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="cat-org"
                className={FIELD}
                type="text"
                value={org}
                onChange={(e) => {
                  setOrg(e.target.value);
                  setPage(1);
                }}
                placeholder="Slug penyelenggara, mis. hmit-its"
              />
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3 text-sm text-fg-secondary tabular-nums">
          <span>Menampilkan {pagination.total} kegiatan</span>
          {hasActiveFilter && (
            <button
              type="button"
              className={SECONDARY_BUTTON}
              onClick={handleResetFilters}
            >
              Reset filter
            </button>
          )}
        </div>
      </section>

      {loading && <Loading />}

      {!loading && error && (
        <EmptyState title="Gagal memuat kegiatan" description={error} />
      )}

      {!loading && !error && activities.length === 0 && (
        <EmptyState
          title="Tidak ada kegiatan ditemukan"
          description="Coba ubah kata kunci pencarian atau reset filter yang sedang aktif."
        />
      )}

      {!loading && !error && activities.length > 0 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {activities.map((activity) => (
              <ActivityCard key={activity.id} activity={activity} />
            ))}
          </div>

          <nav
            aria-label="Navigasi halaman"
            className="flex items-center justify-center gap-3 pt-2"
          >
            <button
              type="button"
              className={SECONDARY_BUTTON}
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Sebelumnya
            </button>
            <span className="text-sm text-fg-secondary tabular-nums">
              Halaman {pagination.page} dari {pagination.totalPages}
            </span>
            <button
              type="button"
              className={SECONDARY_BUTTON}
              disabled={pagination.page >= pagination.totalPages}
              onClick={() =>
                setPage((p) => Math.min(pagination.totalPages, p + 1))
              }
            >
              Berikutnya
            </button>
          </nav>
        </>
      )}
    </div>
  );
}
