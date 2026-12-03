import './StatusBadge.css'

// Covers RegistrationStatus, AchievementStatus and InviteStatus from the Prisma schema
const STATUSES = {
  PENDING: ['Menunggu', 'warning'],
  ACCEPTED: ['Diterima', 'success'],
  VERIFIED: ['Terverifikasi', 'success'],
  COMPLETED: ['Selesai', 'info'],
  REJECTED: ['Ditolak', 'danger'],
  DECLINED: ['Ditolak', 'danger'],
  CANCELLED: ['Dibatalkan', 'muted'],
}

export default function StatusBadge({ status }) {
  const [label, tone] = STATUSES[status] ?? [status, 'muted']
  return <span className={`status-badge ${tone}`}>{label}</span>
}
