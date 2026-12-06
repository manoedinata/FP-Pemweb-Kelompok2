// Whether the internal registration of an activity can take a new registration right now.
// Mirrors the checks in POST /api/activities/:id/registrations, which stays the source of truth.
export function getRegistrationState(activity) {
  const now = Date.now()
  const deadlineMs = activity.registrationDeadline ? new Date(activity.registrationDeadline).getTime() : null
  const isPastDeadline = deadlineMs !== null && !Number.isNaN(deadlineMs) && deadlineMs < now
  const activeCount = activity.activeRegistrationsCount ?? activity._count?.registrations ?? 0
  const isFull = activity.quota !== null && activity.quota !== undefined && activeCount >= activity.quota

  if (!activity.registrationEnabled) {
    return { label: 'Pendaftaran internal ditutup', isOpen: false }
  }
  if (activity.registrationClosed || isPastDeadline) {
    return { label: 'Pendaftaran ditutup', isOpen: false }
  }
  if (isFull) {
    return { label: 'Kuota penuh', isOpen: false }
  }
  return { label: 'Pendaftaran dibuka', isOpen: true }
}
