import { useEffect, useState, type PropsWithChildren } from 'react'
import { authenticate, clearSession, restoreSession, type ApiUser } from '../lib/api'
import type { UserProfile, WorkspaceRole, ProfileStatus } from '../types/roles'
import { AuthContext, type AuthContextValue, type SignUpResult } from './auth-context'

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<ApiUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [initializationError, setInitializationError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    const handleExpired = () => setUser(null)
    window.addEventListener('hmf:auth-expired', handleExpired)
    void restoreSession().then((restored) => { if (mounted) setUser(restored) })
      .catch(() => {
        if (!mounted) return
        setInitializationError('Could not restore your session. Please try signing in again.')
      })
      .finally(() => { if (mounted) setLoading(false) })

    return () => {
      mounted = false
      window.removeEventListener('hmf:auth-expired', handleExpired)
    }
  }, [])

  const profile: UserProfile | null = user ? {
    userId: user.id, displayName: user.name, role: user.role as WorkspaceRole, status: user.status as ProfileStatus,
  } : null

  async function signUp(name: string, email: string, password: string, rememberMe: boolean, role: WorkspaceRole, adminCode?: string): Promise<SignUpResult> {
    setUser(await authenticate('/auth/register', { name, email, password, remember_me: rememberMe, role, admin_code: adminCode }))
    return { emailConfirmationRequired: false }
  }

  async function signIn(email: string, password: string, rememberMe: boolean): Promise<ApiUser> {
    const signedIn = await authenticate('/auth/login', { email, password, remember_me: rememberMe })
    setUser(signedIn)
    return signedIn
  }

  async function signOut(): Promise<void> {
    try { await clearSession() } finally { setUser(null) }
  }

  const value: AuthContextValue = {
    user,
    profile,
    loading,
    profileLoading: false,
    profileError: null,
    configured: true,
    initializationError,
    signUp,
    signIn,
    signOut,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
