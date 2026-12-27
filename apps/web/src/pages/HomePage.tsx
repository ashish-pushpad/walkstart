import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, MapPin, Plus, Search } from 'lucide-react'
import { api } from '../services/api/client'
import { categories } from '../constants/categories'
import { PlaceCard } from '../components/places/PlaceCard'
import { EmptyState } from '../components/common/EmptyState'
import { SkeletonGrid } from '../components/common/SkeletonGrid'
import { LocationStatusPanel } from '../components/location/LocationStatusPanel'
import type { LocationState } from '../hooks/useCurrentLocation'
import type { Place, ResolvedArea, User } from '../types'

export function HomePage({ user, locationState }: {
  user: User | null
  locationState: LocationState
}) {
  const {
    coordinates,
    status,
    locationLoading,
    locationError,
    usingLastKnown,
    isLowAccuracy,
    requestLocation,
  } = locationState

  const [city, setCity] = useState('')
  const [radiusKm, setRadiusKm] = useState(25)
  const [search, setSearch] = useState('')
  const cityInputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()

  const trimmedCity = city.trim()
  // Fallback hierarchy: 1. live GPS, 2. last known session GPS, 3. manually selected city, 4. default feed
  const usingNearby = !!coordinates && !trimmedCity

  // Resolve detected GPS into city/state for display only; fails gracefully without blocking nearby discovery
  const { data: resolvedArea = null } = useQuery<ResolvedArea | null>({
    queryKey: ['reverse-geocode-area', coordinates?.latitude?.toFixed(3), coordinates?.longitude?.toFixed(3), user?.id],
    queryFn: async () => {
      try {
        return await api('/location/reverse-geocode', {
          method: 'POST',
          body: JSON.stringify({ latitude: coordinates!.latitude, longitude: coordinates!.longitude }),
        })
      } catch {
        return null
      }
    },
    enabled: !!user && usingNearby && !!coordinates,
    staleTime: 10 * 60_000,
    retry: false,
  })

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['places', 'landing', usingNearby ? coordinates?.latitude : null, usingNearby ? coordinates?.longitude : null, usingNearby ? radiusKm : null, trimmedCity],
    queryFn: () => usingNearby
      ? api('/places/nearby', {
          method: 'POST',
          body: JSON.stringify({
            latitude: coordinates!.latitude,
            longitude: coordinates!.longitude,
            radius: radiusKm * 1000,
            page: 1,
            limit: 6,
          }),
        })
      : api(`/places?limit=6${trimmedCity ? `&city=${encodeURIComponent(trimmedCity)}` : ''}`),
    enabled: !locationLoading,
  })

  const places: Place[] = data?.items || []
  const areaHeading = resolvedArea?.city ? resolvedArea.city.toUpperCase() : null

  function focusCitySearch() {
    cityInputRef.current?.focus()
    cityInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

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

          <LocationStatusPanel
            status={status}
            coordinates={coordinates}
            resolvedArea={resolvedArea}
            locationLoading={locationLoading}
            locationError={locationError}
            usingLastKnown={usingLastKnown}
            isLowAccuracy={isLowAccuracy}
            radiusKm={radiusKm}
            manualCityActive={!!trimmedCity}
            onEnableOrRetry={() => requestLocation(true)}
            onFocusCitySearch={focusCitySearch}
          />

          <div className="home-discovery-controls">
            <label className="home-city-fallback">
              Explore by city
              <input
                ref={cityInputRef}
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
            {trimmedCity && coordinates && (
              <button type="button" className="button secondary small" onClick={() => setCity('')}>
                Back to nearby
              </button>
            )}
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-photo"><img src="https://images.unsplash.com/photo-1494526585095-c41746248156?auto=format&fit=crop&w=1000&q=85" alt="A charming local street" /><div className="floating-card"><span className="mini-avatar">M</span><div><b>Shared by a local</b><small>Community recommended</small></div></div></div>
        </div>
      </section>
      <section className="section">
        <div className="section-heading">
          <div>
            <span className="kicker">
              {usingNearby
                ? areaHeading ? `NEAR ${areaHeading}` : 'NEAR YOUR CURRENT LOCATION'
                : trimmedCity
                  ? `DISCOVER IN ${trimmedCity.toUpperCase()}`
                  : 'EXPLORE THE GOOD STUFF'}
            </span>
            <h2>
              {usingNearby
                ? resolvedArea?.city ? `Nearby in ${resolvedArea.city}` : 'Nearby recommendations'
                : trimmedCity
                  ? `Places in ${trimmedCity}`
                  : 'Community hidden gems'}
            </h2>
          </div>
          <Link className="text-link arrow" to={trimmedCity ? `/explore?city=${encodeURIComponent(trimmedCity)}` : '/explore'}>
            View all places <ArrowRight size={16} />
          </Link>
        </div>
        {locationLoading || isLoading
          ? <SkeletonGrid />
          : isError
            ? <div className="location-error" role="alert"><p>{error instanceof Error ? error.message : 'Unable to load recommendations.'}</p><button type="button" className="button secondary small" onClick={() => refetch()}>Try again</button></div>
            : places.length
              ? <div className="place-grid">{places.map(p => <PlaceCard key={p.id} place={p} user={user} />)}</div>
              : (
                <div className="nearby-empty-wrap">
                  <EmptyState
                    icon={<MapPin />}
                    title={usingNearby ? `No Walkstart spots within ${radiusKm} km yet` : 'No places found'}
                    text={
                      usingNearby
                        ? 'Try expanding the search radius, exploring another city, or sharing a local gem you know here.'
                        : trimmedCity
                          ? `There are no recommendations for ${trimmedCity} yet.`
                          : 'Enter a city above or explore all places.'
                    }
                  />
                  <div className="nearby-empty-actions">
                    {usingNearby && radiusKm < 100 && (
                      <button type="button" className="button secondary small" onClick={() => setRadiusKm(100)}>
                        Expand to 100 km
                      </button>
                    )}
                    <Link className="button primary small" to={user ? '/add' : '/login'}>
                      <Plus size={15} /> Share a hidden gem
                    </Link>
                  </div>
                </div>
              )}
      </section>
      <section className="category-section section">
        <div className="section-heading"><div><span className="kicker">BROWSE BY MOOD</span><h2>What are you looking for?</h2></div></div>
        <div className="category-grid">{categories.slice(0, 8).map((c, i) => <Link key={c} to={`/explore?category=${encodeURIComponent(c)}`} className="category-card"><span>{['☕','🍜','🌿','🌳','◉','◇','✦','◆'][i]}</span><b>{c}</b><ArrowRight size={16} /></Link>)}</div>
      </section>
    </main>
  )
}
