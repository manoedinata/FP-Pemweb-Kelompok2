import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import EmptyState from "../../components/EmptyState.jsx";
import Loading from "../../components/Loading.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import { ACHIEVEMENT_LEVELS } from "../../lib/achievements.js";
import { api } from "../../lib/api.js";
import { FIELD, LABEL, SECONDARY_BUTTON } from "../../components/formClasses.js";
import { formatDateRange } from "../../lib/format.js";

const STATUS_TABS = [
  { value: "PENDING", label: "Menunggu Verifikasi" },
  { value: "VERIFIED", label: "Terverifikasi" },
  { value: "REJECTED", label: "Ditolak" },
  { value: "", label: "Semua" },
];

const LEVEL_OPTIONS = Object.entries(ACHIEVEMENT_LEVELS);

export default function AchievementQueue() {
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [levelFilter, setLevelFilter] = useState("");
  const [query, setQuery] = useState("");

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [rejectingId, setRejectingId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [submittingId, setSubmittingId] = useState(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      if (levelFilter) params.set("level", levelFilter);
      if (query.trim()) params.set("q", query.trim());

      const qs = params.toString();
      const data = await api(`/admin/achievements${qs ? `?${qs}` : ""}`);
      setItems(Array.isArray(data?.items) ? data.items : []);
    } catch (err) {
      setError(err?.message ?? "Gagal memuat antrean verifikasi prestasi");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, levelFilter, query]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadQueue();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadQueue]);

  async function handleVerify(id) {
    setSubmittingId(id);
    setActionError("");
    setFeedback("");
    try {
      await api(`/admin/achievements/${id}`, {
        method: "PATCH",
        body: { status: "VERIFIED" },
      });
      setRejectingId(null);
      setRejectionReason("");
      setFeedback(
        "Prestasi berhasil diverifikasi dan dipublikasikan ke ApresiasITS.",
      );
      await loadQueue();
    } catch (err) {
      setActionError(err?.message ?? "Gagal memverifikasi prestasi");
    } finally {
      setSubmittingId(null);
    }
  }

  async function handleRejectSubmit(e, id) {
    e.preventDefault();
    if (!rejectionReason.trim()) {
      setActionError("Alasan penolakan wajib diisi.");
      return;
    }
    setSubmittingId(id);
    setActionError("");
    setFeedback("");
    try {
      await api(`/admin/achievements/${id}`, {
        method: "PATCH",
        body: { status: "REJECTED", rejectionReason: rejectionReason.trim() },
      });
      setRejectingId(null);
      setRejectionReason("");
      setFeedback(
        "Pengajuan prestasi telah ditolak dengan catatan untuk mahasiswa.",
      );
      await loadQueue();
    } catch (err) {
      setActionError(err?.message ?? "Gagal menolak pengajuan prestasi");
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1>Verifikasi Prestasi</h1>
        <p className="text-fg-secondary">
          Tinjau bukti sertifikat pengajuan prestasi mahasiswa sebelum
          ditampilkan pada katalog ApresiasITS.
        </p>
      </header>

      <section aria-label="Filter antrean verifikasi" className="space-y-4 rounded-card border border-hairline bg-surface p-4">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => (
            <button
              className={`${SECONDARY_BUTTON} aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent`}
              key={tab.value || "ALL"}
              type="button"
              aria-pressed={statusFilter === tab.value}
              onClick={() => {
                setStatusFilter(tab.value);
                setRejectingId(null);
                setActionError("");
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="admin-ach-search"
              className={LABEL}
            >
              Cari judul, lomba, nama mahasiswa, atau NRP
            </label>
            <input
              className={FIELD}
              id="admin-ach-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ketik kata kunci pencarian..."
            />
          </div>

          <div>
            <label
              htmlFor="admin-ach-level"
              className={LABEL}
            >
              Tingkat prestasi
            </label>
            <select
              className={FIELD}
              id="admin-ach-level"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
            >
              <option value="">Semua tingkat</option>
              {LEVEL_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {feedback && (
        <p role="status" className="text-sm font-medium text-accent">
          {feedback}
        </p>
      )}

      {actionError && (
        <p role="alert" className="text-sm font-medium text-danger">
          {actionError}
        </p>
      )}

      {loading && <Loading />}

      {!loading && error && (
        <EmptyState title="Gagal memuat antrean">{error}</EmptyState>
      )}

      {!loading && !error && items.length === 0 && (
        <EmptyState title="Tidak ada pengajuan prestasi">
          Belum ada data prestasi yang sesuai dengan filter status atau pencarian saat ini.
        </EmptyState>
      )}

      {!loading && !error && items.length > 0 && (
        <div className="space-y-4">
          {items.map((item) => {
            const isBusy = submittingId === item.id;
            const isRejectOpen = rejectingId === item.id;

            return (
              <article
                key={item.id}
                className="space-y-4 rounded-card border border-border bg-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={item.status} />
                      <span className="text-xs font-medium text-accent">
                        {item.rank} &middot;{" "}
                        {ACHIEVEMENT_LEVELS[item.level] ?? item.level}
                      </span>
                    </div>
                    <h2 className="text-lg font-semibold">{item.title}</h2>
                    <p className="text-sm text-fg-secondary">
                      {item.competitionName} &mdash; {item.competitionOrganizer}
                    </p>
                  </div>

                  {item.user && (
                    <div className="text-sm text-fg-secondary">
                      <p className="font-medium text-fg">
                        <Link to={`/u/${item.user.id}`}>{item.user.name}</Link>{" "}
                        ({item.user.nrp})
                      </p>
                      {item.user.department && <p>{item.user.department}</p>}
                    </div>
                  )}
                </div>

                <div className="grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <span className="text-fg-secondary">
                      Tanggal Perolehan:{" "}
                    </span>
                    <span>
                      {item.date ? formatDateRange(item.date, item.date) : "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-fg-secondary">Diajukan pada: </span>
                    <span>
                      {item.createdAt
                        ? formatDateRange(item.createdAt, item.createdAt)
                        : "-"}
                    </span>
                  </div>
                </div>

                {item.description && (
                  <p className="whitespace-pre-line text-sm text-fg-secondary">
                    {item.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-4 text-sm">
                  {item.certificateUrl && (
                    <a
                      href={item.certificateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Lihat Sertifikat / Bukti
                    </a>
                  )}
                  {item.photoUrl && (
                    <a
                      href={item.photoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Lihat Foto Dokumentasi
                    </a>
                  )}
                </div>

                {item.status === "REJECTED" && item.rejectionReason && (
                  <p className="text-sm text-danger">
                    Alasan penolakan: {item.rejectionReason}
                  </p>
                )}

                {item.verifiedBy && item.reviewedAt && (
                  <p className="text-xs text-fg-secondary">
                    Ditinjau oleh {item.verifiedBy.name} pada{" "}
                    {formatDateRange(item.reviewedAt, item.reviewedAt)}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {item.status !== "VERIFIED" && (
                    <button
                      type="button"
                      className="button"
                      disabled={isBusy}
                      onClick={() => handleVerify(item.id)}
                    >
                      {isBusy ? "Memproses..." : "Setujui (Verifikasi)"}
                    </button>
                  )}

                  {item.status !== "REJECTED" && (
                    <button
                      className={SECONDARY_BUTTON}
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setRejectingId(isRejectOpen ? null : item.id);
                        setRejectionReason(item.rejectionReason ?? "");
                        setActionError("");
                      }}
                    >
                      {isRejectOpen ? "Batal Tolak" : "Tolak"}
                    </button>
                  )}
                </div>

                {isRejectOpen && (
                  <form
                    onSubmit={(e) => handleRejectSubmit(e, item.id)}
                    className="space-y-3 border-t border-border pt-3"
                  >
                    <div>
                      <label
                        htmlFor={`reject-reason-${item.id}`}
                        className={LABEL}
                      >
                        Alasan penolakan (wajib diisi)
                      </label>
                      <textarea
                        className={`${FIELD} h-auto py-2`}
                        id={`reject-reason-${item.id}`}
                        rows={3}
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="Jelaskan kekurangan bukti/sertifikat agar mahasiswa dapat memperbaikinya..."
                        required
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button className={SECONDARY_BUTTON} type="submit" disabled={isBusy}>
                        {isBusy ? "Menyimpan..." : "Konfirmasi Penolakan"}
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
