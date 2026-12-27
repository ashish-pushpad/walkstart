import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { api } from '../services/api/client'
import { Logo } from '../components/layout/Logo'
import type { User } from '../types'

export function AuthPage({ mode, login }: { mode: 'login' | 'register'; login: (user: User, token: string) => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState(mode === 'login' ? '' : '')
  const [password, setPassword] = useState('')
  const [city, setCity] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  async function submit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const data = await api(`/auth/${mode}`, { method: 'POST', body: JSON.stringify(mode === 'register' ? { name, email, password, city } : { email, password }) })
      login(data.user, data.token)
      toast.success(mode === 'register' ? 'Welcome to Walkstart' : 'Welcome back')
      navigate('/explore')
    } catch (error: any) { toast.error(error.message) }
    finally { setLoading(false) }
  }
  return (
    <main className="auth-page">
      <section className="auth-card">
        <Logo />
        <div className="auth-heading"><span className="kicker">{mode === 'login' ? 'GOOD TO SEE YOU' : 'JOIN THE COMMUNITY'}</span><h1>{mode === 'login' ? 'Welcome back.' : 'Start discovering.'}</h1></div>
        <form onSubmit={submit}>
          {mode === 'register' && <label>Full name<input required minLength={2} value={name} onChange={e => setName(e.target.value)} placeholder="Your name" /></label>}
          <label>Email<input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>
          {mode === 'register' && <label>City<input value={city} onChange={e => setCity(e.target.value)} placeholder="Mumbai" /></label>}
          <label>Password<input required type="password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" /></label>
          <button className="button primary full" disabled={loading}>{loading ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
        </form>
        <p className="auth-switch">{mode === 'login' ? 'New to Walkstart?' : 'Already have an account?'} <Link to={mode === 'login' ? '/register' : '/login'}>{mode === 'login' ? 'Create an account' : 'Log in'}</Link></p>
      </section>
      <aside className="auth-aside"><blockquote>“The best places are rarely the ones with the biggest sign.”</blockquote></aside>
    </main>
  )
}
