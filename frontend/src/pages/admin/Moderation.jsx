import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import EmptyState from "../../components/EmptyState.jsx";
import Loading from "../../components/Loading.jsx";
import { api } from "../../lib/api.js";
import { FIELD, LABEL, SECONDARY_BUTTON } from "../../components/formClasses.js";
import { CATEGORIES } from "../../lib/categories.js";
import { formatDateRange } from "../../lib/format.js";

const TABS = [
  { id: "activities", label: "Moderasi Kegiatan" },
  { id: "organizations", label: "Moderasi Penyelenggara" },
];

export default function Moderation() {
  const [activeTab, setActiveTab] = useState("activities");
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [hiddenFilter, setHiddenFilter] = useState("");

  const [activities, setActivities] = useState([]);
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [submittingKey, setSubmittingKey] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (hiddenFilter) params.set("hidden", hiddenFilter);

      if (activeTab === "activities") {
        if (categoryFilter) params.set("category", categoryFilter);
        const qs = params.toString();
        const data = await api(`/admin/activities${qs ? `?${qs}` : ""}`);
        setActivities(Array.isArray(data?.items) ? data.items : []);
      } else {
        const qs = params.toString();
        const data = await api(`/admin/organizations${qs ? `?${qs}` : ""}`);
        setOrganizations(Array.isArray(data?.items) ? data.items : []);
      }
    } catch (err) {
      setError(err?.message ?? "Gagal memuat data moderasi");
    } finally {
      setLoading(false);
    }
  }, [activeTab, query, categoryFilter, hiddenFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  async function toggleActivityVisibility(activity) {
    const nextHidden = !activity.isHidden;
    setSubmittingKey(`act-${activity.id}`);
    setError("");
    setFeedback("");
    try {
      await api(`/admin/activities/${activity.id}`, {
        method: "PATCH",
        body: { isHidden: nextHidden },
      });
      setFeedback(
        nextHidden
          ? `Kegiatan "${activity.title}" berhasil disembunyikan dari publik.`
          : `Kegiatan "${activity.title}" kembali ditampilkan ke publik.`,
      );
      await loadData();
    } catch (err) {
      setError(err?.message ?? "Gagal memperbarui status visibilitas kegiatan");
    } finally {
      setSubmittingKey("");
    }
  }

  async function toggleOrganizationVisibility(org) {
    const nextHidden = !org.isHidden;
    setSubmittingKey(`org-${org.id}`);
    setError("");
    setFeedback("");
    try {
      await api(`/admin/organizations/${org.id}`, {
        method: "PATCH",
        body: { isHidden: nextHidden },
      });
      setFeedback(
        nextHidden
          ? `Penyelenggara "${org.name}" berhasil disembunyikan (take down).`
          : `Penyelenggara "${org.name}" berhasil dipulihkan ke publik.`,
      );
      await loadData();
    } catch (err) {
      setError(
        err?.message ?? "Gagal memperbarui status visibilitas penyelenggara",
      );
    } finally {
      setSubmittingKey("");
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1>Moderasi Kegiatan &amp; Penyelenggara</h1>
        <p className="text-fg-secondary">
          Sembunyikan (take down) atau tampilkan kembali kegiatan dan profil
          penyelenggara yang melanggar ketentuan.
        </p>
      </header>

      <section aria-label="Navigasi dan filter moderasi" className="space-y-4 rounded-card border border-hairline bg-surface p-4">
        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => (
            <button
              className={`${SECONDARY_BUTTON} aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent`}
              key={tab.id}
              type="button"
              aria-pressed={activeTab === tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setFeedback("");
                setError("");
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div
            className={
              activeTab === "activities" ? "sm:col-span-1" : "sm:col-span-2"
            }
          >
            <label
              htmlFor="mod-search"
              className={LABEL}
            >
              {activeTab === "activities"
                ? "Cari judul atau penyelenggara"
                : "Cari nama atau slug penyelenggara"}
            </label>
            <input
              className={FIELD}
              id="mod-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ketik kata kunci..."
            />
          </div>

          {activeTab === "activities" && (
            <div>
              <label
                htmlFor="mod-category"
                className={LABEL}
              >
                Kategori
              </label>
              <select
                className={FIELD}
                id="mod-category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">Semua kategori</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="mod-hidden"
              className={LABEL}
            >
              Status visibilitas
            </label>
            <select
              className={FIELD}
              id="mod-hidden"
              value={hiddenFilter}
              onChange={(e) => setHiddenFilter(e.target.value)}
            >
              <option value="">Semua status</option>
              <option value="false">Tayang (Publik)</option>
              <option value="true">Disembunyikan (Take Down)</option>
            </select>
          </div>
        </div>
      </section>

      {feedback && (
        <p role="status" className="text-sm font-medium text-accent">
          {feedback}
        </p>
      )}

      {loading && <Loading />}

      {!loading && error && (
        <EmptyState title="Terjadi kesalahan">{error}</EmptyState>
      )}

      {!loading && !error && activeTab === "activities" && (
        <>
          {activities.length === 0 ? (
            <EmptyState title="Tidak ada kegiatan ditemukan">
              Belum ada kegiatan yang sesuai dengan filter moderasi saat ini.
            </EmptyState>
          ) : (
            <div className="space-y-4">
              {activities.map((activity) => {
                const categoryLabel =
                  CATEGORIES.find((c) => c.value === activity.category)
                    ?.label ?? activity.category;
                const isBusy = submittingKey === `act-${activity.id}`;

                return (
                  <article
                    key={activity.id}
                    className="space-y-3 rounded-card border border-border bg-surface p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-medium text-accent">
                            {categoryLabel}
                          </span>
                          <span>&middot;</span>
                          <span
                            className={
                              activity.isHidden
                                ? "font-medium text-danger"
                                : "text-fg-secondary"
                            }
                          >
                            {activity.isHidden ? "Disembunyikan" : "Tayang"}
                          </span>
                        </div>
                        <h2 className="text-lg font-semibold">
                          <Link to={`/kegiatan/${activity.id}`}>
                            {activity.title}
                          </Link>
                        </h2>
                        {activity.organization && (
                          <p className="text-sm text-fg-secondary">
                            Penyelenggara:{" "}
                            <Link
                              to={`/penyelenggara/${activity.organization.slug}`}
                            >
                              {activity.organization.name}
                            </Link>
                            {activity.organization.isHidden
                              ? " (Penyelenggara disembunyikan)"
                              : ""}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        className={activity.isHidden ? "button" : SECONDARY_BUTTON}
                        disabled={isBusy}
                        onClick={() => toggleActivityVisibility(activity)}
                      >
                        {isBusy
                          ? "Memproses..."
                          : activity.isHidden
                            ? "Tampilkan Kembali"
                            : "Sembunyikan (Take Down)"}
                      </button>
                    </div>

                    <p className="text-sm text-fg-secondary">
                      {activity.summary}
                    </p>

                    <div className="flex flex-wrap gap-4 text-xs text-fg-secondary">
                      <span>
                        Pelaksanaan:{" "}
                        {activity.startDate
                          ? formatDateRange(
                              activity.startDate,
                              activity.endDate,
                            )
                          : "-"}
                      </span>
                      <span>
                        Pendaftar: {activity._count?.registrations ?? 0}
                      </span>
                      {activity.createdBy && (
                        <span>
                          Dibuat oleh: {activity.createdBy.name} (
                          {activity.createdBy.nrp})
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {!loading && !error && activeTab === "organizations" && (
        <>
          {organizations.length === 0 ? (
            <EmptyState title="Tidak ada penyelenggara ditemukan">
              Belum ada penyelenggara yang sesuai dengan filter moderasi saat ini.
            </EmptyState>
          ) : (
            <div className="space-y-4">
              {organizations.map((org) => {
                const isBusy = submittingKey === `org-${org.id}`;

                return (
                  <article
                    key={org.id}
                    className="space-y-3 rounded-card border border-border bg-surface p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="text-fg-secondary">/{org.slug}</span>
                          <span>&middot;</span>
                          <span
                            className={
                              org.isHidden
                                ? "font-medium text-danger"
                                : "text-fg-secondary"
                            }
                          >
                            {org.isHidden
                              ? "Disembunyikan (Take Down)"
                              : "Aktif (Publik)"}
                          </span>
                        </div>
                        <h2 className="text-lg font-semibold">
                          <Link to={`/penyelenggara/${org.slug}`}>
                            {org.name}
                          </Link>
                        </h2>
                      </div>

                      <button
                        type="button"
                        className={org.isHidden ? "button" : SECONDARY_BUTTON}
                        disabled={isBusy}
                        onClick={() => toggleOrganizationVisibility(org)}
                      >
                        {isBusy
                          ? "Memproses..."
                          : org.isHidden
                            ? "Pulihkan Penyelenggara"
                            : "Sembunyikan (Take Down)"}
                      </button>
                    </div>

                    {org.description && (
                      <p className="text-sm text-fg-secondary">
                        {org.description}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-4 text-xs text-fg-secondary">
                      <span>Total Kegiatan: {org._count?.activities ?? 0}</span>
                      <span>Total Anggota: {org._count?.members ?? 0}</span>
                      {org.contact && <span>Kontak: {org.contact}</span>}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
