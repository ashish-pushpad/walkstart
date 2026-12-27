import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../services/api/client'
import {
  classifyGeolocationError,
  getCurrentPosition,
  isInsecureOrigin,
} from '../services/location/geolocation'
import { readCoverImage } from '../utils/images'
import type { PlaceLocation, PlaceSuggestion, User } from '../types'

const TITLE_MIN = 2
const TITLE_MAX = 120
const DESC_MIN = 10
const DESC_MAX = 2000

export function AddPlacePage({ user }: { user: User | null }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const galleryInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const [loading, setLoading] = useState(false)
  const [publishedPlaceId, setPublishedPlaceId] = useState<string | null>(null)
  const [attemptedSubmit, setAttemptedSubmit] = useState(false)

  const [coverImage, setCoverImage] = useState('')
  const [imageProcessing, setImageProcessing] = useState(false)
  const [imageError, setImageError] = useState('')

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const [locationSearch, setLocationSearch] = useState('')
  const [debouncedLocationSearch, setDebouncedLocationSearch] = useState('')
  const [selectedPlace, setSelectedPlace] = useState<PlaceLocation | null>(null)
  const [locationSource, setLocationSource] = useState<'places' | 'gps' | null>(null)
  const [locationLoading, setLocationLoading] = useState(false)
  const [locationError, setLocationError] = useState('')
  const [locationStatus, setLocationStatus] = useState('')

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedLocationSearch(locationSearch.trim()), 300)
    return () => window.clearTimeout(timeout)
  }, [locationSearch])

  const {
    data: placeSearch,
    isLoading: searchingPlaces,
    isError: placeSearchFailed,
    error: placeSearchError,
    refetch: retryPlaceSearch,
  } = useQuery({
    queryKey: ['place-autocomplete', debouncedLocationSearch],
    queryFn: () => api(`/maps/autocomplete?input=${encodeURIComponent(debouncedLocationSearch)}`),
    enabled: !!user && !selectedPlace && debouncedLocationSearch.length >= 2,
  })

  async function onPickImage(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    setImageError('')
    setImageProcessing(true)
    try {
      const dataUrl = await readCoverImage(file)
      setCoverImage(dataUrl)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to read image.'
      setImageError(message)
      toast.error(message)
    } finally {
      setImageProcessing(false)
      input.value = ''
    }
  }

  async function choosePlace(suggestion: PlaceSuggestion) {
    setLocationLoading(true)
    setLocationError('')
    setLocationStatus('')
    try {
      const details: PlaceLocation = await api(`/maps/place/${encodeURIComponent(suggestion.placeId)}`)
      setSelectedPlace(details)
      setLocationSource('places')
      setLocationSearch('')
      setDebouncedLocationSearch('')
      setName(current => current.trim() ? current : details.name)
      setLocationStatus('Spot confirmed via Google Places.')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to load this place.'
      setLocationError(message)
      toast.error(message)
    } finally {
      setLocationLoading(false)
    }
  }

  function usePlaceGps() {
    if (selectedPlace && !window.confirm('Replace the selected place with your current GPS location?')) return
    if (isInsecureOrigin()) {
      const message = 'Mobile browsers require HTTPS for GPS. Open the HTTPS link or search for the place by name.'
      setLocationError(message)
      toast.error(message)
      return
    }
    if (!navigator.geolocation) {
      const message = 'This browser does not support location detection. Search for the place instead.'
      setLocationError(message)
      toast.error(message)
      return
    }
    setLocationLoading(true)
    setLocationError('')
    setLocationStatus('Finding the place at your current location…')
    void getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 0 })
      .then(async position => {
        const details = await api('/location/reverse-geocode', {
          method: 'POST',
          body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
        })
        if (!details.city) {
          throw new Error('Could not resolve a city here. Search for the place by name instead.')
        }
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
        setLocationSource('gps')
        setLocationSearch('')
        setDebouncedLocationSearch('')
        setLocationStatus('Current GPS location confirmed.')
      })
      .catch(error => {
        const classified = classifyGeolocationError(error)
        const message = classified.code !== null
          ? classified.message
          : error instanceof Error ? error.message : 'Could not retrieve the place address. Search for it instead.'
        setLocationError(message)
        setLocationStatus('')
        toast.error(message)
      })
      .finally(() => {
        setLocationLoading(false)
      })
  }

  function handleChangeLocation() {
    setSelectedPlace(null)
    setLocationSource(null)
    setLocationSearch('')
    setDebouncedLocationSearch('')
    setLocationStatus('')
    setLocationError('')
    window.setTimeout(() => searchInputRef.current?.focus(), 60)
  }

  function handleBack() {
    if (window.history.length > 1) navigate(-1)
    else navigate('/')
  }

  const trimmedName = name.trim()
  const trimmedDesc = description.trim()
  const hasPhoto = Boolean(coverImage)
  const hasValidTitle = trimmedName.length >= TITLE_MIN && trimmedName.length <= TITLE_MAX
  const hasValidDesc = trimmedDesc.length >= DESC_MIN && trimmedDesc.length <= DESC_MAX
  const hasValidLocation = Boolean(selectedPlace?.city)
  const isReady = hasPhoto && hasValidTitle && hasValidDesc && hasValidLocation

  const missingSteps = [
    !hasPhoto ? 'a photo' : null,
    !hasValidTitle ? 'a title' : null,
    !hasValidDesc ? 'a description' : null,
    !hasValidLocation ? 'a location' : null,
  ].filter((item): item is string => Boolean(item))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAttemptedSubmit(true)
    if (!user) return navigate('/login')
    if (loading || publishedPlaceId) return
    if (!hasPhoto) {
      toast.error('Add or take a photo first.')
      return
    }
    if (!hasValidTitle) {
      toast.error('Give this place a title (at least 2 characters).')
      return
    }
    if (!hasValidDesc) {
      toast.error('Add a short description (at least 10 characters).')
      return
    }
    if (!selectedPlace || !selectedPlace.city) {
      toast.error('Select a valid location before publishing.')
      return
    }

    setLoading(true)
    const body = {
      name: trimmedName,
      description: trimmedDesc,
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
      setPublishedPlaceId(place.id)
      toast.success('Your discovery is live')
      window.setTimeout(() => navigate(`/places/${place.id}`), 900)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to publish recommendation.')
      setLoading(false)
    }
  }

  if (!user) return <Navigate to="/login" />

  if (publishedPlaceId) {
    return (
      <main className="add-page">
        <div className="add-success-card" role="status" aria-live="polite">
          <span className="add-success-icon"><CheckCircle2 size={38} strokeWidth={2.2} /></span>
          <h1>Your gem is live!</h1>
          <p>Thanks for helping others discover <strong>{trimmedName}</strong>.</p>
          <button
            type="button"
            className="add-publish-btn"
            onClick={() => navigate(`/places/${publishedPlaceId}`)}
          >
            View recommendation <ArrowRight size={18} />
          </button>
        </div>
      </main>
    )
  }

  const locationArea = selectedPlace
    ? [selectedPlace.city, selectedPlace.state, selectedPlace.country].filter(Boolean).join(', ')
    : ''
  const suggestions: PlaceSuggestion[] = placeSearch?.suggestions || []

  return (
    <main className="add-page">
      <div className="add-shell">
        <header className="add-header">
          <button type="button" className="add-back-btn" onClick={handleBack} aria-label="Go back">
            <ArrowLeft size={20} />
          </button>
          <div className="add-header-copy">
            <h1>Share a Hidden Gem</h1>
            <p>Found somewhere special? Let everyone discover it.</p>
          </div>
          <span className="add-header-badge" aria-hidden="true">
            <MapPin size={18} strokeWidth={2.3} />
          </span>
        </header>

        <div className="add-progress" aria-label="Recommendation completion steps">
          <span className={hasPhoto ? 'add-step done' : 'add-step'}>
            {hasPhoto ? <Check size={12} strokeWidth={3} /> : '1'} Photo
          </span>
          <i className={hasPhoto ? 'add-step-line done' : 'add-step-line'} />
          <span className={hasValidTitle && hasValidDesc ? 'add-step done' : 'add-step'}>
            {hasValidTitle && hasValidDesc ? <Check size={12} strokeWidth={3} /> : '2'} Story
          </span>
          <i className={hasValidTitle && hasValidDesc ? 'add-step-line done' : 'add-step-line'} />
          <span className={hasValidLocation ? 'add-step done' : 'add-step'}>
            {hasValidLocation ? <Check size={12} strokeWidth={3} /> : '3'} Location
          </span>
        </div>

        <form id="add-place-form" className="add-form" onSubmit={submit} noValidate>
          <input
            ref={galleryInputRef}
            className="sr-only"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            tabIndex={-1}
            aria-hidden="true"
            onChange={onPickImage}
          />
          <input
            ref={cameraInputRef}
            className="sr-only"
            type="file"
            accept="image/*"
            capture="environment"
            tabIndex={-1}
            aria-hidden="true"
            onChange={onPickImage}
          />

          {/* A. Photo Upload Card */}
          <section className={`add-card add-photo-section ${attemptedSubmit && !hasPhoto ? 'has-error' : ''}`} style={{ animationDelay: '0ms' }}>
            {coverImage ? (
              <div className="add-photo-preview">
                <img src={coverImage} alt="Place preview" />
                <div className="add-photo-overlay">
                  <button type="button" className="add-glass-btn" onClick={() => galleryInputRef.current?.click()}>
                    <ImagePlus size={15} /> Change
                  </button>
                  <button type="button" className="add-glass-btn" onClick={() => cameraInputRef.current?.click()}>
                    <Camera size={15} /> Retake
                  </button>
                  <button
                    type="button"
                    className="add-glass-btn danger"
                    onClick={() => setCoverImage('')}
                    aria-label="Remove photo"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <span className="add-photo-chip"><Check size={12} strokeWidth={3} /> Ready</span>
              </div>
            ) : (
              <div className={`add-upload-zone ${imageProcessing ? 'processing' : ''}`}>
                <div className="add-upload-emblem">
                  {imageProcessing ? <Loader2 size={28} className="location-spin" /> : <Camera size={28} strokeWidth={2} />}
                </div>
                <h2>{imageProcessing ? 'Preparing your photo…' : 'Show us this place'}</h2>
                <p>A great photo makes every place special.</p>
                <div className="add-upload-actions">
                  <button
                    type="button"
                    className="add-upload-btn primary"
                    onClick={() => galleryInputRef.current?.click()}
                    disabled={imageProcessing}
                  >
                    <ImagePlus size={17} /> Add Photo
                  </button>
                  <button
                    type="button"
                    className="add-upload-btn secondary"
                    onClick={() => cameraInputRef.current?.click()}
                    disabled={imageProcessing}
                  >
                    <Camera size={17} /> Camera
                  </button>
                </div>
              </div>
            )}
            {(imageError || (attemptedSubmit && !hasPhoto)) && (
              <p className="add-inline-error" role="alert">
                <AlertCircle size={14} /> {imageError || 'Please add a photo of this place.'}
              </p>
            )}
          </section>

          {/* B. Place Details Card */}
          <section className="add-card add-details-card" style={{ animationDelay: '60ms' }}>
            <div className="add-field">
              <label htmlFor="add-place-title">What&apos;s this place called?</label>
              <input
                id="add-place-title"
                className={`add-input title-input ${attemptedSubmit && !hasValidTitle ? 'invalid' : ''}`}
                name="name"
                required
                minLength={TITLE_MIN}
                maxLength={TITLE_MAX}
                value={name}
                onChange={event => setName(event.target.value)}
                placeholder="e.g. The perfect sunset cafe..."
              />
              {attemptedSubmit && !hasValidTitle && (
                <p className="add-inline-error" role="alert">
                  <AlertCircle size={14} /> Enter at least 2 characters for the place name.
                </p>
              )}
            </div>

            <div className="add-field-divider" />

            <div className="add-field">
              <div className="add-field-label-row">
                <label htmlFor="add-place-desc">What makes it special?</label>
                <span className={description.length > DESC_MAX - 100 ? 'add-char-count warn' : 'add-char-count'}>
                  {description.length}/{DESC_MAX}
                </span>
              </div>
              <textarea
                id="add-place-desc"
                className={`add-textarea ${attemptedSubmit && !hasValidDesc ? 'invalid' : ''}`}
                name="description"
                required
                minLength={DESC_MIN}
                maxLength={DESC_MAX}
                rows={4}
                value={description}
                onChange={event => setDescription(event.target.value)}
                placeholder="Tell everyone why they should visit..."
              />
              {(attemptedSubmit && !hasValidDesc) && (
                <p className="add-inline-error" role="alert">
                  <AlertCircle size={14} /> Share at least 10 characters about why it&apos;s worth visiting.
                </p>
              )}
            </div>
          </section>

          {/* C. Location Card */}
          <section className={`add-card add-location-card ${attemptedSubmit && !hasValidLocation ? 'has-error' : ''}`} style={{ animationDelay: '120ms' }}>
            <div className="add-card-heading">
              <span className="add-card-icon"><MapPin size={18} strokeWidth={2.2} /></span>
              <div>
                <h2>Where can people find it?</h2>
                <p>Search the exact spot — even if you&apos;re in another city.</p>
              </div>
            </div>

            {selectedPlace ? (
              <div className="add-location-confirmed">
                <div className="add-location-banner" aria-hidden="true">
                  <span className="add-pin-pulse">
                    <MapPin size={20} strokeWidth={2.4} />
                  </span>
                </div>
                <div className="add-location-info">
                  <div className="add-location-title-row">
                    <strong>{selectedPlace.name || selectedPlace.city || 'Selected spot'}</strong>
                    <span className="add-source-pill">
                      {locationSource === 'places' ? 'Google Places' : 'Current GPS'}
                    </span>
                  </div>
                  <p className="add-location-address">{selectedPlace.formattedAddress}</p>
                  <div className="add-location-chips">
                    {locationArea && <span>{locationArea}</span>}
                  </div>
                  <div className="add-location-confirmed-actions">
                    <a
                      className="add-maps-link"
                      href={selectedPlace.googleMapsUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open in Maps <ExternalLink size={13} />
                    </a>
                    <button type="button" className="add-change-loc-btn" onClick={handleChangeLocation}>
                      Change location
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="add-location-picker">
                <div className="add-search-wrap">
                  <Search size={18} className="add-search-icon" />
                  <input
                    ref={searchInputRef}
                    id="place-location-search"
                    className="add-search-input"
                    value={locationSearch}
                    onChange={event => {
                      setLocationSearch(event.target.value)
                      setLocationError('')
                      setLocationStatus('')
                    }}
                    placeholder="Search a cafe, park or landmark…"
                    autoComplete="off"
                    aria-label="Search for the place location"
                    aria-autocomplete="list"
                    aria-expanded={suggestions.length > 0}
                  />
                  {locationSearch && (
                    <button
                      type="button"
                      className="add-search-clear"
                      onClick={() => { setLocationSearch(''); setDebouncedLocationSearch(''); setLocationError('') }}
                      aria-label="Clear location search"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>

                {searchingPlaces && (
                  <div className="add-search-skeletons" aria-label="Searching places">
                    <div className="add-skeleton-row" />
                    <div className="add-skeleton-row" />
                    <div className="add-skeleton-row" />
                  </div>
                )}

                {placeSearchFailed && (
                  <div className="add-inline-error box" role="alert">
                    <span><AlertCircle size={14} /> {placeSearchError instanceof Error ? placeSearchError.message : 'Place search failed.'}</span>
                    <button type="button" className="add-retry-link" onClick={() => retryPlaceSearch()}>
                      <RefreshCw size={13} /> Retry
                    </button>
                  </div>
                )}

                {suggestions.length > 0 && (
                  <ul className="add-suggestions" role="listbox">
                    {suggestions.map(suggestion => (
                      <li key={suggestion.placeId}>
                        <button
                          type="button"
                          role="option"
                          className="add-suggestion-item"
                          onClick={() => choosePlace(suggestion)}
                          disabled={locationLoading}
                        >
                          <span className="add-suggestion-pin"><MapPin size={16} /></span>
                          <span className="add-suggestion-text">
                            <strong>{suggestion.name}</strong>
                            <small>{suggestion.text}</small>
                          </span>
                          <ArrowRight size={15} className="add-suggestion-arrow" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {debouncedLocationSearch.length >= 2 && !searchingPlaces && !placeSearchFailed && suggestions.length === 0 && (
                  <div className="add-empty-search">
                    <Sparkles size={16} />
                    <span>No places matched &ldquo;{debouncedLocationSearch}&rdquo;. Try adding the city name.</span>
                  </div>
                )}

                <div className="add-location-or"><span>or</span></div>

                <button
                  type="button"
                  className="add-gps-pill"
                  onClick={usePlaceGps}
                  disabled={locationLoading}
                >
                  {locationLoading ? <Loader2 size={16} className="location-spin" /> : <Navigation size={16} />}
                  <span>{locationLoading ? 'Detecting spot…' : 'Use current location if you’re there'}</span>
                </button>
              </div>
            )}

            {locationError && (
              <p className="add-inline-error" role="alert">
                <AlertCircle size={14} /> {locationError}
              </p>
            )}
            {locationStatus && !locationError && (
              <p className="add-inline-status" role="status" aria-live="polite">
                {locationLoading ? <Loader2 size={13} className="location-spin" /> : <Check size={13} strokeWidth={3} />}
                {locationStatus}
              </p>
            )}
            {attemptedSubmit && !hasValidLocation && !locationError && (
              <p className="add-inline-error" role="alert">
                <AlertCircle size={14} /> Search for the place or use GPS to confirm its location.
              </p>
            )}
          </section>
        </form>
      </div>

      {/* D. Sticky Bottom Publishing Bar */}
      <div className="add-publish-bar">
        <div className="add-publish-inner">
          {!isReady && (
            <p className="add-publish-hint">
              Add {missingSteps.join(', ')} to publish
            </p>
          )}
          <button
            type="submit"
            form="add-place-form"
            className="add-publish-btn"
            disabled={loading || !isReady}
          >
            {loading ? (
              <>
                <Loader2 size={18} className="location-spin" /> Publishing your gem…
              </>
            ) : (
              <>
                Publish Recommendation <ArrowRight size={18} />
              </>
            )}
          </button>
        </div>
      </div>
    </main>
  )
}
