import { createContext, useContext } from 'react'

// Kept apart from BookmarkProvider.jsx so that file only exports a component (Vite fast refresh)
export const BookmarksContext = createContext(null)

// { status, isBookmarked(activityId), isPending(activityId), toggle(activityId), reload() }
// status: 'idle' (guest or admin: no bookmarks) | 'loading' | 'ready' | 'error'
export function useBookmarks() {
  return useContext(BookmarksContext)
}
