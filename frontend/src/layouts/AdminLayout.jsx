import TabLayout from './TabLayout.jsx'

const TABS = [
  ['.', 'Verifikasi Prestasi'],
  ['moderasi', 'Moderasi'],
  ['pengguna', 'Pengguna'],
]

export default function AdminLayout() {
  return <TabLayout title="Admin" tabs={TABS} />
}
