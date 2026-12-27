import { useNavigate, Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bookmark, Camera, Heart, MapPin } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../../services/api/client'
import type { Place, User } from '../../types'

export function PlaceCard({ place, compact = false, user }: { place: Place; compact?: boolean; user: User | null }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: savedPlaces = [] } = useQuery<Place[]>({ queryKey: ['saved-places', user?.id], queryFn: () => api('/saved-places'), enabled: !!user })
  const isSaved = !!place.saved || savedPlaces.some(savedPlace => savedPlace.id === place.id)
  const save = useMutation({
    mutationFn: () => api(`/saved-places/${place.id}`, { method: isSaved ? 'DELETE' : 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['saved-places'] })
      qc.invalidateQueries({ queryKey: ['place', place.id] })
    },
    onError: (error: Error) => toast.error(error.message),
  })
  return (
    <article className={compact ? 'place-card compact' : 'place-card'}>
      <Link to={`/places/${place.id}`} className="place-card-main">
        <div className="place-image">
          {place.coverImage ? <img src={place.coverImage} alt={place.name} /> : <div className="image-fallback"><Camera /></div>}
          <span className="category-pill">{place.category}</span>
        </div>
        <div className="place-body">
          <div className="place-title-row"><h3>{place.name}</h3><span className="love"><Heart size={15} /> {place._count?.likes ?? 0}</span></div>
          <p className="place-location"><MapPin size={14} /> {place.city}{place.distanceKm !== undefined && <span className="place-distance">{place.distanceKm < 1 ? `${Math.round(place.distanceKm * 1000)} m` : `${place.distanceKm.toFixed(1)} km away`}</span>}</p>
          {!compact && <p className="place-description">{place.description}</p>}
        </div>
      </Link>
      <div className="place-card-footer">
        <Link className="contributor" to={`/users/${place.contributor.id}`}><span className="mini-avatar">{place.contributor.name.slice(0, 1)}</span><span>Shared by <b>{place.contributor.name}</b></span></Link>
        <button className={isSaved ? 'card-save active' : 'card-save'} onClick={() => user ? save.mutate() : navigate('/login')} aria-label={isSaved ? 'Remove saved place' : 'Save place'} aria-pressed={isSaved} title={isSaved ? 'Remove saved place' : 'Save place'} disabled={save.isPending}>
          <Bookmark size={17} fill={isSaved ? 'currentColor' : 'none'} />
        </button>
      </div>
    </article>
  )
}
