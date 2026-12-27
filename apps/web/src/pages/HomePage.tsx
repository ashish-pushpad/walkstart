import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  Award,
  Camera,
  CheckCircle2,
  Compass,
  Flame,
  Heart,
  MapPin,
  Plus,
  Sparkles,
  Trophy,
} from 'lucide-react'
import { api } from '../services/api/client'
import { LocationStatusPanel } from '../components/location/LocationStatusPanel'
import type { LocationState } from '../hooks/useCurrentLocation'
import type { Place, ResolvedArea, User } from '../types'

type CommunityBadge = {
  id: string
  name: string
  description: string
  icon: string
  type: string
}

type CommunityExplorer = {
  id: string
  name: string
  avatar: string | null
  city: string
  placeCount: number
  communityLove: number
  badgeCount: number
  badges: CommunityBadge[]
}

type CommunityPopularPlace = {
  id: string
  name: string
  city: string
  category: string
  coverImage: string | null
  likes: number
  contributor: { id: string; name: string; avatar: string | null }
}

type CommunityActivityItem =
  | {
      id: string
      kind: 'place'
      createdAt: string
      actor: { id: string; name: string; avatar: string | null }
      place: { id: string; name: string; city: string; category: string; coverImage: string | null; likes: number }
    }
  | {
      id: string
      kind: 'badge'
      createdAt: string
      actor: { id: string; name: string; avatar: string | null }
      badge: CommunityBadge
    }

type CommunityHubData = {
  explorers: CommunityExplorer[]
  leaderboard: CommunityExplorer[]
  popularContributions: CommunityPopularPlace[]
  activity: CommunityActivityItem[]
}

type UserProfileData = {
  id: string
  name: string
  avatar?: string | null
  city?: string
  placeCount: number
  communityLove: number
  badges: Array<{ id: string; awardedAt: string; badge: CommunityBadge }>
  places: Place[]
}

const CONTRIBUTION_MILESTONES = [1, 5, 10, 25, 50]

const DAILY_CHALLENGES = [
  {
    title: 'Share one hidden gem nearby',
    description: 'Spot a quiet café, street corner, or viewpoint worth walking to? Add it for local explorers.',
    ctaLabel: 'Share a place',
    to: '/add',
    requiresAuth: true,
  },
  {
    title: 'Explore a new neighbourhood',
    description: 'Pick a city or area in Explore and bookmark a community recommendation for your next walk.',
    ctaLabel: 'Open Explore',
    to: '/explore',
    requiresAuth: false,
  },
  {
    title: 'Support a local explorer',
    description: 'Check out community picks and leave a like on a place shared by someone in your city.',
    ctaLabel: 'Browse community picks',
    to: '/explore?sort=loved',
    requiresAuth: false,
  },
] as const

function getGreeting(hour: number) {
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function formatRelativeTime(isoDate: string, nowTs: number) {
  const diffMs = nowTs - new Date(isoDate).getTime()
  const mins = Math.max(1, Math.floor(diffMs / 60_000))
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function isSameLocalDay(isoDate: string, now: Date) {
  const d = new Date(isoDate)
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  )
}

export function HomePage({ user, locationState }: {
  user: User | null
  locationState: LocationState
}) {
  const {
    coordinates,
    status,
    locationLoading,
    locationError,
    usingLastKnown,
    isLowAccuracy,
    requestLocation,
  } = locationState

  const [showLocationCard, setShowLocationCard] = useState(false)
  const [now] = useState(() => new Date())

  // Reverse-geocode GPS for welcoming city badge only when signed in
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

  const { data: hub, isLoading: hubLoading } = useQuery<CommunityHubData>({
    queryKey: ['community-hub'],
    queryFn: () => api('/users/community'),
    staleTime: 60_000,
  })

  const { data: journey } = useQuery<UserProfileData>({
    queryKey: ['profile', user?.id],
    queryFn: () => api(`/users/${user!.id}`),
    enabled: !!user?.id,
    staleTime: 60_000,
  })

  const greeting = getGreeting(now.getHours())
  const firstName = user?.name?.split(' ')[0] || 'Explorer'
  const cityLabel = resolvedArea?.city || user?.city || (coordinates ? 'Location detected' : 'Choose city in Explore')

  const dayOfYear = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86_400_000)
  const challenge = DAILY_CHALLENGES[dayOfYear % DAILY_CHALLENGES.length]
  const contributedToday = Boolean(
    journey?.places?.some(place => isSameLocalDay(place.createdAt, now))
  )

  const placeCount = journey?.placeCount ?? 0
  const nextMilestone = CONTRIBUTION_MILESTONES.find(m => m > placeCount) ?? 50
  const prevMilestone = [...CONTRIBUTION_MILESTONES].reverse().find(m => m <= placeCount) ?? 0
  const progressPct = placeCount >= 50
    ? 100
    : Math.round(((placeCount - prevMilestone) / (nextMilestone - prevMilestone)) * 100)

  const explorers = hub?.explorers || []
  const leaderboard = hub?.leaderboard || []
  const popularContributions = hub?.popularContributions || []
  const activity = hub?.activity || []

  return (
    <main className="hub-page">
      {/* 1. Welcome Header */}
      <section className="hub-welcome">
        <div className="hub-welcome-top">
          <div className="hub-welcome-copy">
            <span className="hub-kicker">COMMUNITY HUB</span>
            <h1>{greeting}, {firstName}</h1>
            <button
              type="button"
              className={`hub-city-chip ${coordinates ? 'live' : ''}`}
              onClick={() => setShowLocationCard(open => !open)}
            >
              <MapPin size={13} />
              <span>{locationLoading ? 'Checking location…' : cityLabel}</span>
            </button>
          </div>
          <Link
            to={user ? `/users/${user.id}` : '/login'}
            className="hub-avatar"
            aria-label={user ? 'Open your profile' : 'Sign in'}
          >
            {user?.avatar ? (
              <img src={user.avatar} alt={user.name} />
            ) : (
              <span>{user ? user.name.slice(0, 1).toUpperCase() : 'W'}</span>
            )}
          </Link>
        </div>

        {showLocationCard && (
          <LocationStatusPanel
            status={status}
            coordinates={coordinates}
            resolvedArea={resolvedArea}
            locationLoading={locationLoading}
            locationError={locationError}
            usingLastKnown={usingLastKnown}
            isLowAccuracy={isLowAccuracy}
            radiusKm={25}
            manualCityActive={false}
            onEnableOrRetry={() => requestLocation(true)}
            onFocusCitySearch={() => setShowLocationCard(false)}
            onDismiss={() => setShowLocationCard(false)}
          />
        )}
      </section>

      {/* 2. Daily Discovery Challenge */}
      <section className="hub-challenge">
        <div className="hub-challenge-head">
          <span className="hub-challenge-pill">
            <Sparkles size={13} /> Daily challenge
          </span>
          {contributedToday && (
            <span className="hub-challenge-done">
              <CheckCircle2 size={14} /> Shared today
            </span>
          )}
        </div>
        <h2>{challenge.title}</h2>
        <p>{challenge.description}</p>
        <div className="hub-challenge-actions">
          <Link
            className="hub-challenge-btn"
            to={challenge.requiresAuth && !user ? '/login' : challenge.to}
          >
            {challenge.ctaLabel} <ArrowRight size={15} />
          </Link>
          <Link className="hub-challenge-secondary" to="/explore">
            Explore places
          </Link>
        </div>
      </section>

      {/* 3. Your Walkstart Journey */}
      <section className="hub-section">
        <div className="hub-sec-head">
          <div>
            <span className="hub-kicker">PERSONAL PROGRESS</span>
            <h2>Your Walkstart journey</h2>
          </div>
          {user && (
            <Link className="hub-link" to={`/users/${user.id}`}>
              Profile <ArrowRight size={14} />
            </Link>
          )}
        </div>

        {user ? (
          <div className="hub-journey-card">
            <div className="hub-journey-stats">
              <div>
                <strong>{journey?.placeCount ?? 0}</strong>
                <span>Places shared</span>
              </div>
              <div>
                <strong>{journey?.communityLove ?? 0}</strong>
                <span>Likes received</span>
              </div>
              <div>
                <strong>{journey?.badges?.length ?? 0}</strong>
                <span>Badges earned</span>
              </div>
            </div>

            <div className="hub-progress-block">
              <div className="hub-progress-labels">
                <span>
                  {placeCount >= 50
                    ? 'City Collector milestone reached'
                    : `Next Explorer milestone: ${nextMilestone} ${nextMilestone === 1 ? 'place' : 'places'}`}
                </span>
                <b>{placeCount} / {nextMilestone}</b>
              </div>
              <div className="hub-progress-track" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
                <div className="hub-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
            </div>

            {journey?.badges && journey.badges.length > 0 && (
              <div className="hub-badge-pills">
                {journey.badges.map(item => (
                  <span key={item.id} className="hub-badge-pill">
                    {item.badge.type === 'COMMUNITY_LOVE' ? <Heart size={12} /> : <Compass size={12} />}
                    {item.badge.name}
                  </span>
                ))}
              </div>
            )}

            <div className="hub-journey-cta">
              <Link className="button primary small" to="/add">
                <Plus size={15} /> Add a recommendation
              </Link>
            </div>
          </div>
        ) : (
          <div className="hub-signin-card">
            <div>
              <strong>Track your discoveries &amp; unlock badges</strong>
              <p>Sign in to see your shared places, likes received, and progress toward Explorer milestones.</p>
            </div>
            <div className="hub-signin-actions">
              <Link className="button primary small" to="/login">Log in</Link>
              <Link className="button secondary small" to="/register">Join Walkstart</Link>
            </div>
          </div>
        )}
      </section>

      {/* 4. Top Local Explorers */}
      <section className="hub-section">
        <div className="hub-sec-head">
          <div>
            <span className="hub-kicker">COMMUNITY VOICES</span>
            <h2>Top local explorers</h2>
          </div>
          <Link className="hub-link" to="/explore">
            Find spots <ArrowRight size={14} />
          </Link>
        </div>

        {hubLoading ? (
          <div className="hub-explorers-rail">
            {[1, 2, 3].map(i => <div key={i} className="hub-skel-explorer" />)}
          </div>
        ) : explorers.length > 0 ? (
          <div className="hub-explorers-rail">
            {explorers.map(explorer => (
              <Link key={explorer.id} to={`/users/${explorer.id}`} className="hub-explorer-card">
                <div className="hub-explorer-avatar">
                  {explorer.avatar ? <img src={explorer.avatar} alt={explorer.name} /> : explorer.name.slice(0, 1).toUpperCase()}
                </div>
                <strong>{explorer.name}</strong>
                <small className="hub-explorer-city">
                  <MapPin size={11} /> {explorer.city || 'Local explorer'}
                </small>
                <div className="hub-explorer-counts">
                  <span>{explorer.placeCount} {explorer.placeCount === 1 ? 'place' : 'places'}</span>
                  <span>·</span>
                  <span>{explorer.communityLove} {explorer.communityLove === 1 ? 'like' : 'likes'}</span>
                </div>
                {explorer.badges[0] && (
                  <span className="hub-explorer-badge">
                    <Award size={11} /> {explorer.badges[0].name}
                  </span>
                )}
              </Link>
            ))}
          </div>
        ) : (
          <p className="hub-empty-text">No explorer contributions yet. Share the first place to appear here.</p>
        )}
      </section>

      {/* 5. Community Leaderboard */}
      {leaderboard.length > 0 && (
        <section className="hub-section">
          <div className="hub-sec-head">
            <div>
              <span className="hub-kicker">MOST ACTIVE CONTRIBUTORS</span>
              <h2>Community leaderboard</h2>
            </div>
            <Trophy size={18} className="hub-trophy-icon" />
          </div>

          <div className="hub-leaderboard-card">
            {leaderboard.slice(0, 5).map((member, index) => (
              <Link key={member.id} to={`/users/${member.id}`} className="hub-leader-row">
                <span className={`hub-rank ${index < 3 ? `top-${index + 1}` : ''}`}>{index + 1}</span>
                <span className="hub-leader-avatar">
                  {member.avatar ? <img src={member.avatar} alt={member.name} /> : member.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hub-leader-info">
                  <b>{member.name}</b>
                  <small>{member.city || 'Walkstart community'} · {member.badgeCount} {member.badgeCount === 1 ? 'badge' : 'badges'}</small>
                </span>
                <span className="hub-leader-metrics">
                  <b>{member.placeCount} {member.placeCount === 1 ? 'place' : 'places'}</b>
                  <small>{member.communityLove} {member.communityLove === 1 ? 'like' : 'likes'}</small>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 6. Community Activity & Popular Contributions */}
      <section className="hub-section">
        <div className="hub-sec-head">
          <div>
            <span className="hub-kicker">LIVE FROM THE COMMUNITY</span>
            <h2>Recent community activity</h2>
          </div>
        </div>

        {popularContributions.length > 0 && (
          <div className="hub-popular-strip">
            {popularContributions.map(item => (
              <Link key={item.id} to={`/places/${item.id}`} className="hub-popular-chip">
                <span className="hub-popular-thumb">
                  {item.coverImage ? <img src={item.coverImage} alt={item.name} loading="lazy" /> : <Camera size={14} />}
                </span>
                <span className="hub-popular-meta">
                  <b>{item.name}</b>
                  <small>{item.city} · <Flame size={11} /> {item.likes} {item.likes === 1 ? 'like' : 'likes'}</small>
                </span>
              </Link>
            ))}
          </div>
        )}

        {hubLoading ? (
          <div className="hub-activity-card">
            {[1, 2, 3].map(i => <div key={i} className="hub-skel-row" />)}
          </div>
        ) : activity.length > 0 ? (
          <div className="hub-activity-card">
            {activity.map(item => (
              item.kind === 'place' ? (
                <Link key={item.id} to={`/places/${item.place.id}`} className="hub-activity-row">
                  <span className="hub-activity-avatar">
                    {item.actor.avatar ? <img src={item.actor.avatar} alt={item.actor.name} /> : item.actor.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="hub-activity-copy">
                    <p>
                      <b>{item.actor.name}</b> shared <b>{item.place.name}</b> in {item.place.city}
                    </p>
                    <small>{formatRelativeTime(item.createdAt, now.getTime())} · {item.place.category}</small>
                  </div>
                  <span className="hub-activity-thumb">
                    {item.place.coverImage ? <img src={item.place.coverImage} alt="" loading="lazy" /> : <MapPin size={15} />}
                  </span>
                </Link>
              ) : (
                <Link key={item.id} to={`/users/${item.actor.id}`} className="hub-activity-row">
                  <span className="hub-activity-avatar">
                    {item.actor.avatar ? <img src={item.actor.avatar} alt={item.actor.name} /> : item.actor.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="hub-activity-copy">
                    <p>
                      <b>{item.actor.name}</b> earned the <b>{item.badge.name}</b> badge
                    </p>
                    <small>{formatRelativeTime(item.createdAt, now.getTime())} · {item.badge.description}</small>
                  </div>
                  <span className="hub-activity-badge-icon">
                    {item.badge.type === 'COMMUNITY_LOVE' ? <Heart size={15} /> : <Award size={15} />}
                  </span>
                </Link>
              )
            ))}
          </div>
        ) : (
          <p className="hub-empty-text">Recent community activity will appear here as places and badges are earned.</p>
        )}
      </section>

      {/* Discovery Switch CTA */}
      <Link to="/explore" className="hub-explore-banner">
        <div>
          <strong>Ready to explore places around you?</strong>
          <small>Search nearby hidden gems, categories, and trending picks</small>
        </div>
        <span className="hub-explore-banner-arrow"><ArrowRight size={18} /></span>
      </Link>
    </main>
  )
}
