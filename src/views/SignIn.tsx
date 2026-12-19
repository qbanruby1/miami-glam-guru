import { useState, type FormEvent } from 'react'
import { Monogram } from '../components/Monogram'
import { Disclaimer } from '../components/ui'
import { supabase } from '../lib/supabase'

type Mode = 'password' | 'magic' | 'create'

export function SignIn() {
  const [mode, setMode] = useState<Mode>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const redirectTo = `${window.location.origin}${window.location.pathname}`

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setNotice(null)
    const trimmed = email.trim()
    if (!trimmed) {
      setError('Enter the email for this private library.')
      return
    }
    if (mode === 'create' && password !== confirm) {
      setError('Those passwords do not match.')
      return
    }
    setPending(true)
    try {
      if (mode === 'magic') {
        const { error: magicError } = await supabase.auth.signInWithOtp({
          email: trimmed,
          options: { emailRedirectTo: redirectTo, shouldCreateUser: false },
        })
        if (magicError) throw magicError
        setNotice('Check your email for the sign-in link. Open it in this same browser.')
      } else if (mode === 'create') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmed,
          password,
          options: { emailRedirectTo: redirectTo },
        })
        if (signUpError) throw signUpError
        if (!data.session) {
          setNotice('Check your email to confirm the account, then sign in.')
          setMode('password')
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmed,
          password,
        })
        if (signInError) throw signInError
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not sign in.')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="gate">
      <Monogram size={248} hero />
      <p className="kicker">Members only</p>
      <h1>Private Client Access</h1>
      <p className="wordmark">Miami Glam Guru</p>
      <p className="tagline">
        <span>Beauty with intelligence.</span>
        <span>Glamour with confidence.</span>
        <span>Luxury with strategy.</span>
        <span>Wellness with purpose.</span>
      </p>
      <form className="card deco" onSubmit={onSubmit}>
        <div className="mode-switch" role="group" aria-label="Sign-in method">
          <button type="button" aria-pressed={mode === 'password'} onClick={() => setMode('password')}>
            Password
          </button>
          <button type="button" aria-pressed={mode === 'magic'} onClick={() => setMode('magic')}>
            Magic link
          </button>
        </div>
        <label className="field">
          <span>Email</span>
          <input
            type="email"
            autoComplete="username"
            inputMode="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        {mode !== 'magic' ? (
          <label className="field">
            <span>Password</span>
            <input
              type="password"
              autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
              minLength={mode === 'create' ? 8 : 6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
        ) : null}
        {mode === 'create' ? (
          <label className="field">
            <span>Confirm password</span>
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              required
            />
          </label>
        ) : null}
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="form-note" role="status">
            {notice}
          </p>
        ) : null}
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? 'One moment' : mode === 'magic' ? 'Email me a link' : mode === 'create' ? 'Create account' : 'Enter'}
        </button>
        {mode === 'create' ? (
          <button className="text-btn" type="button" onClick={() => setMode('password')}>
            Back to sign in
          </button>
        ) : (
          <button className="text-btn" type="button" onClick={() => setMode('create')}>
            Create your account
          </button>
        )}
      </form>
      <Disclaimer />
    </main>
  )
}
