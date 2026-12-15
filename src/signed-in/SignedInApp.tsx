import { LibraryProvider } from '../lib/library'
import { useAuth } from '../auth/AuthProvider'
import { Shell } from './Shell'

export function SignedInApp() {
  const { session } = useAuth()
  const userId = session?.user.id ?? 'preview'
  return (
    <LibraryProvider userId={userId} signedIn={Boolean(session)}>
      <Shell email={session?.user.email ?? null} />
    </LibraryProvider>
  )
}
