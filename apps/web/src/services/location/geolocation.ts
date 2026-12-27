import type { DetectedLocation, LocationStatus } from '../../types'

export const DEFAULT_POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15_000,
  maximumAge: 60_000,
}

export const RETRY_POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 20_000,
  maximumAge: 0,
}

export const LOW_ACCURACY_THRESHOLD_METERS = 1_500

const SESSION_LOCATION_KEY = 'walkstart_session_location'
const SESSION_LOCATION_TTL_MS = 30 * 60 * 1_000

export function getCurrentPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by this browser'))
      return
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, options)
  })
}

export function geolocationErrorCode(error: unknown): number | null {
  if (typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'number') {
    return error.code
  }
  return null
}

export function isInsecureOrigin(): boolean {
  if (typeof window === 'undefined') return false
  return window.isSecureContext === false
}

export function classifyGeolocationError(error: unknown): {
  status: Extract<LocationStatus, 'denied' | 'timeout' | 'unavailable' | 'unsupported'>
  code: number | null
  message: string
} {
  if (isInsecureOrigin()) {
    return {
      status: 'unsupported',
      code: geolocationErrorCode(error),
      message: 'Mobile browsers block location permission popups on plain HTTP. Open this app over HTTPS (for example https://walkstart-app.embarko.app) to enable GPS.',
    }
  }
  const code = geolocationErrorCode(error)
  const rawMessage = error instanceof Error
    ? error.message
    : typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
      ? error.message
      : ''
  if (/secure origin|only secure/i.test(rawMessage)) {
    return {
      status: 'unsupported',
      code,
      message: 'Mobile browsers block location permission popups on plain HTTP. Open this app over HTTPS (for example https://walkstart-app.embarko.app) to enable GPS.',
    }
  }
  if (code === 1) {
    return {
      status: 'denied',
      code,
      message: 'Location access is turned off. Enable location permission in your browser settings to discover places near you.',
    }
  }
  if (code === 3) {
    return {
      status: 'timeout',
      code,
      message: 'Location detection took too long. Check your signal or GPS settings and try again, or choose a city manually.',
    }
  }
  if (code === 2) {
    return {
      status: 'unavailable',
      code,
      message: "Location permission is enabled, but we couldn't detect your current location. Please check your device location settings and try again.",
    }
  }
  return {
    status: 'unavailable',
    code,
    message: "We couldn't determine your current position right now. Try again or choose a city manually.",
  }
}

export function positionToDetectedLocation(position: GeolocationPosition): DetectedLocation {
  return {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy,
    timestamp: position.timestamp || Date.now(),
    altitude: position.coords.altitude,
    heading: position.coords.heading,
    speed: position.coords.speed,
  }
}

export async function queryGeolocationPermission(): Promise<PermissionStatus | null> {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) return null
  try {
    return await navigator.permissions.query({ name: 'geolocation' as PermissionName })
  } catch {
    return null
  }
}

export function saveSessionLocation(location: DetectedLocation) {
  try {
    sessionStorage.setItem(SESSION_LOCATION_KEY, JSON.stringify(location))
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function readSessionLocation(): DetectedLocation | null {
  try {
    const raw = sessionStorage.getItem(SESSION_LOCATION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as DetectedLocation
    if (
      typeof parsed?.latitude !== 'number' ||
      typeof parsed?.longitude !== 'number' ||
      typeof parsed?.timestamp !== 'number'
    ) {
      sessionStorage.removeItem(SESSION_LOCATION_KEY)
      return null
    }
    if (Date.now() - parsed.timestamp > SESSION_LOCATION_TTL_MS) {
      sessionStorage.removeItem(SESSION_LOCATION_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function clearSessionLocation() {
  try {
    sessionStorage.removeItem(SESSION_LOCATION_KEY)
  } catch {
    // Ignore
  }
}
