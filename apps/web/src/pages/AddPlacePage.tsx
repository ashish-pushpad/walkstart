import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, MapPin, Navigation } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../services/api/client'
import { getCurrentPosition, geolocationErrorCode } from '../services/location/geolocation'
import { handleCoverImageChange } from '../utils/images'
import type { PlaceLocation, PlaceSuggestion, User } from '../types'

export function AddPlacePage({ user }: { user: User | null }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [loading, setLoading] = useState(false)
  const [coverImage, setCoverImage] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [locationSearch, setLocationSearch] = useState('')
  const [debouncedLocationSearch, setDebouncedLocationSearch] = useState('')
  const [selectedPlace, setSelectedPlace] = useState<PlaceLocation | null>(null)
  const [locationSource, setLocationSource] = useState<'places' | 'gps' | null>(null)
  const [locationLoading, setLocationLoading] = useState(false)
  const [locationStatus, setLocationStatus] = useState('')

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedLocationSearch(locationSearch.trim()), 300)
    return () => window.clearTimeout(timeout)
  }, [locationSearch])

  const { data: placeSearch, isLoading: searchingPlaces, isError: placeSearchFailed, error: placeSearchError, refetch: retryPlaceSearch } = useQuery({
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
      setLocationSource('places')
      setLocationSearch(details.formattedAddress)
      setName(current => current.trim() ? current : details.name)
      setLocationStatus('Place location confirmed from Google Places.')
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
    void getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 0 })
      .then(async position => {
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
        setLocationSource('gps')
        setLocationSearch(location.formattedAddress)
        setLocationStatus('Current GPS location confirmed.')
      })
      .catch(error => {
        const code = geolocationErrorCode(error)
        const message = code === 1
          ? 'Location permission was denied. Search for the place instead.'
          : code === 3
            ? 'Location detection timed out. Retry or search for the place.'
            : code !== null
              ? 'Your current location is unavailable. Search for the place instead.'
              : error instanceof Error ? error.message : 'Could not retrieve the place address. Search for it instead.'
        setLocationStatus(message)
        toast.error(message)
      })
      .finally(() => {
        setLocationLoading(false)
      })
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
  const locationArea = selectedPlace
    ? [selectedPlace.city, selectedPlace.state, selectedPlace.country].filter(Boolean).join(', ')
    : ''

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
                <div>
                  <MapPin size={18} />
                  <span>
                    <strong>{selectedPlace.name || locationArea || 'Selected place'}</strong>
                    <small>{selectedPlace.formattedAddress}</small>
                    {locationArea && <small className="place-location-meta">{locationArea} · {locationSource === 'places' ? 'Google Places' : 'Current GPS'}</small>}
                  </span>
                </div>
                <div className="place-location-actions-col">
                  <a href={selectedPlace.googleMapsUrl} target="_blank" rel="noreferrer">Open in Google Maps <ArrowRight size={14} /></a>
                  <button type="button" className="text-link" onClick={() => { setSelectedPlace(null); setLocationSource(null); setLocationSearch(''); setLocationStatus('') }}>Change location</button>
                </div>
              </div>
            ) : (
              <>
                <input id="place-location-search" value={locationSearch} onChange={event => { setLocationSearch(event.target.value); setLocationStatus('') }} placeholder="Search for the actual place (e.g. cafe in Bhopal)" autoComplete="off" aria-autocomplete="list" aria-expanded={!!placeSearch?.suggestions?.length} />
                {searchingPlaces && <p className="location-feedback">Searching Google Places…</p>}
                {placeSearchFailed && <div className="location-feedback" role="alert">{placeSearchError instanceof Error ? placeSearchError.message : 'Place search failed.'} <button type="button" className="text-link" onClick={() => retryPlaceSearch()}>Retry search</button></div>}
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
