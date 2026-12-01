import { useState, type FormEvent } from 'react'
import { useAuth } from '../../contexts/auth-context'
import type { WorkspaceRole } from '../../types/roles'
import '../../styles/AuthScreen.css'

type AuthDialogProps = { onClose?: () => void; onAuthenticated: (message: string) => void }
type AuthMode = 'sign-in' | 'sign-up'

const roles: Array<{ id: WorkspaceRole; label: string; detail: string; initials: string }> = [
  { id: 'customer', label: 'Customer', detail: 'Order meals and groceries', initials: 'CU' },
  { id: 'chef', label: 'Home chef', detail: 'Manage menus and orders', initials: 'CH' },
  { id: 'supplier', label: 'Supplier', detail: 'Manage grocery inventory', initials: 'SU' },
  { id: 'delivery', label: 'Delivery partner', detail: 'View assigned deliveries', initials: 'DP' },
  { id: 'admin', label: 'Administrator', detail: 'Manage platform operations', initials: 'AD' },
]

function passwordMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return 'We could not complete that request. Please try again.'
}

export function AuthDialog({ onAuthenticated }: AuthDialogProps) {
  const { signIn, signUp, signOut, loading } = useAuth()
  const [mode, setMode] = useState<AuthMode>('sign-in')
  const [selectedRole, setSelectedRole] = useState<WorkspaceRole>('customer')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [adminCode, setAdminCode] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode)
    if (nextMode === 'sign-up') setSelectedRole('customer')
    setError('')
    setNotice('')
    setPassword('')
    setConfirmPassword('')
    setAdminCode('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (mode === 'sign-up' && password.length < 12) {
      setError('Use at least 12 characters, including uppercase and lowercase letters and a number.')
      return
    }
    if (mode === 'sign-up' && password !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }
    if (mode === 'sign-up' && !acceptedTerms) {
      setError('Accept the account terms and privacy policy to continue.')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'sign-in') {
        const signedInUser = await signIn(email.trim(), password, rememberMe)
        if (signedInUser.role !== selectedRole) {
          await signOut()
          const actualRole = roles.find((role) => role.id === signedInUser.role)?.label ?? 'approved'
          setError(`This account is authorized for the ${actualRole} workspace. Choose that role and try again.`)
          return
        }
        onAuthenticated(`Welcome back to your ${roles.find((role) => role.id === selectedRole)?.label} workspace.`)
      } else {
        await signUp(name.trim(), email.trim(), password, rememberMe, selectedRole, adminCode || undefined)
        onAuthenticated(selectedRole === 'customer' ? 'Your customer account is ready.' : selectedRole === 'admin' ? 'Your administrator account is ready.' : 'Your partner account request was submitted for approval.')
      }
    } catch (requestError) {
      setError(passwordMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-story" aria-label="Home Made Food community">
        <a className="brand login-brand" href="#home" aria-label="Home Made Food home">
          <span className="brand-mark">H</span><span>Home Made <b>Food</b></span>
        </a>
        <div className="login-story-copy">
          <span className="login-kicker"><i /> One community, many roles</span>
          <h1>Good food begins<br />with people.</h1>
          <p>One secure place for customers, home chefs, suppliers, delivery partners, and platform teams to work together.</p>
        </div>
        <blockquote className="login-quote">
          <span aria-hidden="true">“</span>
          <strong>Every meal tells the story of the person who made it.</strong>
          <small>Home Made Food community</small>
        </blockquote>
      </section>

      <section className="login-panel">
        <div className="mobile-login-brand brand"><span className="brand-mark">H</span><span>Home Made <b>Food</b></span></div>
        <div className="login-box">
          <h2 className="login-title">{mode === 'sign-in' ? 'Welcome back' : 'Create your account'}</h2>
            <p className="login-intro">{mode === 'sign-in' ? 'Choose your role, then sign in to the correct workspace.' : 'Create a customer account or request access as a marketplace partner.'}</p>

          {mode === 'sign-in' ? (
            <div className="role-picker" aria-label="Select account role">
              {roles.map((role) => (
                <button key={role.id} type="button" className={selectedRole === role.id ? 'selected' : ''} aria-pressed={selectedRole === role.id} onClick={() => { setSelectedRole(role.id); setError('') }}>
                  <span className="role-icon">{role.initials}</span>
                  <span><b>{role.label}</b><small>{role.detail}</small></span>
                  <span className="role-check" aria-hidden="true">{selectedRole === role.id ? '✓' : ''}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="signup-role-note"><span className="role-icon">{roles.find((role) => role.id === selectedRole)?.initials}</span><span><b>{roles.find((role) => role.id === selectedRole)?.label}</b><small>{selectedRole === 'customer' ? 'Start ordering meals and groceries.' : selectedRole === 'admin' ? 'First admin only; requires the backend bootstrap code.' : 'Partner accounts stay pending until an administrator approves them.'}</small></span></div>
          )}

          {mode === 'sign-in' && <div className="signing-as"><span>Signing in as</span><b>{roles.find((role) => role.id === selectedRole)?.label}</b></div>}
          {error && <p className="auth-message error" role="alert">{error}</p>}
          {notice && <p className="auth-message success" role="status">{notice}</p>}

          <form className="login-form" onSubmit={handleSubmit}>
            {mode === 'sign-up' && <label>Full name<input type="text" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={120} required /></label>}
            {mode === 'sign-up' && <label>Account type<select value={selectedRole} onChange={(event) => { setSelectedRole(event.target.value as WorkspaceRole); setError('') }}>{roles.map((role) => <option key={role.id} value={role.id}>{role.label}</option>)}</select></label>}
            {mode === 'sign-up' && selectedRole === 'admin' && <label>Admin bootstrap code<input type="password" autoComplete="off" value={adminCode} onChange={(event) => setAdminCode(event.target.value)} required /></label>}
            <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required /></label>
            <label>Password
              <span className="password-field"><input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={mode === 'sign-up' ? 12 : undefined} required /><button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button></span>
            </label>
            {mode === 'sign-up' && <>
              <label>Confirm password<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required /></label>
              <label className="terms-check"><input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} /> I accept the account terms and privacy policy.</label>
            </>}
            {mode === 'sign-in' ? (
              <div className="login-options"><label><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} /> Remember me</label><button className="text-link" type="button" onClick={() => setNotice('Password recovery is not configured yet. Contact the platform administrator.')}>Forgot password?</button></div>
            ) : <label className="login-options"><span>Remember me</span><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} /></label>}
            <button className="button primary login-submit" type="submit" disabled={submitting || loading}>
              {submitting ? (mode === 'sign-in' ? 'Signing in…' : 'Creating account…') : mode === 'sign-in' ? `Sign in to ${roles.find((role) => role.id === selectedRole)?.label} portal  →` : selectedRole === 'customer' ? 'Create customer account →' : selectedRole === 'admin' ? 'Create administrator account →' : `Request ${roles.find((role) => role.id === selectedRole)?.label} access →`}
            </button>
          </form>

          <div className="auth-assurance"><span aria-hidden="true">◇</span><p><b>Protected account access</b><small>Authentication and workspace access are verified by the Home Made Food API.</small></p></div>
          <p className="login-switch">{mode === 'sign-in' ? <>New to Home Made Food? <button type="button" onClick={() => changeMode('sign-up')}>Create an account</button></> : <>Already have an account? <button type="button" onClick={() => changeMode('sign-in')}>Return to sign in</button></>}</p>
        </div>
      </section>
    </main>
  )
}
