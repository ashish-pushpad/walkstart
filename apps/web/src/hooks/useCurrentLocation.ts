import { useCallback, useEffect, useRef, useState } from 'react'
import type { DetectedLocation, LocationPermissionState, LocationStatus } from '../types'
import {
  DEFAULT_POSITION_OPTIONS,
  LOW_ACCURACY_THRESHOLD_METERS,
  RETRY_POSITION_OPTIONS,
  classifyGeolocationError,
  clearSessionLocation,
  getCurrentPosition,
  isInsecureOrigin,
  positionToDetectedLocation,
  queryGeolocationPermission,
  readSessionLocation,
  saveSessionLocation,
} from '../services/location/geolocation'

export type LocationState = {
  coordinates: DetectedLocation | null
  permissionState: LocationPermissionState
  status: LocationStatus
  locationLoading: boolean
  locationError: string | null
  usingLastKnown: boolean
  isLowAccuracy: boolean
  requestLocation: (retry?: boolean) => void
  clearLocation: () => void
}

export function useCurrentLocation(): LocationState {
  const inFlightRef = useRef(false)
  const mountedRef = useRef(true)
  const insecureOrigin = isInsecureOrigin()
  const isUnsupported = insecureOrigin || typeof navigator === 'undefined' || !navigator.geolocation
  const permissionRef = useRef<PermissionStatus | null>(null)
  const permissionStateRef = useRef<LocationPermissionState>(isUnsupported ? 'unsupported' : 'unknown')
  const unsupportedMessage = insecureOrigin
    ? 'Mobile browsers block location permission popups on plain HTTP. Open this app over HTTPS (for example https://walkstart-app.embarko.app) to enable GPS.'
    : 'This browser does not support location detection. Choose a city manually.'

  const [coordinates, setCoordinates] = useState<DetectedLocation | null>(null)
  const [permissionState, setPermissionState] = useState<LocationPermissionState>(isUnsupported ? 'unsupported' : 'unknown')
  const [status, setStatus] = useState<LocationStatus>(isUnsupported ? 'unsupported' : 'idle')
  const [locationLoading, setLocationLoading] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(isUnsupported ? unsupportedMessage : null)
  const [usingLastKnown, setUsingLastKnown] = useState(false)

  const updatePermissionState = useCallback((next: LocationPermissionState) => {
    permissionStateRef.current = next
    setPermissionState(next)
  }, [])

  const applyFallbackOrError = useCallback((classified: ReturnType<typeof classifyGeolocationError>) => {
    setStatus(classified.status)
    setLocationError(classified.message)

    if (classified.status === 'denied') {
      updatePermissionState('denied')
      clearSessionLocation()
      setCoordinates(null)
      setUsingLastKnown(false)
      return
    }

    // Fallback hierarchy #2: keep previously consented session location if still valid
    const cached = readSessionLocation()
    if (cached) {
      setCoordinates(cached)
      setUsingLastKnown(true)
    } else {
      setCoordinates(null)
      setUsingLastKnown(false)
    }
  }, [updatePermissionState])

  const fetchPosition = useCallback((isRetry = false) => {
    if (inFlightRef.current) return
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      updatePermissionState('unsupported')
      setStatus('unsupported')
      setLocationLoading(false)
      setLocationError(
        typeof window !== 'undefined' && window.isSecureContext === false
          ? 'Location access requires a secure HTTPS connection. Choose a city manually.'
          : 'This browser does not support location detection. Choose a city manually.'
      )
      return
    }

    inFlightRef.current = true
    setStatus('fetching')
    setLocationLoading(true)
    setLocationError(null)

    const options = isRetry ? RETRY_POSITION_OPTIONS : DEFAULT_POSITION_OPTIONS
    void getCurrentPosition(options)
      .then(position => {
        if (!mountedRef.current) return
        const detected = positionToDetectedLocation(position)
        saveSessionLocation(detected)
        updatePermissionState('granted')
        setCoordinates(detected)
        setUsingLastKnown(false)
        setStatus('granted')
        setLocationError(null)
      })
      .catch(error => {
        if (!mountedRef.current) return
        applyFallbackOrError(classifyGeolocationError(error))
      })
      .finally(() => {
        inFlightRef.current = false
        if (mountedRef.current) setLocationLoading(false)
      })
  }, [applyFallbackOrError, updatePermissionState])

  const requestLocation = useCallback((retry = false) => {
    if (inFlightRef.current) return
    if (isInsecureOrigin()) {
      updatePermissionState('unsupported')
      setStatus('unsupported')
      setLocationError(
        'Mobile browsers block location permission popups on plain HTTP. Open this app over HTTPS (for example https://walkstart-app.embarko.app) to enable GPS.'
      )
      return
    }
    // Always call getCurrentPosition synchronously inside the user gesture handler.
    // Waiting on navigator.permissions.query().then() breaks Safari/iOS and mobile Chrome
    // user-gesture tracking, causing the native permission popup to be silently suppressed.
    fetchPosition(retry)
  }, [fetchPosition, updatePermissionState])

  const clearLocation = useCallback(() => {
    clearSessionLocation()
    setCoordinates(null)
    setUsingLastKnown(false)
  }, [])

  useEffect(() => {
    mountedRef.current = true
    let active = true

    const handlePermissionChange = () => {
      const current = permissionRef.current
      if (!active || !current) return
      const nextState = current.state as LocationPermissionState
      const prevState = permissionStateRef.current
      updatePermissionState(nextState)

      if (nextState === 'denied') {
        clearSessionLocation()
        setCoordinates(null)
        setUsingLastKnown(false)
        setLocationLoading(false)
        setStatus('denied')
        setLocationError(
          'Location access is turned off. Enable location permission in your browser settings to discover places near you.'
        )
      } else if (nextState === 'granted' && prevState !== 'granted') {
        fetchPosition(true)
      } else if (nextState === 'prompt' && prevState === 'denied') {
        setStatus('prompt')
        setLocationError(null)
      }
    }

    const recheckPermission = () => {
      void queryGeolocationPermission().then(permStatus => {
        if (!active || !permStatus) return
        if (permissionRef.current !== permStatus) {
          permissionRef.current?.removeEventListener('change', handlePermissionChange)
          permissionRef.current = permStatus
          permStatus.addEventListener('change', handlePermissionChange)
        }
        const nextState = permStatus.state as LocationPermissionState
        const prevState = permissionStateRef.current
        updatePermissionState(nextState)
        if (nextState === 'granted' && (prevState === 'denied' || prevState === 'prompt')) {
          fetchPosition(true)
        } else if (nextState === 'denied') {
          clearSessionLocation()
          setCoordinates(null)
          setUsingLastKnown(false)
          setStatus('denied')
          setLocationError(
            'Location access is turned off. Enable location permission in your browser settings to discover places near you.'
          )
        }
      })
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') recheckPermission()
    }

    // Initial check: auto-fetch only if permission is already granted; otherwise show a clear prompt UI
    if (isUnsupported) {
      return () => {
        mountedRef.current = false
        active = false
      }
    }

    void queryGeolocationPermission().then(permStatus => {
      if (!active) return
      if (!permStatus) {
        const cached = readSessionLocation()
        if (cached) {
          setCoordinates(cached)
          setUsingLastKnown(true)
          setStatus('granted')
        } else {
          updatePermissionState('unknown')
          setStatus('prompt')
        }
        return
      }

      permissionRef.current = permStatus
      permStatus.addEventListener('change', handlePermissionChange)
      const initialState = permStatus.state as LocationPermissionState
      updatePermissionState(initialState)

      if (initialState === 'granted') {
        fetchPosition(false)
      } else if (initialState === 'denied') {
        clearSessionLocation()
        setStatus('denied')
        setLocationError(
          'Location access is turned off. Enable location permission in your browser settings to discover places near you.'
        )
      } else {
        setStatus('prompt')
      }
    })

    window.addEventListener('focus', recheckPermission)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      mountedRef.current = false
      active = false
      permissionRef.current?.removeEventListener('change', handlePermissionChange)
      permissionRef.current = null
      window.removeEventListener('focus', recheckPermission)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [fetchPosition, isUnsupported, updatePermissionState])

  const isLowAccuracy =
    coordinates !== null &&
    typeof coordinates.accuracy === 'number' &&
    coordinates.accuracy > LOW_ACCURACY_THRESHOLD_METERS

  return {
    coordinates,
    permissionState,
    status,
    locationLoading,
    locationError,
    usingLastKnown,
    isLowAccuracy,
    requestLocation,
    clearLocation,
  }
}
