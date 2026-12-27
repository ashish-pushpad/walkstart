import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Bookmark, Camera, Heart, MapPin, Navigation } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../services/api/client'
import { SupportUploader } from '../components/places/SupportUploader'
import type { User } from '../types'

export function PlaceDetailsPage({ user }: { user: User | null }) {
  const { id } = useParams()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { data: place, isLoading } = useQuery({ queryKey: ['place', id], queryFn: () => api(`/places/${id}`), enabled: !!id })
  const action = useMutation({
    mutationFn: async (kind: 'like' | 'save' | 'trip') => {
      if (!user) { navigate('/login'); throw new Error('Please log in') }
      if (kind === 'like') return api(`/places/${id}/like`, { method: place?.liked ? 'DELETE' : 'POST' })
      if (kind === 'save') return api(`/saved-places/${id}`, { method: place?.saved ? 'DELETE' : 'POST' })
      return api(`/next-trip/${id}`, { method: place?.inNextTrip ? 'DELETE' : 'POST' })
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['place', id] }); qc.invalidateQueries({ queryKey: ['saved-places'] }); toast.success('Updated') },
    onError: (e: Error) => toast.error(e.message),
  })
  if (isLoading) return <main className="page-section"><div className="detail-skeleton" /></main>
  if (!place) return <Navigate to="/explore" />
  return (
    <main className="detail-page">
      <div className="detail-image">{place.coverImage ? <img src={place.coverImage} alt={place.name} /> : <div className="image-fallback"><Camera /></div>}<div className="detail-overlay"><span className="category-pill">{place.category}</span></div></div>
      <div className="detail-grid">
        <div>
          <div className="detail-heading"><div><p className="place-location"><MapPin size={15} /> {place.city} · {place.address}</p><h1>{place.name}</h1></div></div>
          <p className="detail-description">{place.description}</p>
          <div className="contributor-panel"><Link className="avatar" to={`/users/${place.contributor.id}`}>{place.contributor.name.slice(0,1)}</Link><div><small>Shared by</small><Link to={`/users/${place.contributor.id}`}><b>{place.contributor.name}</b></Link></div></div>
        </div>
        <aside className="detail-actions">
          <button className={place.liked ? 'action-button active' : 'action-button'} onClick={() => action.mutate('like')}><Heart size={18} fill={place.liked ? 'currentColor' : 'none'} /><span>{place._count?.likes ?? 0} love</span></button>
          <button className={place.saved ? 'action-button active' : 'action-button'} onClick={() => action.mutate('save')}><Bookmark size={18} fill={place.saved ? 'currentColor' : 'none'} /><span>{place.saved ? 'Saved' : 'Save place'}</span></button>
          <button className={place.inNextTrip ? 'action-button active' : 'action-button'} onClick={() => action.mutate('trip')}><Navigation size={18} /><span>{place.inNextTrip ? 'In next trip' : 'Add to next trip'}</span></button>
          <SupportUploader place={place} user={user} />
          {user?.id === place.contributor.id && <Link className="button secondary full" to={`/places/${id}/edit`}>Edit place</Link>}
          {place.googleMapsUrl && <a className="button primary full" href={place.googleMapsUrl} target="_blank" rel="noreferrer">Open location <ArrowRight size={16} /></a>}
        </aside>
      </div>
    </main>
  )
}
