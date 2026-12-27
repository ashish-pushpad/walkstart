import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api } from '../services/api/client'
import { categories } from '../constants/categories'
import { handleCoverImageChange } from '../utils/images'
import type { User } from '../types'

export function EditPlacePage({ user }: { user: User | null }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [loading, setLoading] = useState(false)
  const [coverImageOverride, setCoverImageOverride] = useState<{ placeId: string; image: string } | null>(null)
  const { data: place, isLoading } = useQuery({ queryKey: ['place', id], queryFn: () => api(`/places/${id}`), enabled: !!id })
  const coverImage = coverImageOverride?.placeId === place?.id ? coverImageOverride?.image || '' : place?.coverImage || ''
  if (!user) return <Navigate to="/login" />
  if (isLoading) return <main className="page-section"><div className="detail-skeleton" /></main>
  if (!place) return <Navigate to="/explore" />
  if (place.contributor.id !== user.id) return <Navigate to={`/places/${id}`} />
  const placeId = place.id

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    const fd = new FormData(e.currentTarget)
    try {
      await api(`/places/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: String(fd.get('name')),
          description: String(fd.get('description')),
          category: String(fd.get('category')),
          city: String(fd.get('city')),
          address: String(fd.get('address')),
          coverImage,
          googleMapsUrl: String(fd.get('googleMapsUrl') || ''),
        }),
      })
      qc.invalidateQueries({ queryKey: ['place', id] })
      qc.invalidateQueries({ queryKey: ['places'] })
      toast.success('Place updated')
      navigate(`/places/${id}`)
    } catch (error: any) {
      toast.error(error.message)
    } finally {
      setLoading(false)
    }
  }
  return (
    <main className="page-section form-page">
      <div className="explore-heading"><div><span className="kicker">MY CONTRIBUTION</span><h1>Edit place</h1></div></div>
      <form className="place-form" onSubmit={save}>
        <div className="form-grid">
          <label>Place name<input name="name" required defaultValue={place.name} /></label>
          <label>Category<select name="category" required defaultValue={place.category}>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
          <label>City<input name="city" required defaultValue={place.city} /></label>
          <label>Address or area<input name="address" required defaultValue={place.address} /></label>
          <label className="full">Description<textarea name="description" required minLength={10} rows={5} defaultValue={place.description} /></label>
          <label>Upload cover image<input name="coverImageFile" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e => handleCoverImageChange(e, image => setCoverImageOverride({ placeId, image }))} /></label>
          <label>Google Maps URL<input name="googleMapsUrl" type="url" defaultValue={place.googleMapsUrl || ''} /></label>
          {coverImage && <img className="cover-image-preview" src={coverImage} alt="Cover image preview" />}
        </div>
        <button className="button primary" disabled={loading}>{loading ? 'Saving…' : 'Save changes'}</button>
      </form>
    </main>
  )
}
