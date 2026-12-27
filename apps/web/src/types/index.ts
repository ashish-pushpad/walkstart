export type User = { id: string; name: string; email: string; city?: string; avatar?: string; bio?: string }

export type Coordinates = { latitude: number; longitude: number }

export type DetectedLocation = Coordinates & {
  accuracy: number
  timestamp: number
  altitude?: number | null
  heading?: number | null
  speed?: number | null
}

export type ResolvedArea = {
  formattedAddress: string
  city: string | null
  state: string | null
  country: string | null
  postalCode?: string | null
}

export type LocationPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported' | 'unknown'

export type LocationStatus = 'idle' | 'prompt' | 'fetching' | 'granted' | 'denied' | 'unavailable' | 'timeout' | 'unsupported'

export type PlaceLocation = Coordinates & {
  googlePlaceId: string | null
  name: string
  formattedAddress: string
  city: string | null
  state: string | null
  country: string | null
  googleMapsUrl: string
}

export type PlaceSuggestion = { placeId: string; text: string; name: string }

export type Place = {
  id: string
  name: string
  description: string
  category: string
  city: string
  address: string
  coverImage?: string
  googleMapsUrl?: string
  latitude?: number | null
  longitude?: number | null
  state?: string | null
  country?: string | null
  googlePlaceId?: string | null
  distanceKm?: number
  createdAt: string
  liked?: boolean
  saved?: boolean
  inNextTrip?: boolean
  contributor: { id: string; name: string; avatar?: string; city?: string }
  _count?: { likes: number; saves: number }
}
