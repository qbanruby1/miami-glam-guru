import { lazy, Suspense } from 'react'
import { useAuth } from './auth/AuthProvider'
import { Monogram } from './components/Monogram'
import { SignIn } from './views/SignIn'

const SignedInApp = lazy(() => import('./signed-in/SignedInApp').then((module) => ({ default: module.SignedInApp })))

export function App() {
  const { ready, session, preview } = useAuth()
  if (!ready && !preview) return <Splash />
  if (!session && !preview) return <SignIn />
  return (
    <Suspense fallback={<Splash />}>
      <SignedInApp />
    </Suspense>
  )
}

function Splash() {
  return (
    <div className="gate">
      <Monogram size={200} hero />
      <p className="kicker">Miami Glam Guru</p>
    </div>
  )
}
