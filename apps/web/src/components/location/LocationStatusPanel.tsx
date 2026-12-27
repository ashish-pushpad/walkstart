import { AlertTriangle, Loader2, MapPin, Navigation, RefreshCw, Search, X } from 'lucide-react'
import type { DetectedLocation, LocationStatus, ResolvedArea } from '../../types'

type LocationStatusPanelProps = {
  status: LocationStatus
  coordinates: DetectedLocation | null
  resolvedArea: ResolvedArea | null
  locationLoading: boolean
  locationError: string | null
  usingLastKnown: boolean
  isLowAccuracy: boolean
  radiusKm: number
  manualCityActive: boolean
  onEnableOrRetry: () => void
  onFocusCitySearch: () => void
  onDismiss?: () => void
}

export function LocationStatusPanel({
  status,
  coordinates,
  resolvedArea,
  locationLoading,
  locationError,
  usingLastKnown,
  isLowAccuracy,
  radiusKm,
  manualCityActive,
  onEnableOrRetry,
  onFocusCitySearch,
  onDismiss,
}: LocationStatusPanelProps) {
  if (manualCityActive) {
    return (
      <div className="location-panel granted" role="status" aria-live="polite">
        <div className="location-panel-body">
          <MapPin size={17} />
          <div>
            <strong>Browsing another city</strong>
            <p>Your temporary GPS location isn&apos;t affected and won&apos;t be saved to your profile.</p>
          </div>
        </div>
      </div>
    )
  }

  if (locationLoading || status === 'fetching') {
    return (
      <div className="location-panel fetching" role="status" aria-live="polite">
        <div className="location-panel-body">
          <Loader2 size={17} className="location-spin" />
          <div>
            <strong>Finding your location…</strong>
            <p>Getting your current coordinates to show nearby community recommendations.</p>
          </div>
        </div>
      </div>
    )
  }

  if (status === 'prompt' || status === 'idle') {
    return (
      <div className="location-panel prompt" role="region" aria-label="Enable location">
        {onDismiss && (
          <button
            type="button"
            className="location-panel-close"
            onClick={onDismiss}
            aria-label="Dismiss location prompt"
          >
            <X size={16} />
          </button>
        )}
        <div className="location-panel-body">
          <Navigation size={17} />
          <div>
            <strong>Enable your location</strong>
            <p>Discover hidden gems, local recommendations and interesting places around you. We don&apos;t save your location to your profile.</p>
          </div>
        </div>
        <div className="location-panel-actions">
          <button type="button" className="button primary small" onClick={onEnableOrRetry}>
            Enable Location
          </button>
          <button type="button" className="button secondary small" onClick={onFocusCitySearch}>
            <Search size={14} /> Choose City
          </button>
        </div>
      </div>
    )
  }

  if (status === 'denied') {
    return (
      <div className="location-panel denied" role="alert">
        {onDismiss && (
          <button
            type="button"
            className="location-panel-close"
            onClick={onDismiss}
            aria-label="Dismiss location notice"
          >
            <X size={16} />
          </button>
        )}
        <div className="location-panel-body">
          <AlertTriangle size={17} />
          <div>
            <strong>Location access is disabled</strong>
            <p>{locationError || 'Location access is turned off. Enable location permission in your browser settings to discover places near you.'}</p>
          </div>
        </div>
        <div className="location-panel-actions">
          <button type="button" className="button primary small" onClick={onEnableOrRetry}>
            <RefreshCw size={14} /> Retry
          </button>
          <button type="button" className="button secondary small" onClick={onFocusCitySearch}>
            <Search size={14} /> Search City Manually
          </button>
        </div>
        <details className="location-help">
          <summary>How to enable location in your browser</summary>
          <ul>
            <li><b>Chrome (desktop):</b> Click the tune/lock icon left of the address bar → Site settings → Location → Allow, then tap Retry.</li>
            <li><b>Safari (iPhone / iPad):</b> Settings → Privacy &amp; Security → Location Services → Safari Websites → While Using the App.</li>
            <li><b>Android browsers:</b> Tap the lock icon in the address bar → Permissions → Location → Allow (and make sure device GPS is on).</li>
          </ul>
        </details>
      </div>
    )
  }

  if (status === 'unavailable' || status === 'timeout' || status === 'unsupported') {
    return (
      <div className="location-panel unavailable" role="alert">
        {onDismiss && (
          <button
            type="button"
            className="location-panel-close"
            onClick={onDismiss}
            aria-label="Dismiss location notice"
          >
            <X size={16} />
          </button>
        )}
        <div className="location-panel-body">
          <AlertTriangle size={17} />
          <div>
            <strong>{status === 'unsupported' ? 'Location unavailable on this browser' : 'Unable to detect your location'}</strong>
            <p>
              {locationError || "Your location permission is enabled, but we couldn't determine your current position."}
              {usingLastKnown && coordinates ? ' Showing results near your last detected location for now.' : ''}
            </p>
          </div>
        </div>
        <div className="location-panel-actions">
          {status !== 'unsupported' && (
            <button type="button" className="button primary small" onClick={onEnableOrRetry}>
              <RefreshCw size={14} /> Try Again
            </button>
          )}
          <button type="button" className="button secondary small" onClick={onFocusCitySearch}>
            <Search size={14} /> Choose City
          </button>
        </div>
      </div>
    )
  }

  const areaLabel = resolvedArea
    ? [resolvedArea.city, resolvedArea.state].filter(Boolean).join(', ')
    : null
  const accuracyMeters = coordinates ? Math.round(coordinates.accuracy) : null

  return (
    <div className="location-panel granted" role="status" aria-live="polite">
      <div className="location-panel-body">
        <MapPin size={17} />
        <div>
          <strong>
            {areaLabel ? `Near ${areaLabel}` : 'Location detected'}
            {usingLastKnown ? ' (last known)' : ''}
          </strong>
          <p>
            Showing recommendations within {radiusKm} km
            {accuracyMeters !== null ? ` · accuracy ~${accuracyMeters >= 1000 ? `${(accuracyMeters / 1000).toFixed(1)} km` : `${accuracyMeters} m`}` : ''}
            {isLowAccuracy ? '. Position looks approximate — you can retry or pick a city below.' : '.'}
          </p>
        </div>
      </div>
      <div className="location-panel-actions">
        <button type="button" className="button secondary small" onClick={onEnableOrRetry}>
          <RefreshCw size={14} /> Update location
        </button>
      </div>
    </div>
  )
}
