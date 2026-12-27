import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bookmark, Camera, Heart, MapPin } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../../services/api/client'
import type { Place, User } from '../../types'

export type PlaceCardVariant = 'feed' | 'featured' | 'compact' | 'grid'

function formatDistance(distanceKm: number) {
  return distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(1)} km`
}

export function PlaceCard({
  place,
  compact = false,
  variant,
  user,
  index = 0,
}: {
  place: Place
  compact?: boolean
  variant?: PlaceCardVariant
  user: User | null
  index?: number
}) {
  const mode: PlaceCardVariant = variant ?? (compact ? 'compact' : 'feed')
  const navigate = useNavigate()
  const qc = useQueryClient()
  const lastTapRef = useRef(0)

  const [imgLoaded, setImgLoaded] = useState(false)
  const [imgError, setImgError] = useState(false)
  const [burst, setBurst] = useState(false)
  const [likeBounce, setLikeBounce] = useState(false)
  const [saveBounce, setSaveBounce] = useState(false)

  const { data: savedPlaces = [] } = useQuery<Place[]>({
    queryKey: ['saved-places', user?.id],
    queryFn: () => api('/saved-places'),
    enabled: !!user,
    staleTime: 60_000,
  })
  const isSaved = !!place.saved || savedPlaces.some(savedPlace => savedPlace.id === place.id)
  const [optimisticLiked, setOptimisticLiked] = useState<boolean | null>(null)
  const isLiked = optimisticLiked ?? Boolean(place.liked)
  const baseLikes = place._count?.likes ?? 0
  const displayedLikes = optimisticLiked === null
    ? baseLikes
    : Math.max(0, baseLikes + (optimisticLiked ? 1 : -1) - (place.liked ? 1 : 0))

  const save = useMutation({
    mutationFn: () => api(`/saved-places/${place.id}`, { method: isSaved ? 'DELETE' : 'POST' }),
    onSuccess: () => {
      setSaveBounce(true)
      window.setTimeout(() => setSaveBounce(false), 380)
      qc.invalidateQueries({ queryKey: ['saved-places'] })
      qc.invalidateQueries({ queryKey: ['place', place.id] })
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const toggleLike = useMutation({
    mutationFn: (shouldLike: boolean) =>
      api(`/places/${place.id}/like`, { method: shouldLike ? 'POST' : 'DELETE' }),
    onMutate: (shouldLike: boolean) => {
      setOptimisticLiked(shouldLike)
      setLikeBounce(true)
      window.setTimeout(() => setLikeBounce(false), 420)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['places'] })
      qc.invalidateQueries({ queryKey: ['place', place.id] })
    },
    onError: (error: Error) => {
      setOptimisticLiked(null)
      toast.error(error.message)
    },
  })

  function handleBookmark(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
    if (!user) {
      navigate('/login')
      return
    }
    if (!save.isPending) save.mutate()
  }

  function handleLike(event?: React.MouseEvent<HTMLButtonElement>) {
    if (event) {
      event.preventDefault()
      event.stopPropagation()
    }
    if (!user) {
      navigate('/login')
      return
    }
    if (user.id === place.contributor.id) {
      toast.error('You cannot like your own recommendation')
      return
    }
    if (!toggleLike.isPending) toggleLike.mutate(!isLiked)
  }

  function handleImageClick(event: React.MouseEvent<HTMLAnchorElement>) {
    if (mode !== 'feed') return
    const now = Date.now()
    if (now - lastTapRef.current < 280) {
      event.preventDefault()
      setBurst(true)
      window.setTimeout(() => setBurst(false), 650)
      if (!user) {
        navigate('/login')
        return
      }
      if (user.id !== place.contributor.id && !isLiked && !toggleLike.isPending) {
        toggleLike.mutate(true)
      }
    }
    lastTapRef.current = now
  }

  const staggerStyle = index < 6 ? { animationDelay: `${index * 45}ms` } : undefined
  const showImage = Boolean(place.coverImage) && !imgError

  const imageEl = (
    <>
      {showImage ? (
        <img
          src={place.coverImage}
          alt={place.name}
          loading="lazy"
          decoding="async"
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgError(true)}
          className={imgLoaded ? 'pcard-img loaded' : 'pcard-img'}
        />
      ) : (
        <div className="pcard-img-fallback" aria-hidden="true">
          <Camera size={mode === 'compact' ? 20 : 28} />
        </div>
      )}
      {!imgLoaded && showImage && <span className="pcard-img-placeholder" aria-hidden="true" />}
    </>
  )

  if (mode === 'featured') {
    return (
      <article className="pcard pcard-featured" style={staggerStyle}>
        <Link to={`/places/${place.id}`} className="pcard-featured-link">
          <div className="pcard-media">{imageEl}</div>
          <div className="pcard-featured-scrim" />
          <div className="pcard-top-bar">
            <span className="pcard-glass-pill">{place.category}</span>
            <button
              type="button"
              className={`pcard-icon-glass ${isSaved ? 'active' : ''} ${saveBounce ? 'bounce' : ''}`}
              onClick={handleBookmark}
              aria-label={isSaved ? 'Remove saved place' : 'Save place'}
              aria-pressed={isSaved}
            >
              <Bookmark size={16} fill={isSaved ? 'currentColor' : 'none'} />
            </button>
          </div>
          <div className="pcard-featured-copy">
            <h3>{place.name}</h3>
            <p className="pcard-featured-meta">
              <MapPin size={13} />
              <span>{place.city}</span>
              {place.distanceKm !== undefined && <b>· {formatDistance(place.distanceKm)}</b>}
            </p>
            <p className="pcard-featured-desc">{place.description}</p>
          </div>
        </Link>
      </article>
    )
  }

  if (mode === 'compact') {
    return (
      <article className="pcard pcard-compact" style={staggerStyle}>
        <Link to={`/places/${place.id}`} className="pcard-compact-link">
          <div className="pcard-compact-media">{imageEl}</div>
          <div className="pcard-compact-body">
            <h3>{place.name}</h3>
            <p className="pcard-meta">
              <MapPin size={13} />
              <span>{place.city}</span>
              {place.distanceKm !== undefined && (
                <span className="pcard-distance-badge">{formatDistance(place.distanceKm)}</span>
              )}
            </p>
            <div className="pcard-compact-foot">
              <span className="pcard-compact-stat">
                <Heart size={13} fill={isLiked ? 'currentColor' : 'none'} /> {displayedLikes}
              </span>
              <span className="pcard-compact-author">by {place.contributor.name.split(' ')[0]}</span>
            </div>
          </div>
        </Link>
        <button
          type="button"
          className={`pcard-save-btn ${isSaved ? 'active' : ''} ${saveBounce ? 'bounce' : ''}`}
          onClick={handleBookmark}
          aria-label={isSaved ? 'Remove saved place' : 'Save place'}
          aria-pressed={isSaved}
        >
          <Bookmark size={17} fill={isSaved ? 'currentColor' : 'none'} />
        </button>
      </article>
    )
  }

  if (mode === 'grid') {
    return (
      <article className="pcard pcard-grid" style={staggerStyle}>
        <Link to={`/places/${place.id}`} className="pcard-grid-link">
          <div className="pcard-media">
            {imageEl}
            <button
              type="button"
              className={`pcard-icon-glass pcard-grid-save ${isSaved ? 'active' : ''} ${saveBounce ? 'bounce' : ''}`}
              onClick={handleBookmark}
              aria-label={isSaved ? 'Remove saved place' : 'Save place'}
              aria-pressed={isSaved}
            >
              <Bookmark size={15} fill={isSaved ? 'currentColor' : 'none'} />
            </button>
            {place.distanceKm !== undefined && (
              <span className="pcard-media-distance">{formatDistance(place.distanceKm)}</span>
            )}
          </div>
          <div className="pcard-grid-body">
            <h3>{place.name}</h3>
            <div className="pcard-grid-meta">
              <span className="pcard-grid-city"><MapPin size={12} /> {place.city}</span>
              <span className="pcard-grid-likes"><Heart size={12} fill={isLiked ? 'currentColor' : 'none'} /> {displayedLikes}</span>
            </div>
          </div>
        </Link>
      </article>
    )
  }

  // Default: Photo-first social 'feed' card
  return (
    <article className="pcard pcard-feed" style={staggerStyle}>
      <Link to={`/places/${place.id}`} className="pcard-feed-media" onClick={handleImageClick}>
        {imageEl}
        <div className="pcard-top-bar">
          <span className="pcard-glass-pill">{place.category}</span>
          <button
            type="button"
            className={`pcard-icon-glass ${isSaved ? 'active' : ''} ${saveBounce ? 'bounce' : ''}`}
            onClick={handleBookmark}
            aria-label={isSaved ? 'Remove saved place' : 'Save place'}
            aria-pressed={isSaved}
          >
            <Bookmark size={16} fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        </div>
        {place.distanceKm !== undefined && (
          <span className="pcard-media-distance">{formatDistance(place.distanceKm)} away</span>
        )}
        {burst && (
          <span className="pcard-heart-burst" aria-hidden="true">
            <Heart size={64} fill="#fff" color="#fff" />
          </span>
        )}
      </Link>

      <div className="pcard-feed-body">
        <div className="pcard-feed-title-row">
          <Link to={`/places/${place.id}`} className="pcard-feed-title">
            <h3>{place.name}</h3>
          </Link>
          <button
            type="button"
            className={`pcard-like-btn ${isLiked ? 'active' : ''} ${likeBounce ? 'bounce' : ''}`}
            onClick={handleLike}
            aria-label={isLiked ? 'Unlike place' : 'Like place'}
            aria-pressed={isLiked}
          >
            <Heart size={17} fill={isLiked ? 'currentColor' : 'none'} />
            <span>{displayedLikes}</span>
          </button>
        </div>

        <p className="pcard-meta">
          <MapPin size={13} />
          <span>{place.city}{place.state ? `, ${place.state}` : ''}</span>
        </p>

        <p className="pcard-feed-desc">{place.description}</p>

        <div className="pcard-feed-footer">
          <Link className="pcard-author" to={`/users/${place.contributor.id}`}>
            <span className="mini-avatar">{place.contributor.name.slice(0, 1)}</span>
            <span>Recommended by <b>{place.contributor.name}</b></span>
          </Link>
          <Link className="pcard-open-link" to={`/places/${place.id}`}>
            Explore
          </Link>
        </div>
      </div>
    </article>
  )
}
