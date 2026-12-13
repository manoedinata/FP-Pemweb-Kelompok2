import { createContext, useContext } from 'react'

// Kept apart from AuthContext.jsx so that file only exports a component (Vite fast refresh)
export const AuthContext = createContext(null)

export function useAuth() {
  return useContext(AuthContext)
}
