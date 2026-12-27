import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, MapPin, Navigation } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../services/api/client'
import { categories } from '../constants/categories'
import { getCurrentPosition, geolocationErrorCode } from '../services/location/geolocation'
import { handleCoverImageChange } from '../utils/images'
import type { PlaceLocation, PlaceSuggestion, User } from '../types'

export function EditPlacePage({ user }: { user: User | null }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [loading, setLoading] = useState(false)
  const [coverImageOverride, setCoverImageOverride] = useState<{ placeId: string; image: string } | null>(null)
  const [changingLocation, setChangingLocation] = useState(false)
  const [locationSearch, setLocationSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [selectedLocation, setSelectedLocation] = useState<PlaceLocation | null>(null)
  const [locationLoading, setLocationLoading] = useState(false)
  const [locationStatus, setLocationStatus] = useState('')
  const { data: place, isLoading } = useQuery({ queryKey: ['place', id], queryFn: () => api(`/places/${id}`), enabled: !!id })
  const coverImage = coverImageOverride?.placeId === place?.id ? coverImageOverride?.image || '' : place?.coverImage || ''

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(locationSearch.trim()), 300)
    return () => window.clearTimeout(timeout)
  }, [locationSearch])

  const { data: placeSearch, isLoading: searchingPlaces, isError: placeSearchFailed, error: placeSearchError, refetch: retryPlaceSearch } = useQuery({
    queryKey: ['place-autocomplete', debouncedSearch],
    queryFn: () => api(`/maps/autocomplete?input=${encodeURIComponent(debouncedSearch)}`),
    enabled: !!user && changingLocation && !selectedLocation && debouncedSearch.length >= 2,
  })

  if (!user) return <Navigate to="/login" />
  if (isLoading) return <main className="page-section"><div className="detail-skeleton" /></main>
  if (!place) return <Navigate to="/explore" />
  if (place.contributor.id !== user.id) return <Navigate to={`/places/${id}`} />
  const placeId = place.id

  async function choosePlace(suggestion: PlaceSuggestion) {
    setLocationLoading(true)
    setLocationStatus('')
    try {
      const details: PlaceLocation = await api(`/maps/place/${encodeURIComponent(suggestion.placeId)}`)
      setSelectedLocation(details)
      setChangingLocation(false)
      setLocationSearch('')
      setLocationStatus('Updated place location confirmed.')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to load this place.'
      setLocationStatus(message)
      toast.error(message)
    } finally {
      setLocationLoading(false)
    }
  }

  function usePlaceGps() {
    if (!navigator.geolocation) {
      setLocationStatus(window.isSecureContext === false
        ? 'Location access requires a secure connection (HTTPS).'
        : 'This browser does not support location detection.')
      return
    }
    setLocationLoading(true)
    setLocationStatus('Finding the place at your current location…')
    void getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 0 })
      .then(async position => {
        const details = await api('/location/reverse-geocode', {
          method: 'POST',
          body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
        })
        if (!details.city) throw new Error('Google could not find a city here. Search for the place by name instead.')
        setSelectedLocation({
          googlePlaceId: null,
          name: '',
          formattedAddress: details.formattedAddress,
          city: details.city,
          state: details.state,
          country: details.country,
          latitude: details.latitude,
          longitude: details.longitude,
          googleMapsUrl: details.googleMapsUrl,
        })
        setChangingLocation(false)
        setLocationSearch('')
        setLocationStatus('Current place location confirmed.')
      })
      .catch(error => {
        const code = geolocationErrorCode(error)
        const message = code === 1
          ? 'Location permission was denied. Search for the place instead.'
          : code === 3
            ? 'Location detection timed out. Retry or search for the place.'
            : code !== null
              ? 'Your current location is unavailable. Search for the place instead.'
              : error instanceof Error ? error.message : 'Could not retrieve the place address.'
        setLocationStatus(message)
        toast.error(message)
      })
      .finally(() => setLocationLoading(false))
  }

  const activeLocation = selectedLocation
    ? {
        city: selectedLocation.city || place.city,
        address: selectedLocation.formattedAddress,
        state: selectedLocation.state,
        country: selectedLocation.country,
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        googlePlaceId: selectedLocation.googlePlaceId,
        googleMapsUrl: selectedLocation.googleMapsUrl,
      }
    : {
        city: place.city,
        address: place.address,
        state: place.state ?? null,
        country: place.country ?? null,
        latitude: place.latitude ?? null,
        longitude: place.longitude ?? null,
        googlePlaceId: place.googlePlaceId ?? null,
        googleMapsUrl: place.googleMapsUrl || '',
      }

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
          coverImage,
          ...activeLocation,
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
          <label className="full">Description<textarea name="description" required minLength={10} rows={5} defaultValue={place.description} /></label>
          <div className="full place-location-picker">
            <label htmlFor="edit-place-location-search">Place location</label>
            {changingLocation ? (
              <>
                <input id="edit-place-location-search" value={locationSearch} onChange={event => { setLocationSearch(event.target.value); setLocationStatus('') }} placeholder="Search for the actual place" autoComplete="off" />
                {searchingPlaces && <p className="location-feedback">Searching Google Places…</p>}
                {placeSearchFailed && <div className="location-feedback" role="alert">{placeSearchError instanceof Error ? placeSearchError.message : 'Place search failed.'} <button type="button" className="text-link" onClick={() => retryPlaceSearch()}>Retry search</button></div>}
                {!!placeSearch?.suggestions?.length && <ul className="place-suggestions" role="listbox">{placeSearch.suggestions.map((suggestion: PlaceSuggestion) => <li key={suggestion.placeId}><button type="button" role="option" onClick={() => choosePlace(suggestion)}><MapPin size={16} /><span><strong>{suggestion.name}</strong><small>{suggestion.text}</small></span></button></li>)}</ul>}
                <div className="place-location-actions">
                  <button type="button" className="button secondary small" onClick={usePlaceGps} disabled={locationLoading}><Navigation size={15} /> {locationLoading ? 'Finding place…' : 'Use GPS if you are at this place'}</button>
                  <button type="button" className="text-link" onClick={() => { setChangingLocation(false); setLocationSearch('') }}>Keep current location</button>
                </div>
              </>
            ) : (
              <div className="place-location-confirmation">
                <div>
                  <MapPin size={18} />
                  <span>
                    <strong>{[activeLocation.city, activeLocation.state, activeLocation.country].filter(Boolean).join(', ') || 'Saved location'}</strong>
                    <small>{activeLocation.address}</small>
                  </span>
                </div>
                <div className="place-location-actions-col">
                  {activeLocation.googleMapsUrl && <a href={activeLocation.googleMapsUrl} target="_blank" rel="noreferrer">Open in Google Maps <ArrowRight size={14} /></a>}
                  <button type="button" className="text-link" onClick={() => setChangingLocation(true)}>Change location</button>
                </div>
              </div>
            )}
            {locationStatus && <p className="location-feedback" role="status" aria-live="polite">{locationStatus}</p>}
          </div>
          <label className="full">Upload cover image<input name="coverImageFile" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e => handleCoverImageChange(e, image => setCoverImageOverride({ placeId, image }))} /></label>
          {coverImage && <img className="cover-image-preview" src={coverImage} alt="Cover image preview" />}
        </div>
        <button className="button primary" disabled={loading}>{loading ? 'Saving…' : 'Save changes'}</button>
      </form>
    </main>
  )
}
