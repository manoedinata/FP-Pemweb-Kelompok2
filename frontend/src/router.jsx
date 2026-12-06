import { createBrowserRouter, Navigate } from 'react-router'
import RootLayout from './layouts/RootLayout.jsx'
import DashboardLayout from './layouts/DashboardLayout.jsx'
import AdminLayout from './layouts/AdminLayout.jsx'
import { RequireAdmin, RequireAuth } from './auth/guards.jsx'
import Home from './pages/Home.jsx'
import NotFound from './pages/NotFound.jsx'
import Category from './pages/Category.jsx'
import ActivityDetail from './pages/ActivityDetail.jsx'
import Achievements from './pages/Achievements.jsx'
import AchievementDetail from './pages/AchievementDetail.jsx'
import OrganizationProfile from './pages/OrganizationProfile.jsx'
import UserProfile from './pages/UserProfile.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import MyProfile from './pages/MyProfile.jsx'
import Registrations from './pages/dashboard/Registrations.jsx'
import Bookmarks from './pages/dashboard/Bookmarks.jsx'
import MyAchievements from './pages/dashboard/MyAchievements.jsx'
import Organizations from './pages/dashboard/Organizations.jsx'
import OrganizationDetail from './pages/dashboard/OrganizationDetail.jsx'
import OrganizationMembers from './pages/dashboard/OrganizationMembers.jsx'
import ActivityForm from './pages/dashboard/ActivityForm.jsx'
import ActivityRegistrants from './pages/dashboard/ActivityRegistrants.jsx'
import AchievementQueue from './pages/admin/AchievementQueue.jsx'
import Moderation from './pages/admin/Moderation.jsx'
import Users from './pages/admin/Users.jsx'
import { CATEGORIES } from './lib/categories.js'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      { index: true, element: <Home /> },
      // /cari?q= is the navbar search: same page as a category, without a category filter
      { path: 'cari', element: <Category />, handle: { title: () => 'Cari' } },
      {
        path: 'kategori/:kategori',
        element: <Category />,
        handle: { title: (params) => CATEGORIES.find((c) => c.slug === params.kategori)?.label },
      },
      { path: 'kegiatan/:id', element: <ActivityDetail /> },
      { path: 'apresiasits', element: <Achievements />, handle: { title: () => 'ApresiasITS' } },
      { path: 'apresiasits/:id', element: <AchievementDetail /> },
      { path: 'penyelenggara/:slug', element: <OrganizationProfile />, handle: { title: () => 'Penyelenggara' } },
      { path: 'u/:id', element: <UserProfile />, handle: { title: () => 'Profil Pengguna' } },
      { path: 'login', element: <Login />, handle: { title: () => 'Login' } },
      { path: 'register', element: <Register />, handle: { title: () => 'Daftar Akun' } },
      {
        element: <RequireAuth />,
        children: [
          { path: 'profil', element: <MyProfile />, handle: { title: () => 'Profil Saya' } },
          {
            path: 'dashboard',
            element: <DashboardLayout />,
            children: [
              { index: true, element: <Navigate to="pendaftaran" replace /> },
              { path: 'pendaftaran', element: <Registrations /> },
              { path: 'tersimpan', element: <Bookmarks /> },
              { path: 'prestasi', element: <MyAchievements /> },
              { path: 'penyelenggara', element: <Organizations /> },
              { path: 'penyelenggara/:orgId', element: <OrganizationDetail /> },
              { path: 'penyelenggara/:orgId/anggota', element: <OrganizationMembers /> },
              { path: 'penyelenggara/:orgId/kegiatan/baru', element: <ActivityForm /> },
              { path: 'penyelenggara/:orgId/kegiatan/:activityId/edit', element: <ActivityForm /> },
              { path: 'penyelenggara/:orgId/kegiatan/:activityId/pendaftar', element: <ActivityRegistrants /> },
            ],
          },
        ],
      },
      {
        element: <RequireAdmin />,
        children: [
          {
            path: 'admin',
            element: <AdminLayout />,
            children: [
              { index: true, element: <AchievementQueue /> },
              { path: 'moderasi', element: <Moderation /> },
              { path: 'pengguna', element: <Users /> },
            ],
          },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
])
