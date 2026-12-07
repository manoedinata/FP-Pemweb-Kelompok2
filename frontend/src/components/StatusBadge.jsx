
// Covers RegistrationStatus, AchievementStatus and InviteStatus from the Prisma schema, plus the account states shown to admins
const STATUSES = {
  PENDING: ['Menunggu', 'bg-warning-soft text-warning'],
  ACCEPTED: ['Diterima', 'bg-success-soft text-success'],
  VERIFIED: ['Terverifikasi', 'bg-success-soft text-success'],
  COMPLETED: ['Selesai', 'bg-accent-soft text-accent'],
  REJECTED: ['Ditolak', 'bg-danger-soft text-danger'],
  DECLINED: ['Ditolak', 'bg-danger-soft text-danger'],
  CANCELLED: ['Dibatalkan', 'bg-raised text-fg-secondary'],
  ACTIVE: ['Aktif', 'bg-success-soft text-success'],
  INACTIVE: ['Nonaktif', 'bg-danger-soft text-danger'],
  ADMIN: ['Admin', 'bg-accent-soft text-accent'],
}

export default function StatusBadge({ status }) {
  const [label, tone] = STATUSES[status] ?? [status, 'bg-raised text-fg-secondary']
  return <span className={`inline-block rounded-tag px-2 py-0.5 text-xs/4 font-medium whitespace-nowrap ${tone}`}>{label}</span>
}
