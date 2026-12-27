import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent, ReactNode } from 'react'
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Bookmark, Compass, Heart, MapPin, Search, LogOut, Menu, X, Navigation, Camera } from 'lucide-react'
import { Toaster, toast } from 'sonner'
import './App.css'

const categories = ['Cafés', 'Food and Street Food', 'Nature', 'Parks and Gardens', 'Viewpoints', 'Hidden Attractions', 'Hangout Spots', 'Historical Places', 'Shopping', 'Other']

type User = { id: string; name: string; email: string; city?: string; avatar?: string; bio?: string }
type Coordinates = { latitude: number; longitude: number }
type PlaceLocation = Coordinates & {
  googlePlaceId: string | null
  name: string
  formattedAddress: string
  city: string | null
  state: string | null
  country: string | null
  googleMapsUrl: string
}
type PlaceSuggestion = { placeId: string; text: string; name: string }
type Place = {
  id: string; name: string; description: string; category: string; city: string; address: string
  coverImage?: string; googleMapsUrl?: string; latitude?: number | null; longitude?: number | null
  state?: string | null; country?: string | null; googlePlaceId?: string | null; distanceKm?: number
  createdAt: string; liked?: boolean; saved?: boolean; inNextTrip?: boolean
  contributor: { id: string; name: string; avatar?: string; city?: string }
  _count?: { likes: number; saves: number }
}

async function api(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem('walkstart_token')
  const res = await fetch(`/api${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Request failed')
  return data
}

function readCoverImage(file: File): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  if (!allowedTypes.includes(file.type)) return Promise.reject(new Error('Choose a JPG, PNG, WebP, or GIF image'))
  if (file.size > 1_400_000) return Promise.reject(new Error('Image must be smaller than 1.4 MB'))

  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Unable to read image'))
    reader.onerror = () => reject(reader.error || new Error('Unable to read image'))
    reader.readAsDataURL(file)
  })
}

async function handleCoverImageChange(e: ChangeEvent<HTMLInputElement>, setCoverImage: (image: string) => void) {
  const input = e.currentTarget
  const file = input.files?.[0]
  if (!file) return
  try {
    setCoverImage(await readCoverImage(file))
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Unable to read image')
    input.value = ''
  }
}

function useAuth() {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('walkstart_user')
    return saved ? JSON.parse(saved) : null
  })
  const login = (nextUser: User, token: string) => {
    localStorage.setItem('walkstart_token', token)
    localStorage.setItem('walkstart_user', JSON.stringify(nextUser))
    setUser(nextUser)
  }
  const logout = () => {
    localStorage.removeItem('walkstart_token')
    localStorage.removeItem('walkstart_user')
    setUser(null)
  }
  return { user, login, logout }
}

function Logo() {
  return <Link to="/" className="logo-mark"><span>walkstart</span><i /></Link>
}

function Header({ user, logout }: { user: User | null; logout: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <header className="header">
      <div className="nav-shell">
        <Logo />
        <nav className={open ? 'nav-links open' : 'nav-links'}>
          <NavLink to="/explore" onClick={() => setOpen(false)}>Discover</NavLink>
          <NavLink to="/explore?sort=loved" onClick={() => setOpen(false)}>Community</NavLink>
          <NavLink to="/" onClick={() => setOpen(false)}>Nearby</NavLink>
          {user ? <NavLink to="/add" onClick={() => setOpen(false)}>Add a place</NavLink> : <NavLink to="/login" onClick={() => setOpen(false)}>Add a place</NavLink>}
        </nav>
        <div className="nav-actions">
          {user ? (
            <>
              <Link className="icon-button" to="/saved" aria-label="Saved places"><Bookmark size={18} /></Link>
              <Link className="icon-button" to="/next-trip" aria-label="Next trip"><Navigation size={18} /></Link>
              <Link className="avatar" to={`/users/${user.id}`} aria-label="Profile">{user.name.slice(0, 1)}</Link>
              <button className="icon-button" onClick={logout} aria-label="Log out"><LogOut size={17} /></button>
            </>
          ) : (
            <><Link className="text-link" to="/login">Log in</Link><Link className="button primary small" to="/register">Join now</Link></>
          )}
          <button className="mobile-menu" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X /> : <Menu />}</button>
        </div>
      </div>
    </header>
  )
}

function PlaceCard({ place, compact = false, user }: { place: Place; compact?: boolean; user: User | null }) {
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

function SkeletonGrid() {
  return <div className="place-grid">{[1,2,3].map(i => <div className="skeleton-card" key={i}><div className="skeleton image" /><div className="skeleton line" /><div className="skeleton line short" /></div>)}</div>
}

function EmptyState({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <div className="empty-state"><div className="empty-icon">{icon}</div><h3>{title}</h3><p>{text}</p></div>
}

function Landing({ user, coordinates, locationLoading, locationError, requestLocation }: {
  user: User | null
  coordinates: Coordinates | null
  locationLoading: boolean
  locationError: string | null
  requestLocation: () => void
}) {
  const [city, setCity] = useState(user?.city || '')
  const fallbackEnabled = !coordinates && !locationLoading && !locationError
    ? true
    : !coordinates && !locationLoading && !!city.trim()
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['places', 'landing', coordinates?.latitude, coordinates?.longitude, city],
    queryFn: () => coordinates
      ? api('/places/nearby', { method: 'POST', body: JSON.stringify({ ...coordinates, radius: 25000, page: 1, limit: 6 }) })
      : api(`/places?limit=6${city.trim() ? `&city=${encodeURIComponent(city.trim())}` : ''}`),
    enabled: !locationLoading && (!!coordinates || fallbackEnabled),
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
            <span>{locationLoading ? 'Finding recommendations near you…' : coordinates ? 'Showing recommendations near you.' : locationError || 'Choose a city to discover recommendations.'}</span>
            {!coordinates && !locationLoading && <button className="text-link" onClick={requestLocation}>Try location again</button>}
          </div>
          {!coordinates && !locationLoading && (
            <label className="home-city-fallback">Explore by city<input value={city} onChange={event => setCity(event.target.value)} placeholder="Enter a city" aria-label="Explore recommendations by city" /></label>
          )}
          {coordinates && <button className="button secondary hero-location-link" onClick={requestLocation}>Update my location</button>}
        </div>
        <div className="hero-visual">
          <div className="hero-photo"><img src="https://images.unsplash.com/photo-1494526585095-c41746248156?auto=format&fit=crop&w=1000&q=85" alt="A charming local street" /><div className="floating-card"><span className="mini-avatar">M</span><div><b>Shared by a local</b><small>Community recommended</small></div></div></div>
        </div>
      </section>
      <section className="section">
        <div className="section-heading"><div><span className="kicker">{coordinates ? 'NEAR YOUR CURRENT LOCATION' : city ? `DISCOVER IN ${city.toUpperCase()}` : 'EXPLORE THE GOOD STUFF'}</span><h2>{coordinates ? 'Nearby recommendations' : city ? `Places in ${city}` : 'Hidden gems near you'}</h2></div><Link className="text-link arrow" to={city ? `/explore?city=${encodeURIComponent(city)}` : '/explore'}>View all places <ArrowRight size={16} /></Link></div>
        {locationLoading || isLoading
          ? <SkeletonGrid />
          : isError
            ? <div className="location-error" role="alert"><p>{error instanceof Error ? error.message : 'Unable to load recommendations.'}</p><button className="button secondary small" onClick={() => refetch()}>Try again</button></div>
            : places.length
              ? <div className="place-grid">{places.map(p => <PlaceCard key={p.id} place={p} user={user} />)}</div>
              : <EmptyState icon={<MapPin />} title={coordinates ? 'No nearby recommendations yet' : 'No places found'} text={coordinates ? 'Try a larger search area or explore another city.' : city ? `There are no recommendations for ${city} yet.` : 'Enter a city above or explore all places.'} />}
      </section>
      <section className="category-section section">
        <div className="section-heading"><div><span className="kicker">BROWSE BY MOOD</span><h2>What are you looking for?</h2></div></div>
        <div className="category-grid">{categories.slice(0, 8).map((c, i) => <Link key={c} to={`/explore?category=${encodeURIComponent(c)}`} className="category-card"><span>{['☕','🍜','🌿','🌳','◉','◇','✦','◆'][i]}</span><b>{c}</b><ArrowRight size={16} /></Link>)}</div>
      </section>
    </main>
  )
}

function Explore({ user }: { user: User | null }) {
  const urlParams = new URLSearchParams(window.location.search)
  const [search, setSearch] = useState(urlParams.get('search') || '')
  const [category, setCategory] = useState(urlParams.get('category') || '')
  const [sort, setSort] = useState(urlParams.get('sort') || 'newest')
  const [city, setCity] = useState(urlParams.get('city') || user?.city || '')
  const qs = `search=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}&city=${encodeURIComponent(city)}&sort=${sort}`
  const { data, isLoading } = useQuery({ queryKey: ['places', qs], queryFn: () => api(`/places?limit=12&${qs}`) })
  const places: Place[] = data?.items || []
  return (
    <main className="page-section">
      <div className="explore-heading"><div><span className="kicker">COMMUNITY MAP</span><h1>Explore places</h1></div><p>{city ? `Recommendations in ${city}.` : 'Choose a city to see local recommendations.'}</p></div>
      <div className="filter-bar">
        <div className="search-field"><Search size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or city" /></div>
        <input className="city-filter" value={city} onChange={e => setCity(e.target.value)} placeholder="Choose a city" aria-label="Filter places by city" />
        <select value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}</select>
        <select value={sort} onChange={e => setSort(e.target.value)}><option value="newest">Newest first</option><option value="loved">Most loved</option></select>
      </div>
      {isLoading ? <SkeletonGrid /> : places.length ? <div className="place-grid">{places.map(p => <PlaceCard key={p.id} place={p} user={user} />)}</div> : <EmptyState icon={<Compass />} title="No places found" text={city ? `No recommendations in ${city} yet. Try another city or add the first local gem.` : 'Choose a city or try a different search.'} />}
    </main>
  )
}

function PlaceDetails({ user }: { user: User | null }) {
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

function AuthPage({ mode, login }: { mode: 'login' | 'register'; login: (user: User, token: string) => void }) {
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

function AddPlace({ user }: { user: User | null }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [loading, setLoading] = useState(false)
  const [coverImage, setCoverImage] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [locationSearch, setLocationSearch] = useState('')
  const [debouncedLocationSearch, setDebouncedLocationSearch] = useState('')
  const [selectedPlace, setSelectedPlace] = useState<PlaceLocation | null>(null)
  const [locationLoading, setLocationLoading] = useState(false)
  const [locationStatus, setLocationStatus] = useState('')
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedLocationSearch(locationSearch.trim()), 300)
    return () => window.clearTimeout(timeout)
  }, [locationSearch])
  const { data: placeSearch, isLoading: searchingPlaces, isError: placeSearchFailed, refetch: retryPlaceSearch } = useQuery({
    queryKey: ['place-autocomplete', debouncedLocationSearch],
    queryFn: () => api(`/maps/autocomplete?input=${encodeURIComponent(debouncedLocationSearch)}`),
    enabled: !!user && !selectedPlace && debouncedLocationSearch.length >= 2,
  })

  async function choosePlace(suggestion: PlaceSuggestion) {
    setLocationLoading(true)
    setLocationStatus('')
    try {
      const details: PlaceLocation = await api(`/maps/place/${encodeURIComponent(suggestion.placeId)}`)
      setSelectedPlace(details)
      setLocationSearch(details.formattedAddress)
      setName(current => current.trim() ? current : details.name)
      setLocationStatus('Place location confirmed.')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to load this place.'
      setLocationStatus(message)
      toast.error(message)
    } finally {
      setLocationLoading(false)
    }
  }

  function usePlaceGps() {
    if (selectedPlace && !window.confirm('Replace the selected place with your current GPS location?')) return
    if (!navigator.geolocation) {
      setLocationStatus(window.isSecureContext === false
        ? 'Location access requires a secure connection (HTTPS).'
        : 'This browser does not support location detection.')
      return
    }
    setLocationLoading(true)
    setLocationStatus('Finding the place at your current location…')
    navigator.geolocation.getCurrentPosition(async position => {
      try {
        const details = await api('/location/reverse-geocode', {
          method: 'POST',
          body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
        })
        if (!details.city) throw new Error('Google could not find a city here. Search for the place by name instead.')
        const location: PlaceLocation = {
          googlePlaceId: null,
          name: '',
          formattedAddress: details.formattedAddress,
          city: details.city,
          state: details.state,
          country: details.country,
          latitude: details.latitude,
          longitude: details.longitude,
          googleMapsUrl: details.googleMapsUrl,
        }
        setSelectedPlace(location)
        setLocationSearch(location.formattedAddress)
        setLocationStatus('Current place location confirmed.')
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not retrieve the place address. Search for it instead.'
        setLocationStatus(message)
        toast.error(message)
      } finally {
        setLocationLoading(false)
      }
    }, error => {
      setLocationLoading(false)
      const message = error.code === error.PERMISSION_DENIED
        ? 'Location permission was denied. Search for the place instead.'
        : error.code === error.TIMEOUT
          ? 'Location detection timed out. Retry or search for the place.'
          : 'Your current location is unavailable. Search for the place instead.'
      setLocationStatus(message)
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 })
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!user) return navigate('/login')
    if (!selectedPlace) {
      toast.error('Select the recommendation location before publishing.')
      return
    }
    if (!selectedPlace.city) {
      toast.error('Google Maps did not return a city. Search for the place by name.')
      return
    }
    setLoading(true)
    const body = {
      name,
      description,
      category: 'Other',
      city: selectedPlace.city,
      address: selectedPlace.formattedAddress,
      latitude: selectedPlace.latitude,
      longitude: selectedPlace.longitude,
      state: selectedPlace.state,
      country: selectedPlace.country,
      googlePlaceId: selectedPlace.googlePlaceId,
      googleMapsUrl: selectedPlace.googleMapsUrl,
      coverImage,
    }

    try {
      const place = await api('/places', { method: 'POST', body: JSON.stringify(body) })
      qc.invalidateQueries({ queryKey: ['places'] })
      toast.success('Your discovery is live')
      navigate(`/places/${place.id}`)
    } catch (error: any) { toast.error(error.message) }
    finally { setLoading(false) }
  }
  if (!user) return <Navigate to="/login" />
  return (
    <main className="page-section form-page">
      <div className="explore-heading"><div><span className="kicker">SHARE A DISCOVERY</span><h1>Add a recommendation</h1></div><p>Choose the place itself; your current location is only used if you are there.</p></div>
      <form className="place-form" onSubmit={submit}>
        <div className="form-grid">
          <label className="full">Add an image<input name="coverImageFile" type="file" accept="image/jpeg,image/png,image/webp,image/gif" required onChange={e => handleCoverImageChange(e, setCoverImage)} /></label>
          {coverImage && <img className="cover-image-preview" src={coverImage} alt="Recommendation preview" />}
          <label className="full">Place title<input name="name" required minLength={2} maxLength={120} value={name} onChange={event => setName(event.target.value)} placeholder="A name people can remember" /></label>
          <label className="full">Description<textarea name="description" required minLength={10} maxLength={2000} rows={4} value={description} onChange={event => setDescription(event.target.value)} placeholder="What makes this place special?" /></label>
          <div className="full place-location-picker">
            <label htmlFor="place-location-search">Place location</label>
            {selectedPlace ? (
              <div className="place-location-confirmation">
                <div><MapPin size={18} /><span><strong>{selectedPlace.name || 'Selected place'}</strong><small>{selectedPlace.formattedAddress}</small></span></div>
                <a href={selectedPlace.googleMapsUrl} target="_blank" rel="noreferrer">Open in Google Maps <ArrowRight size={14} /></a>
                <button type="button" className="text-link" onClick={() => { setSelectedPlace(null); setLocationSearch(''); setLocationStatus('') }}>Change location</button>
              </div>
            ) : (
              <>
                <input id="place-location-search" value={locationSearch} onChange={event => { setLocationSearch(event.target.value); setLocationStatus('') }} placeholder="Search for the actual place" autoComplete="off" aria-autocomplete="list" aria-expanded={!!placeSearch?.suggestions?.length} />
                {searchingPlaces && <p className="location-feedback">Searching Google Places…</p>}
                {placeSearchFailed && <div className="location-feedback" role="alert">Place search failed. <button type="button" className="text-link" onClick={() => retryPlaceSearch()}>Retry search</button></div>}
                {!!placeSearch?.suggestions?.length && <ul className="place-suggestions" role="listbox">{placeSearch.suggestions.map((suggestion: PlaceSuggestion) => <li key={suggestion.placeId}><button type="button" role="option" onClick={() => choosePlace(suggestion)}><MapPin size={16} /><span><strong>{suggestion.name}</strong><small>{suggestion.text}</small></span></button></li>)}</ul>}
                {locationSearch.length >= 2 && !searchingPlaces && !placeSearchFailed && placeSearch?.suggestions?.length === 0 && <p className="location-feedback">No places found. Try another search.</p>}
              </>
            )}
            <button type="button" className="button secondary small place-gps-button" onClick={usePlaceGps} disabled={locationLoading}>
              <Navigation size={15} /> {locationLoading ? 'Finding place…' : 'Use GPS if you are at this place'}
            </button>
            {locationStatus && <p className="location-feedback" role="status" aria-live="polite">{locationStatus}</p>}
          </div>
        </div>
        <button className="button primary" disabled={loading || !selectedPlace}>{loading ? 'Publishing…' : 'Publish recommendation'} <ArrowRight size={16} /></button>
      </form>
    </main>
  )
}

function EditProfile({ user }: { user: User | null }) {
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

function EditPlace({ user }: { user: User | null }) {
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

function CollectionPage({ type, user }: { type: 'saved' | 'trip'; user: User | null }) {
  const queryKey = type === 'saved' ? ['saved-places', user?.id] : ['next-trip']
  const { data, isLoading } = useQuery({ queryKey, queryFn: () => api(type === 'saved' ? '/saved-places' : '/next-trip') })
  const places: Place[] = data || []
  return (
    <main className="page-section">
      <div className="explore-heading"><div><span className="kicker">{type === 'saved' ? 'YOUR COLLECTION' : 'UPCOMING WALKS'}</span><h1>{type === 'saved' ? 'Saved places' : 'Next trip'}</h1></div></div>
      {isLoading ? <SkeletonGrid /> : places.length ? <div className="place-grid">{places.map(p => <PlaceCard key={p.id} place={p} user={user} />)}</div> : <EmptyState icon={type === 'saved' ? <Bookmark /> : <Navigation />} title={type === 'saved' ? 'Nothing saved yet' : 'No plans yet'} text="Discover a place and add it here." />}
    </main>
  )
}

function Profile({ user }: { user: User | null }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data, isLoading } = useQuery({ queryKey: ['profile', id], queryFn: () => api(`/users/${id}`), enabled: !!id })
  if (isLoading) return <main className="page-section"><div className="detail-skeleton" /></main>
  if (!data) return <Navigate to="/explore" />
  const contribution = data.badges?.filter((b: any) => b.badge.type === 'CONTRIBUTION') || []
  const love = data.badges?.filter((b: any) => b.badge.type === 'COMMUNITY_LOVE') || []
  return (
    <main className="profile-page">
      <section className="profile-hero">
        <div className="profile-avatar">{data.avatar ? <img src={data.avatar} alt={data.name} /> : data.name.slice(0,1)}</div>
        <div className="profile-copy"><span className="kicker">LOCAL EXPLORER</span><h1>{data.name}</h1><p>{data.bio || 'Finding and sharing places worth the walk.'}</p><span className="profile-city"><MapPin size={14} /> {data.city || 'Location not added'}</span></div>
        {user?.id === data.id && <div className="profile-actions"><button className="button secondary" onClick={() => navigate('/profile/edit')}>Edit profile</button></div>}
      </section>
      <section className="profile-stats">
        <div><span>Places discovered</span><strong>{data.placeCount}</strong></div>
        <div><span>Community love</span><strong>{data.communityLove}</strong></div>
      </section>
      <section className="badge-section">
        <div className="badge-column"><div className="section-heading"><h2>Explorer badges</h2><span>Discovery milestones</span></div><div className="badge-grid">{contribution.length ? contribution.map((b: any) => <div className="badge-card" key={b.id}><div className="badge-icon"><Compass /></div><b>{b.badge.name}</b><small>{b.badge.description}</small></div>) : <EmptyState icon={<Compass />} title="Start exploring" text="Add your first place to earn a badge." />}</div></div>
        <div className="badge-column"><div className="section-heading"><h2>Community love</h2><span>Appreciation milestones</span></div><div className="badge-grid">{love.length ? love.map((b: any) => <div className="badge-card" key={b.id}><div className="badge-icon"><Heart /></div><b>{b.badge.name}</b><small>{b.badge.description}</small></div>) : <EmptyState icon={<Heart />} title="Love is earned" text="Community likes will unlock badges." />}</div></div>
      </section>
      <section className="profile-contributions"><div className="section-heading"><div><span className="kicker">SHARED DISCOVERIES</span><h2>Places by {data.name.split(' ')[0]}</h2></div></div><div className="place-grid">{data.places?.length ? data.places.map((p: Place) => <PlaceCard key={p.id} place={p} user={user} />) : <EmptyState icon={<MapPin />} title="No places yet" text="A first discovery is waiting to happen." />}</div></section>
    </main>
  )
}

function SupportUploader({ place, user }: { place: Place; user: User | null }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState(50)
  const support = useMutation({
    mutationFn: () => api(`/places/${place.id}/support`, { method: 'POST', body: JSON.stringify({ amount }) }),
    onSuccess: () => { setOpen(false); toast.success(`Demo support recorded for ${place.contributor.name}`) },
    onError: (error: Error) => toast.error(error.message),
  })
  if (user?.id === place.contributor.id) return null
  return (
    <div className="support-uploader">
      <button className="action-button" onClick={() => user ? setOpen(!open) : navigate('/login')}><Heart size={18} /><span>Support uploader</span></button>
      {open && <div className="support-panel"><p>Send a demo contribution directly to {place.contributor.name}. No money moves yet.</p><label>Amount<select value={amount} onChange={event => setAmount(Number(event.target.value))}><option value={50}>₹50</option><option value={100}>₹100</option><option value={200}>₹200</option></select></label><button className="button primary full" onClick={() => support.mutate()} disabled={support.isPending}>{support.isPending ? 'Recording…' : `Support with ₹${amount}`}</button></div>}
    </div>
  )
}

function Protected({ user, children }: { user: User | null; children: ReactNode }) {
  return user ? <>{children}</> : <Navigate to="/login" />
}

function App() {
  const auth = useAuth()
  const requestStarted = useRef(false)
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null)
  const [locationLoading, setLocationLoading] = useState(true)
  const [locationError, setLocationError] = useState<string | null>(null)
  const requestLocation = useCallback((retry = false) => {
    if (requestStarted.current && !retry) return
    requestStarted.current = true
    if (!navigator.geolocation) {
      setCoordinates(null)
      setLocationLoading(false)
      setLocationError(window.isSecureContext === false
        ? 'Location requires a secure HTTPS connection. Choose a city below.'
        : 'This browser does not support location. Choose a city below.')
      return
    }
    setLocationLoading(true)
    setLocationError(null)
    navigator.geolocation.getCurrentPosition(position => {
      setCoordinates({ latitude: position.coords.latitude, longitude: position.coords.longitude })
      setLocationError(null)
      setLocationLoading(false)
    }, error => {
      setCoordinates(null)
      setLocationLoading(false)
      setLocationError(error.code === error.PERMISSION_DENIED
        ? 'Location permission was denied. Choose a city to discover nearby recommendations.'
        : error.code === error.TIMEOUT
          ? 'Location detection timed out. Choose a city or try again.'
          : 'Your current location is unavailable. Choose a city or try again.')
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60_000 })
  }, [])
  useEffect(() => {
    const timer = window.setTimeout(() => requestLocation(), 0)
    return () => window.clearTimeout(timer)
  }, [requestLocation])
  return (
    <BrowserRouter>
      <Header user={auth.user} logout={auth.logout} />
      <Routes>
        <Route path="/" element={<Landing user={auth.user} coordinates={coordinates} locationLoading={locationLoading} locationError={locationError} requestLocation={() => requestLocation(true)} />} />
        <Route path="/explore" element={<Explore user={auth.user} />} />
        <Route path="/places/:id" element={<PlaceDetails user={auth.user} />} />
        <Route path="/login" element={auth.user ? <Navigate to="/explore" /> : <AuthPage mode="login" login={auth.login} />} />
        <Route path="/register" element={auth.user ? <Navigate to="/explore" /> : <AuthPage mode="register" login={auth.login} />} />
        <Route path="/add" element={<Protected user={auth.user}><AddPlace user={auth.user} /></Protected>} />
        <Route path="/places/:id/edit" element={<Protected user={auth.user}><EditPlace user={auth.user} /></Protected>} />
        <Route path="/profile/edit" element={<Protected user={auth.user}><EditProfile user={auth.user} /></Protected>} />
        <Route path="/saved" element={<Protected user={auth.user}><CollectionPage type="saved" user={auth.user} /></Protected>} />
        <Route path="/next-trip" element={<Protected user={auth.user}><CollectionPage type="trip" user={auth.user} /></Protected>} />
        <Route path="/users/:id" element={<Profile user={auth.user} />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
      <footer><Logo /><p>Discover places. Share experiences. Help others explore.</p><span>© 2026 Walkstart</span></footer>
      <Toaster position="bottom-right" />
    </BrowserRouter>
  )
}

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } })

export default function WalkstartApp() {
  return <QueryClientProvider client={queryClient}><App /></QueryClientProvider>
}
