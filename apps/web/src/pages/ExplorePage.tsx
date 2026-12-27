import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  ChevronDown,
  ExternalLink,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { api } from '../services/api/client'
import { categories } from '../constants/categories'
import { PlaceCard } from '../components/places/PlaceCard'
import { EmptyState } from '../components/common/EmptyState'
import { SkeletonGrid } from '../components/common/SkeletonGrid'
import { LocationStatusPanel } from '../components/location/LocationStatusPanel'
import type { LocationState } from '../hooks/useCurrentLocation'
import type { Place, ResolvedArea, User } from '../types'

const CATEGORY_ICONS: Record<string, string> = {
  'Cafés': '☕',
  'Food and Street Food': '🍜',
  'Nature': '🌿',
  'Parks and Gardens': '🌳',
  'Viewpoints': '🌄',
  'Hidden Attractions': '✨',
  'Hangout Spots': '🎉',
  'Historical Places': '🏛',
  'Shopping': '🛍',
  'Other': '📍',
}

const FEED_PAGE_SIZE = 12

export function ExplorePage({ user, locationState }: {
  user: User | null
  locationState: LocationState
}) {
  const urlParams = new URLSearchParams(window.location.search)
  const {
    coordinates,
    status,
    locationLoading,
    locationError,
    usingLastKnown,
    isLowAccuracy,
    requestLocation,
  } = locationState

  const [search, setSearch] = useState(urlParams.get('search') || '')
  const [selectedCategory, setSelectedCategory] = useState(urlParams.get('category') || '')
  const [sort, setSort] = useState<'newest' | 'loved'>(urlParams.get('sort') === 'loved' ? 'loved' : 'newest')
  const [city, setCity] = useState(urlParams.get('city') || '')
  const [radiusKm, setRadiusKm] = useState(25)
  const [showLocationDrawer, setShowLocationDrawer] = useState(false)
  const [promptDismissed, setPromptDismissed] = useState(false)
  const [featuredIndex, setFeaturedIndex] = useState(0)

  const cityInputRef = useRef<HTMLInputElement>(null)
  const featuredRailRef = useRef<HTMLDivElement>(null)

  const trimmedCity = city.trim()
  const trimmedSearch = search.trim()
  const usingNearby = !!coordinates && !trimmedCity && !trimmedSearch && !selectedCategory
  const needsAttention = status === 'prompt' || status === 'denied' || status === 'unavailable' || status === 'timeout' || status === 'unsupported'
  const showPanel = showLocationDrawer || (needsAttention && !trimmedCity && !promptDismissed)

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
    enabled: !!user && !!coordinates,
    staleTime: 10 * 60_000,
    retry: false,
  })

  // Nearby places using Haversine endpoint
  const {
    data: nearbyData,
    isLoading: nearbyLoading,
    isError: nearbyError,
    error: nearbyErrObj,
    refetch: refetchNearby,
  } = useQuery({
    queryKey: ['places', 'explore-nearby', coordinates?.latitude, coordinates?.longitude, radiusKm],
    queryFn: () =>
      api('/places/nearby', {
        method: 'POST',
        body: JSON.stringify({
          latitude: coordinates!.latitude,
          longitude: coordinates!.longitude,
          radius: radiusKm * 1000,
          page: 1,
          limit: 6,
        }),
      }),
    enabled: !!coordinates && !trimmedCity,
    staleTime: 60_000,
  })

  // Trending / most loved places for featured horizontal rail
  const { data: trendingData, isLoading: trendingLoading } = useQuery({
    queryKey: ['places', 'explore-trending', trimmedCity],
    queryFn: () =>
      api(`/places?limit=5&sort=loved${trimmedCity ? `&city=${encodeURIComponent(trimmedCity)}` : ''}`),
    staleTime: 60_000,
  })

  // Visual discovery grid with infinite pagination
  const {
    data: gridPages,
    isLoading: gridLoading,
    isFetchingNextPage: gridFetchingNext,
    hasNextPage: hasMoreGrid,
    fetchNextPage,
  } = useInfiniteQuery({
    queryKey: ['places', 'explore-grid', trimmedSearch, selectedCategory, trimmedCity, sort],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({
        limit: String(FEED_PAGE_SIZE),
        page: String(pageParam),
        sort,
      })
      if (trimmedSearch) params.set('search', trimmedSearch)
      if (selectedCategory) params.set('category', selectedCategory)
      if (trimmedCity) params.set('city', trimmedCity)
      return api(`/places?${params.toString()}`)
    },
    getNextPageParam: (lastPage: { items?: Place[]; pagination?: { page?: number; pages?: number } }) => {
      const page = lastPage?.pagination?.page ?? 1
      const pages = lastPage?.pagination?.pages ?? 1
      return page < pages ? page + 1 : undefined
    },
    staleTime: 45_000,
  })

  const gridPlaces: Place[] = (() => {
    const seen = new Set<string>()
    const merged: Place[] = []
    for (const page of gridPages?.pages || []) {
      for (const item of (page?.items || []) as Place[]) {
        if (!seen.has(item.id)) {
          seen.add(item.id)
          merged.push(item)
        }
      }
    }
    return merged
  })()

  const nearbyPlaces: Place[] = nearbyData?.items || []
  const trendingPlaces: Place[] = trendingData?.items || []
  const activeLocationLabel = trimmedCity
    ? trimmedCity
    : coordinates
      ? resolvedArea?.city || 'Near you'
      : 'All cities'

  function focusCitySearch() {
    setShowLocationDrawer(true)
    window.setTimeout(() => {
      cityInputRef.current?.focus()
      cityInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 60)
  }

  function handleFeaturedScroll() {
    const rail = featuredRailRef.current
    if (!rail) return
    const cardWidth = (rail.firstElementChild as HTMLElement | null)?.offsetWidth || 280
    const idx = Math.round(rail.scrollLeft / (cardWidth + 14))
    setFeaturedIndex(Math.max(0, Math.min(trendingPlaces.length - 1, idx)))
  }

  return (
    <main className="home-page">
      {/* 1. Search, City & Location Header */}
      <section className="home-top">
        <div className="home-top-row">
          <div className="home-greeting">
            <span className="home-kicker">PLACE DISCOVERY</span>
            <h1>Explore hidden gems</h1>
          </div>
          <button
            type="button"
            className={`home-loc-pill ${coordinates && !trimmedCity ? 'live' : ''}`}
            onClick={() => {
              if (showPanel) {
                setShowLocationDrawer(false)
                setPromptDismissed(true)
              } else {
                setShowLocationDrawer(true)
              }
            }}
            aria-expanded={showPanel}
          >
            <MapPin size={14} />
            <span>{locationLoading ? 'Locating…' : activeLocationLabel}</span>
            <ChevronDown size={14} className={showPanel ? 'rotated' : ''} />
          </button>
        </div>

        <div className="explore-controls-grid">
          <div className="home-search">
            <Search size={18} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search places, neighbourhoods, or vibes…"
              aria-label="Search places"
            />
            {search && (
              <button type="button" className="home-search-clear" onClick={() => setSearch('')} aria-label="Clear search">
                <X size={15} />
              </button>
            )}
          </div>

          <div className="explore-secondary-filters">
            <input
              ref={cityInputRef}
              className="explore-city-input"
              value={city}
              onChange={e => setCity(e.target.value)}
              placeholder="Explore another city…"
              aria-label="Filter by city"
            />
            <select
              className="explore-sort-select"
              value={sort}
              onChange={e => setSort(e.target.value === 'loved' ? 'loved' : 'newest')}
              aria-label="Sort places"
            >
              <option value="newest">Newest</option>
              <option value="loved">Trending</option>
            </select>
          </div>
        </div>

        {showPanel && (
          <div className="home-location-drawer">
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
              onDismiss={() => {
                setShowLocationDrawer(false)
                setPromptDismissed(true)
              }}
            />
          </div>
        )}
      </section>

      {/* 2. Category Chips */}
      <section className="home-section home-cats-section">
        <div className="home-cat-rail" role="tablist" aria-label="Browse by category">
          <button
            type="button"
            role="tab"
            aria-selected={!selectedCategory}
            className={!selectedCategory ? 'home-cat-chip active' : 'home-cat-chip'}
            onClick={() => setSelectedCategory('')}
          >
            <span><Sparkles size={14} /></span>
            All
          </button>
          {categories.map(category => (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={selectedCategory === category}
              className={selectedCategory === category ? 'home-cat-chip active' : 'home-cat-chip'}
              onClick={() => setSelectedCategory(current => current === category ? '' : category)}
            >
              <span>{CATEGORY_ICONS[category] || '📍'}</span>
              {category}
            </button>
          ))}
        </div>
      </section>

      {/* 3. Nearby Places */}
      {coordinates && !trimmedCity && (
        <section className="home-section">
          <div className="home-sec-head">
            <div>
              <span className="home-kicker">
                {resolvedArea?.city ? `AROUND ${resolvedArea.city.toUpperCase()}` : `WITHIN ${radiusKm} KM`}
              </span>
              <h2>Nearby places</h2>
            </div>
            <div className="explore-nearby-tools">
              <div className="home-radius-chips" aria-label="Nearby radius">
                {[10, 25, 50].map(km => (
                  <button
                    key={km}
                    type="button"
                    className={radiusKm === km ? 'home-r-chip active' : 'home-r-chip'}
                    onClick={() => setRadiusKm(km)}
                  >
                    {km}km
                  </button>
                ))}
              </div>
              <a
                className="home-see-all"
                href={`https://www.google.com/maps/@${coordinates.latitude},${coordinates.longitude},14z`}
                target="_blank"
                rel="noreferrer"
              >
                Map <ExternalLink size={12} />
              </a>
            </div>
          </div>

          {nearbyLoading ? (
            <div className="home-compact-list">
              {[1, 2, 3].map(i => <div key={i} className="home-skel-compact" />)}
            </div>
          ) : nearbyError ? (
            <div className="location-error" role="alert">
              <p>{nearbyErrObj instanceof Error ? nearbyErrObj.message : 'Unable to load nearby places.'}</p>
              <button type="button" className="button secondary small" onClick={() => refetchNearby()}>Retry</button>
            </div>
          ) : nearbyPlaces.length > 0 ? (
            <div className="home-compact-list">
              {nearbyPlaces.map((place, idx) => (
                <PlaceCard key={place.id} place={place} variant="compact" user={user} index={idx} />
              ))}
            </div>
          ) : (
            <div className="nearby-empty-wrap">
              <EmptyState
                icon={<MapPin />}
                title={`No Walkstart spots within ${radiusKm} km yet`}
                text="Try expanding your radius, searching another city above, or adding the first local spot."
              />
              <div className="nearby-empty-actions">
                {radiusKm < 100 && (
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
      )}

      {/* 4. Trending Places */}
      {!trimmedSearch && !selectedCategory && (trendingLoading || trendingPlaces.length > 0) && (
        <section className="home-section">
          <div className="home-sec-head">
            <div>
              <span className="home-kicker">COMMUNITY FAVOURITES</span>
              <h2>Trending places</h2>
            </div>
            <button
              type="button"
              className="home-see-all plain"
              onClick={() => setSort('loved')}
            >
              Most loved <ArrowRight size={14} />
            </button>
          </div>
          {trendingLoading && !trendingPlaces.length ? (
            <div className="home-featured-skeleton">
              {[1, 2].map(i => <div key={i} className="home-skel-featured" />)}
            </div>
          ) : (
            <>
              <div
                ref={featuredRailRef}
                className="home-featured-rail"
                onScroll={handleFeaturedScroll}
              >
                {trendingPlaces.map((place, idx) => (
                  <PlaceCard key={place.id} place={place} variant="featured" user={user} index={idx} />
                ))}
              </div>
              {trendingPlaces.length > 1 && (
                <div className="home-rail-dots" aria-hidden="true">
                  {trendingPlaces.map((place, idx) => (
                    <span key={place.id} className={idx === featuredIndex ? 'dot active' : 'dot'} />
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* 5. Visual Discovery Grid */}
      <section className="home-section">
        <div className="home-sec-head">
          <div>
            <span className="home-kicker">
              {usingNearby ? 'EXPLORE ALL SPOTS' : selectedCategory ? selectedCategory.toUpperCase() : trimmedCity ? `DISCOVER IN ${trimmedCity.toUpperCase()}` : 'VISUAL DISCOVERY'}
            </span>
            <h2>
              {trimmedSearch
                ? `Results for "${trimmedSearch}"`
                : selectedCategory
                  ? selectedCategory
                  : trimmedCity
                    ? `Places in ${trimmedCity}`
                    : 'All places to discover'}
            </h2>
          </div>
          {(trimmedCity || selectedCategory || trimmedSearch) && (
            <button
              type="button"
              className="home-see-all plain"
              onClick={() => { setCity(''); setSelectedCategory(''); setSearch('') }}
            >
              Reset <X size={14} />
            </button>
          )}
        </div>

        {gridLoading && gridPlaces.length === 0 ? (
          <SkeletonGrid />
        ) : gridPlaces.length > 0 ? (
          <>
            <div className="home-grid-2col">
              {gridPlaces.map((place, idx) => (
                <PlaceCard key={place.id} place={place} variant="grid" user={user} index={idx % FEED_PAGE_SIZE} />
              ))}
            </div>
            {hasMoreGrid && (
              <div className="home-load-more">
                <button
                  type="button"
                  className="button secondary"
                  disabled={gridFetchingNext}
                  onClick={() => fetchNextPage()}
                >
                  {gridFetchingNext ? (
                    <><Loader2 size={16} className="location-spin" /> Loading more…</>
                  ) : (
                    'Show more places'
                  )}
                </button>
              </div>
            )}
          </>
        ) : (
          <EmptyState
            icon={<MapPin />}
            title="No places found"
            text={trimmedCity ? `No recommendations in ${trimmedCity} yet. Try another city or add the first local gem.` : 'Try another search or category.'}
          />
        )}
      </section>
    </main>
  )
}
