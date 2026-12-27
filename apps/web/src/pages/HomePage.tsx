import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, MapPin, Search } from 'lucide-react'
import { api } from '../services/api/client'
import { categories } from '../constants/categories'
import { PlaceCard } from '../components/places/PlaceCard'
import { EmptyState } from '../components/common/EmptyState'
import { SkeletonGrid } from '../components/common/SkeletonGrid'
import type { Coordinates, Place, User } from '../types'

export function HomePage({ user, coordinates, locationLoading, locationError, requestLocation }: {
  user: User | null
  coordinates: Coordinates | null
  locationLoading: boolean
  locationError: string | null
  requestLocation: (retry?: boolean) => void
}) {
  const [city, setCity] = useState('')
  const [radiusKm, setRadiusKm] = useState(25)
  const trimmedCity = city.trim()
  const usingNearby = !!coordinates && !trimmedCity
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['places', 'landing', usingNearby ? coordinates?.latitude : null, usingNearby ? coordinates?.longitude : null, usingNearby ? radiusKm : null, trimmedCity],
    queryFn: () => usingNearby
      ? api('/places/nearby', { method: 'POST', body: JSON.stringify({ ...coordinates, radius: radiusKm * 1000, page: 1, limit: 6 }) })
      : api(`/places?limit=6${trimmedCity ? `&city=${encodeURIComponent(trimmedCity)}` : ''}`),
    enabled: !locationLoading,
  })
  const places: Place[] = data?.items || []
  const [search, setSearch] = useState('')
  const navigate = useNavigate()
  return (
    <main>
      <section className="hero-section">
        <div className="hero-copy">
          <div className="eyebrow"><span /> COMMUNITY DISCOVERIES</div>
          <h1>Discover the city<br /><em>like a local.</em></h1>
          <p>Find hidden gems, local favourites and places worth the walk — shared by people who know them best.</p>
          <form className="hero-search" onSubmit={e => { e.preventDefault(); navigate(`/explore?search=${encodeURIComponent(search)}`) }}>
            <Search size={19} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search a place, city or neighbourhood" /><button className="button primary">Explore</button>
          </form>
          <div className="hero-location-status" role="status" aria-live="polite">
            <MapPin size={16} />
            <span>
              {locationLoading
                ? 'Finding recommendations near you…'
                : usingNearby
                  ? `Showing recommendations within ${radiusKm} km of your current location.`
                  : trimmedCity
                    ? `Exploring recommendations in ${trimmedCity}.`
                    : locationError || 'Choose a city to discover recommendations.'}
            </span>
            {!locationLoading && !coordinates && (
              <button type="button" className="text-link" onClick={() => requestLocation(true)}>Try location again</button>
            )}
            {!locationLoading && trimmedCity && coordinates && (
              <button type="button" className="text-link" onClick={() => setCity('')}>Back to nearby</button>
            )}
          </div>
          {!locationLoading && (
            <div className="home-discovery-controls">
              <label className="home-city-fallback">
                Explore by city
                <input
                  value={city}
                  onChange={event => setCity(event.target.value)}
                  placeholder={coordinates ? 'Try another city (e.g. Bhopal)' : 'Enter a city'}
                  aria-label="Explore recommendations by city"
                />
              </label>
              {usingNearby && (
                <label className="home-radius-select">
                  Radius
                  <select value={radiusKm} onChange={event => setRadiusKm(Number(event.target.value))} aria-label="Nearby search radius">
                    <option value={5}>5 km</option>
                    <option value={10}>10 km</option>
                    <option value={25}>25 km</option>
                    <option value={50}>50 km</option>
                    <option value={100}>100 km</option>
                  </select>
                </label>
              )}
            </div>
          )}
          {coordinates && (
            <button type="button" className="button secondary hero-location-link" onClick={() => requestLocation(true)}>
              Update my location
            </button>
          )}
        </div>
        <div className="hero-visual">
          <div className="hero-photo"><img src="https://images.unsplash.com/photo-1494526585095-c41746248156?auto=format&fit=crop&w=1000&q=85" alt="A charming local street" /><div className="floating-card"><span className="mini-avatar">M</span><div><b>Shared by a local</b><small>Community recommended</small></div></div></div>
        </div>
      </section>
      <section className="section">
        <div className="section-heading"><div><span className="kicker">{usingNearby ? 'NEAR YOUR CURRENT LOCATION' : trimmedCity ? `DISCOVER IN ${trimmedCity.toUpperCase()}` : 'EXPLORE THE GOOD STUFF'}</span><h2>{usingNearby ? 'Nearby recommendations' : trimmedCity ? `Places in ${trimmedCity}` : 'Community hidden gems'}</h2></div><Link className="text-link arrow" to={trimmedCity ? `/explore?city=${encodeURIComponent(trimmedCity)}` : '/explore'}>View all places <ArrowRight size={16} /></Link></div>
        {locationLoading || isLoading
          ? <SkeletonGrid />
          : isError
            ? <div className="location-error" role="alert"><p>{error instanceof Error ? error.message : 'Unable to load recommendations.'}</p><button type="button" className="button secondary small" onClick={() => refetch()}>Try again</button></div>
            : places.length
              ? <div className="place-grid">{places.map(p => <PlaceCard key={p.id} place={p} user={user} />)}</div>
              : <EmptyState icon={<MapPin />} title={usingNearby ? `No recommendations within ${radiusKm} km` : 'No places found'} text={usingNearby ? 'Try increasing the radius above or explore another city.' : trimmedCity ? `There are no recommendations for ${trimmedCity} yet.` : 'Enter a city above or explore all places.'} />}
      </section>
      <section className="category-section section">
        <div className="section-heading"><div><span className="kicker">BROWSE BY MOOD</span><h2>What are you looking for?</h2></div></div>
        <div className="category-grid">{categories.slice(0, 8).map((c, i) => <Link key={c} to={`/explore?category=${encodeURIComponent(c)}`} className="category-card"><span>{['☕','🍜','🌿','🌳','◉','◇','✦','◆'][i]}</span><b>{c}</b><ArrowRight size={16} /></Link>)}</div>
      </section>
    </main>
  )
}
