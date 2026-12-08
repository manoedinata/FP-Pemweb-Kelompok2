// An activity is over once its end date has passed, or its start date when it has no end date.
// Same rule as GET /api/activities?upcoming=true, so Home and the Dashboard never disagree.
export function isActivityPast(activity, now = Date.now()) {
  const end = new Date(activity.endDate ?? activity.startDate).getTime()
  return !Number.isNaN(end) && end < now
}
