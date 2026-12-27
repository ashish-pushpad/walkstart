import { useCallback, useEffect, useRef, useState } from 'react'
import type { Coordinates } from '../types'
import { geolocationErrorCode, getCurrentPosition } from '../services/location/geolocation'

export function useCurrentLocation() {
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
    void getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 60_000 })
      .then(position => {
        setCoordinates({ latitude: position.coords.latitude, longitude: position.coords.longitude })
        setLocationError(null)
        setLocationLoading(false)
      })
      .catch(error => {
        const code = geolocationErrorCode(error)
        setCoordinates(null)
        setLocationLoading(false)
        setLocationError(code === 1
          ? 'Location permission was denied. Choose a city to discover nearby recommendations.'
          : code === 3
            ? 'Location detection timed out. Choose a city or try again.'
            : 'Your current location is unavailable. Choose a city or try again.')
      })
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => requestLocation(), 0)
    return () => window.clearTimeout(timer)
  }, [requestLocation])

  return { coordinates, locationLoading, locationError, requestLocation }
}
