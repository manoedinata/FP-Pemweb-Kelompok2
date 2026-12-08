import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { router } from './router.jsx'
import { AuthProvider } from './auth/AuthContext.jsx'
import { BookmarkProvider } from './bookmarks/BookmarkProvider.jsx'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <BookmarkProvider>
        <RouterProvider router={router} />
      </BookmarkProvider>
    </AuthProvider>
  </StrictMode>,
)
