import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import BookmarkButton from "../components/BookmarkButton.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Loading from "../components/Loading.jsx";
import RegistrationButton from "../components/RegistrationButton.jsx";
import { api } from "../lib/api.js";
import { CATEGORIES } from "../lib/categories.js";
import { formatDateRange } from "../lib/format.js";

const dateTimeFormat = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatDeadline(value) {
  if (!value) return "Tidak ditentukan";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Tidak ditentukan";
  return dateTimeFormat.format(date);
}

function getRegistrationState(activity) {
  const now = Date.now();
  const deadlineMs = activity.registrationDeadline
    ? new Date(activity.registrationDeadline).getTime()
    : null;
  const isPastDeadline =
    deadlineMs !== null && !Number.isNaN(deadlineMs) && deadlineMs < now;
  const activeCount =
    activity.activeRegistrationsCount ?? activity._count?.registrations ?? 0;
  const isFull =
    activity.quota !== null &&
    activity.quota !== undefined &&
    activeCount >= activity.quota;

  if (!activity.registrationEnabled) {
    return { label: "Pendaftaran internal ditutup", isOpen: false };
  }
  if (activity.registrationClosed || isPastDeadline) {
    return { label: "Pendaftaran ditutup", isOpen: false };
  }
  if (isFull) {
    return { label: "Kuota penuh", isOpen: false };
  }
  return { label: "Pendaftaran dibuka", isOpen: true };
}

export default function ActivityDetail() {
  const { id } = useParams();
  const [activity, setActivity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadDetail() {
      setLoading(true);
      setError("");
      setNotFound(false);
      try {
        const data = await api(`/activities/${id}`);
        if (!active) return;
        setActivity(data?.activity ?? null);
      } catch (err) {
        if (!active) return;
        if (err?.status === 404) {
          setNotFound(true);
          setActivity(null);
        } else {
          setError(err?.message ?? "Gagal memuat detail kegiatan");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDetail();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <Loading />;

  if (notFound || (!error && !activity)) {
    return (
      <div className="space-y-4">
        <EmptyState
          title="Kegiatan tidak ditemukan"
          description="Kegiatan yang kamu cari tidak tersedia atau sudah disembunyikan."
        />
        <div>
          <Link to="/">Kembali ke Beranda</Link>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <EmptyState title="Gagal memuat detail kegiatan" description={error} />
        <div>
          <Link to="/">Kembali ke Beranda</Link>
        </div>
      </div>
    );
  }

  const category = CATEGORIES.find((c) => c.value === activity.category);
  const regState = getRegistrationState(activity);
  const activeCount =
    activity.activeRegistrationsCount ?? activity._count?.registrations ?? 0;
  const quotaLabel =
    activity.quota !== null && activity.quota !== undefined
      ? `${activeCount} / ${activity.quota} pendaftar aktif`
      : `${activeCount} pendaftar aktif (tanpa batas kuota)`;

  return (
    <article className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-fg-secondary">
        <Link to={category ? `/kategori/${category.slug}` : "/"}>
          &larr;{" "}
          {category ? `Kembali ke ${category.label}` : "Kembali ke Beranda"}
        </Link>
        {category && <span>{category.label}</span>}
      </div>

      <header className="space-y-4">
        {activity.posterUrl && (
          <img
            src={activity.posterUrl}
            alt={activity.title}
            className="max-h-96 w-full object-cover"
          />
        )}

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <h1>{activity.title}</h1>
            {activity.organization && (
              <p className="text-fg-secondary">
                Penyelenggara:{" "}
                <Link to={`/penyelenggara/${activity.organization.slug}`}>
                  {activity.organization.name}
                </Link>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <BookmarkButton activityId={activity.id} />
            <RegistrationButton activity={activity} />
          </div>
        </div>

        <p className="text-fg-secondary">{activity.summary}</p>
      </header>

      <section
        aria-label="Informasi kegiatan"
        className="grid gap-4 sm:grid-cols-2"
      >
        <div>
          <h2 className="text-sm font-medium text-fg-secondary">Pelaksanaan</h2>
          <p>{formatDateRange(activity.startDate, activity.endDate)}</p>
        </div>

        <div>
          <h2 className="text-sm font-medium text-fg-secondary">
            Status Pendaftaran
          </h2>
          <p>{regState.label}</p>
        </div>

        <div>
          <h2 className="text-sm font-medium text-fg-secondary">
            Batas Pendaftaran
          </h2>
          <p>{formatDeadline(activity.registrationDeadline)}</p>
        </div>

        <div>
          <h2 className="text-sm font-medium text-fg-secondary">
            Kuota & Pendaftar Aktif
          </h2>
          <p>{quotaLabel}</p>
        </div>

        {activity.location && (
          <div>
            <h2 className="text-sm font-medium text-fg-secondary">
              Lokasi / Tautan
            </h2>
            <p>{activity.location}</p>
          </div>
        )}

        {activity.contactPerson && (
          <div>
            <h2 className="text-sm font-medium text-fg-secondary">
              Narahubung
            </h2>
            <p>{activity.contactPerson}</p>
          </div>
        )}
      </section>

      <section aria-label="Deskripsi lengkap" className="space-y-2">
        <h2>Deskripsi</h2>
        <p className="whitespace-pre-line">{activity.description}</p>
      </section>

      {activity.requirements && (
        <section aria-label="Persyaratan" className="space-y-2">
          <h2>Persyaratan</h2>
          <p className="whitespace-pre-line">{activity.requirements}</p>
        </section>
      )}

      {activity.externalUrl && (
        <section aria-label="Tautan eksternal" className="space-y-2">
          <h2>Tautan Eksternal</h2>
          <p>
            <a
              href={activity.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {activity.externalUrl}
            </a>
          </p>
        </section>
      )}
    </article>
  );
}
