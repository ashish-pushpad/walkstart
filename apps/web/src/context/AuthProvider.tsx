import { useState } from 'react'
import type { PropsWithChildren } from 'react'
import { AuthContext } from './authContext'
import type { User } from '../types'

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('walkstart_user')
    return saved ? JSON.parse(saved) as User : null
  })

  function login(nextUser: User, token: string) {
    localStorage.setItem('walkstart_token', token)
    localStorage.setItem('walkstart_user', JSON.stringify(nextUser))
    setUser(nextUser)
  }

  function logout() {
    localStorage.removeItem('walkstart_token')
    localStorage.removeItem('walkstart_user')
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>
}
