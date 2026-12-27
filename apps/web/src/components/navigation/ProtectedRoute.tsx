import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import type { User } from '../../types'

export function ProtectedRoute({ user, children }: { user: User | null; children: ReactNode }) {
  return user ? <>{children}</> : <Navigate to="/login" />
}
