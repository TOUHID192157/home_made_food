import { createContext, useContext } from 'react'
import type { ApiUser } from '../lib/api'
import type { UserProfile, WorkspaceRole } from '../types/roles'

export type SignUpResult = {
  emailConfirmationRequired: boolean
}

export type AuthContextValue = {
  user: ApiUser | null
  profile: UserProfile | null
  loading: boolean
  profileLoading: boolean
  profileError: string | null
  configured: boolean
  initializationError: string | null
  signUp: (name: string, email: string, password: string, rememberMe: boolean, role: WorkspaceRole, adminCode?: string) => Promise<SignUpResult>
  signIn: (email: string, password: string, rememberMe: boolean) => Promise<ApiUser>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside an AuthProvider.')
  return context
}
