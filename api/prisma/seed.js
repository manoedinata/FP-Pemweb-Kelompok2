// Demo data for development and the final demo (Brief §9). Run: npm run db:seed -w api
// Refuses to touch a database that already has users; pass --reset to wipe everything first.
import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { prisma } from '../_lib/prisma.js'

// one password for every demo account, listed in README.md
const PASSWORD = 'demo12345'
const DAY = 24 * 60 * 60 * 1000
// dates relative to today, so "open" and "past" stay true whenever the seed runs
const days = (n, hour = 9) => {
  const d = new Date(Date.now() + n * DAY)
  d.setUTCHours(hour - 7, 0, 0, 0) // WIB
  return d
}
const poster = (seed) => `https://picsum.photos/seed/${seed}/800/600`

async function reset() {
  // children first: Registration uses onDelete: Restrict
  await prisma.registration.deleteMany()
  await prisma.bookmark.deleteMany()
  await prisma.achievement.deleteMany()
  await prisma.organizationInvite.deleteMany()
  await prisma.activity.deleteMany()
  await prisma.organizationMember.deleteMany()
  await prisma.organization.deleteMany()
  await prisma.user.deleteMany()
}

async function main() {
  if (process.argv.includes('--reset')) await reset()
  else if (await prisma.user.count()) {
    console.error('Database sudah berisi data. Jalankan dengan --reset untuk menghapus semua data lalu seed ulang.')
    process.exitCode = 1
    return
  }

  const passwordHash = await bcrypt.hash(PASSWORD, 10)
  const user = (data) => prisma.user.create({ data: { passwordHash, ...data } })

  const admin = await user({ name: 'Admin StudentHub', nrp: 'ADMIN001', email: 'admin@studenthub.its.ac.id', role: 'ADMIN' })
  const [andi, bunga, citra, dimas, eka] = await Promise.all([
    user({ name: 'Andi Pratama', nrp: '5025231001', email: 'andi@student.its.ac.id', department: 'Teknik Informatika', batchYear: 2023, bio: 'Suka ngoding dan ikut lomba.' }),
    user({ name: 'Bunga Lestari', nrp: '5026231002', email: 'bunga@student.its.ac.id', department: 'Sistem Informasi', batchYear: 2023 }),
    user({ name: 'Citra Maharani', nrp: '5024221003', email: 'citra@student.its.ac.id', department: 'Teknik Elektro', batchYear: 2022 }),
    user({ name: 'Dimas Saputra', nrp: '5009241004', email: 'dimas@student.its.ac.id', department: 'Teknik Mesin', batchYear: 2024 }),
    user({ name: 'Eka Wulandari', nrp: '5012231005', email: 'eka@student.its.ac.id', department: 'Desain Komunikasi Visual', batchYear: 2023 }),
  ])

  const org = (data, owner, others) => prisma.organization.create({
    data: {
      ...data,
      members: { create: [{ userId: owner.id, role: 'OWNER' }, ...others.map((u) => ({ userId: u.id, role: 'MEMBER' }))] },
    },
  })
  const [hmit, bem, robotika] = await Promise.all([
    org({ name: 'HMIT ITS', slug: 'hmit-its', description: 'Himpunan Mahasiswa Teknologi Informasi ITS.', contact: '@hmit_its' }, andi, [bunga]),
    org({ name: 'BEM ITS', slug: 'bem-its', description: 'Badan Eksekutif Mahasiswa Institut Teknologi Sepuluh Nopember.', contact: '@bemits' }, citra, [andi, eka]),
    org({ name: 'Tim Robotika ITS', slug: 'tim-robotika-its', description: 'Tim riset dan kompetisi robotika ITS.', contact: 'robotika@its.ac.id' }, dimas, []),
  ])
  await prisma.organizationInvite.create({ data: { organizationId: robotika.id, userId: citra.id, invitedById: dimas.id } })

  // registration states: open (with or without quota), closed manually, past deadline, no internal registration, already over
  const open = { registrationEnabled: true, registrationDeadline: days(10, 23) }
  const variants = [
    { start: 14, reg: { ...open, quota: 50 } },
    { start: 21, reg: { ...open, quota: 3 } },
    { start: 7, reg: { registrationEnabled: true, registrationClosed: true } },
    { start: 5, reg: { registrationEnabled: true, registrationDeadline: days(-2, 23) } },
    { start: 30, reg: { externalUrl: 'https://www.its.ac.id' } },
    { start: -10, reg: { registrationEnabled: true, registrationDeadline: days(-15, 23) } },
  ]
  const titles = {
    EVENT: ['ITS Expo 2026', 'Malam Keakraban Informatika', 'Gerigi ITS', 'Pentas Seni Mahasiswa', 'Bakti Sosial Kampung Keputih', 'Dies Natalis ITS'],
    SCHOLARSHIP: ['Beasiswa Prestasi ITS', 'Beasiswa Bank Indonesia', 'Beasiswa Djarum Plus', 'Beasiswa Tanoto Foundation', 'Beasiswa LPDP S2 Dalam Negeri', 'Beasiswa Alumni ITS'],
    SEMINAR: ['Seminar Karier di Dunia AI', 'Talkshow Startup Founder', 'Workshop UI/UX untuk Pemula', 'Seminar Keamanan Siber', 'Talkshow Studi Lanjut ke Luar Negeri', 'Seminar Energi Terbarukan'],
    COMPETITION: ['Gemastik XIX', 'Kontes Robot Indonesia', 'Hackathon Smart City', 'Lomba Karya Tulis Ilmiah', 'Business Plan Competition', 'Lomba Desain Poster'],
  }
  const orgs = [hmit, bem, robotika]
  const creators = { [hmit.id]: andi, [bem.id]: citra, [robotika.id]: dimas }
  const activities = []
  for (const [category, list] of Object.entries(titles)) {
    for (const [i, title] of list.entries()) {
      const { start, reg } = variants[i]
      const organization = orgs[(i + category.length) % orgs.length]
      activities.push(await prisma.activity.create({
        data: {
          organizationId: organization.id,
          createdById: creators[organization.id].id,
          title,
          category,
          posterUrl: poster(`${category}-${i}`),
          summary: `${title} oleh ${organization.name}. Terbuka untuk seluruh mahasiswa ITS.`,
          description: `${title} adalah kegiatan ${category.toLowerCase()} yang diselenggarakan oleh ${organization.name}.\n\nIkuti kegiatan ini untuk menambah pengalaman, relasi, dan portofolio selama kuliah.`,
          requirements: category === 'SCHOLARSHIP' ? 'Mahasiswa aktif ITS\nIPK minimal 3.00\nTidak sedang menerima beasiswa lain' : 'Mahasiswa aktif ITS',
          startDate: days(start),
          endDate: days(start + (category === 'SCHOLARSHIP' ? 0 : 1), 16),
          location: i % 2 ? 'Zoom (link dikirim lewat email)' : 'Gedung Research Center ITS',
          contactPerson: `${creators[organization.id].name} (0812-0000-000${i})`,
          ...reg,
        },
      }))
    }
  }

  // activities[i] with variant 0/1 are open, 5 is already over
  const register = (activity, student, status, note) => prisma.registration.create({ data: { activityId: activity.id, userId: student.id, status, note } })
  const [ev, sc, se, co] = [0, 6, 12, 18]
  await Promise.all([
    register(activities[ev], bunga, 'PENDING', 'Siap jadi panitia juga kalau dibutuhkan.'),
    register(activities[ev], eka, 'ACCEPTED'),
    register(activities[ev + 1], andi, 'ACCEPTED'),
    register(activities[ev + 1], dimas, 'ACCEPTED'),
    register(activities[ev + 1], citra, 'PENDING'),
    register(activities[sc], eka, 'REJECTED'),
    register(activities[sc], dimas, 'CANCELLED'),
    register(activities[se], andi, 'PENDING'),
    register(activities[se + 5], bunga, 'COMPLETED'),
    register(activities[co + 5], eka, 'COMPLETED'),
    register(activities[co], citra, 'ACCEPTED'),
  ])
  await prisma.bookmark.createMany({
    data: [{ activityId: activities[co].id, userId: andi.id }, { activityId: activities[sc + 1].id, userId: bunga.id }],
  })

  const certificate = 'https://drive.google.com/file/d/contoh-sertifikat/view'
  const achievement = (student, data, status, extra = {}) => prisma.achievement.create({
    data: {
      userId: student.id,
      certificateUrl: certificate,
      photoUrl: poster(`prestasi-${data.title}`),
      status,
      ...(status !== 'PENDING' && { verifiedById: admin.id, reviewedAt: days(-1) }),
      ...data,
      ...extra,
    },
  })
  await Promise.all([
    achievement(andi, { title: 'Juara 1 Gemastik Pengembangan Perangkat Lunak', competitionName: 'Gemastik XVIII', competitionOrganizer: 'Puspresnas Kemendikbudristek', level: 'NATIONAL', rank: 'Juara 1', date: days(-60), description: 'Membangun aplikasi pemantau kualitas air untuk petambak.' }, 'VERIFIED'),
    achievement(citra, { title: 'Medali Emas Kontes Robot Asia Pasifik', competitionName: 'ABU Robocon', competitionOrganizer: 'Asia-Pacific Broadcasting Union', level: 'INTERNATIONAL', rank: 'Medali Emas', date: days(-120) }, 'VERIFIED'),
    achievement(eka, { title: 'Juara 2 Lomba Poster Hari Pahlawan', competitionName: 'Lomba Poster Kota Surabaya', competitionOrganizer: 'Pemkot Surabaya', level: 'REGIONAL', rank: 'Juara 2', date: days(-25) }, 'VERIFIED'),
    achievement(bunga, { title: 'Best Paper Seminar Nasional Sistem Informasi', competitionName: 'SNSI 2026', competitionOrganizer: 'Departemen Sistem Informasi ITS', level: 'INSTITUTE', rank: 'Best Paper', date: days(-40) }, 'VERIFIED'),
    achievement(dimas, { title: 'Juara 3 Lomba Desain Mesin', competitionName: 'Mechanical Design Competition', competitionOrganizer: 'HMM ITS', level: 'DEPARTMENT', rank: 'Juara 3', date: days(-15) }, 'PENDING'),
    achievement(andi, { title: 'Finalis Hackathon Smart City', competitionName: 'Hackathon Smart City', competitionOrganizer: 'Diskominfo Jatim', level: 'REGIONAL', rank: 'Finalis', date: days(-10) }, 'PENDING'),
    achievement(eka, { title: 'Juara Favorit Lomba Fotografi', competitionName: 'Lensa Kampus', competitionOrganizer: 'UKM Fotografi ITS', level: 'INSTITUTE', rank: 'Juara Favorit', date: days(-30) }, 'REJECTED', { rejectionReason: 'Sertifikat tidak terbaca. Unggah ulang dengan resolusi lebih tinggi.' }),
  ])

  console.log(`Seed selesai: 6 akun, 3 Penyelenggara, ${activities.length} kegiatan, 11 pendaftaran, 7 prestasi. Password semua akun: ${PASSWORD}`)
}

try {
  await main()
} finally {
  await prisma.$disconnect()
}
