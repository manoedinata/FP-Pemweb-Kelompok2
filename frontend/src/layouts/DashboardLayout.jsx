import TabLayout from './TabLayout.jsx'

const TABS = [
  ['pendaftaran', 'Pendaftaran'],
  ['tersimpan', 'Tersimpan'],
  ['prestasi', 'Prestasi'],
  ['penyelenggara', 'Penyelenggara'],
]

export default function DashboardLayout() {
  return <TabLayout title="Dashboard" tabs={TABS} />
}
