// Logo, or the first letter of the name when there is none
export default function OrgLogo({ organization, size = 'size-12' }) {
  return organization.logoUrl ? (
    <img src={organization.logoUrl} alt="" className={`${size} shrink-0 rounded-control border border-hairline object-cover`} />
  ) : (
    <span className={`${size} inline-flex shrink-0 items-center justify-center rounded-control bg-accent-soft font-medium text-accent`} aria-hidden="true">
      {organization.name.charAt(0).toUpperCase()}
    </span>
  )
}
