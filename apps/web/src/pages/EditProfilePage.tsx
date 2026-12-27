import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '../services/api/client'
import type { User } from '../types'

export function EditProfilePage({ user }: { user: User | null }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [loading, setLoading] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    const fd = new FormData(e.currentTarget)
    try {
      const updated = await api('/users/me', {
        method: 'PUT',
        body: JSON.stringify({
          name: String(fd.get('name')),
          bio: String(fd.get('bio') || ''),
          city: String(fd.get('city') || ''),
          avatar: String(fd.get('avatar') || ''),
        }),
      })
      const nextUser = { ...user, ...updated }
      localStorage.setItem('walkstart_user', JSON.stringify(nextUser))
      qc.invalidateQueries({ queryKey: ['profile'] })
      toast.success('Profile updated')
      navigate(`/users/${user?.id}`)
    } catch (error: any) {
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }
  if (!user) return <Navigate to="/login" />
  return (
    <main className="page-section form-page">
      <div className="explore-heading"><div><span className="kicker">MY PROFILE</span><h1>Edit profile</h1></div></div>
      <form className="place-form" onSubmit={submit}>
        <div className="form-grid">
          <label>Full name<input name="name" required defaultValue={user.name} /></label>
          <label>City<input name="city" defaultValue={user.city || ''} /></label>
          <label>Profile photo URL<input name="avatar" type="url" defaultValue={user.avatar || ''} /></label>
          <label className="full">Short bio<textarea name="bio" rows={4} defaultValue={user.bio || ''} /></label>
        </div>
        <button className="button primary" disabled={loading}>{loading ? 'Saving…' : 'Save profile'}</button>
      </form>
    </main>
  )
}
