import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Bookmark, Compass, Heart, MapPin, Navigation, Pencil, Plus } from 'lucide-react'
import { api } from '../services/api/client'
import { PlaceCard } from '../components/places/PlaceCard'
import { EmptyState } from '../components/common/EmptyState'
import type { Place, User } from '../types'

type ProfileBadge = {
  id: string
  badge: {
    id: string
    name: string
    description: string
    type: string
  }
}

export function ProfilePage({ user }: { user: User | null }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<'places' | 'badges'>('places')

  const { data, isLoading } = useQuery({
    queryKey: ['profile', id],
    queryFn: () => api(`/users/${id}`),
    enabled: !!id,
  })

  if (isLoading) return <main className="page-section"><div className="detail-skeleton" /></main>
  if (!data) return <Navigate to="/explore" />

  const isOwnProfile = user?.id === data.id
  const contribution: ProfileBadge[] = data.badges?.filter((b: ProfileBadge) => b.badge.type === 'CONTRIBUTION') || []
  const love: ProfileBadge[] = data.badges?.filter((b: ProfileBadge) => b.badge.type === 'COMMUNITY_LOVE') || []
  const allBadgesCount = contribution.length + love.length
  const places: Place[] = data.places || []

  return (
    <main className="profile-page">
      {/* Compact Instagram-style Profile Header */}
      <section className="profile-card">
        <div className="profile-top">
          <div className="profile-avatar">
            {data.avatar ? <img src={data.avatar} alt={data.name} /> : data.name.slice(0, 1)}
          </div>
          <div className="profile-stats-row">
            <div className="profile-stat">
              <strong>{data.placeCount ?? places.length}</strong>
              <span>Places</span>
            </div>
            <div className="profile-stat">
              <strong>{data.communityLove ?? 0}</strong>
              <span>Likes</span>
            </div>
            <div className="profile-stat">
              <strong>{allBadgesCount}</strong>
              <span>Badges</span>
            </div>
          </div>
        </div>

        <div className="profile-bio-block">
          <div className="profile-name-row">
            <h1>{data.name}</h1>
            <span className="profile-role-pill">Explorer</span>
          </div>
          <p>{data.bio || 'Finding and sharing places worth the walk.'}</p>
          <span className="profile-city">
            <MapPin size={13} /> {data.city || 'Location not added'}
          </span>
        </div>

        {isOwnProfile && (
          <div className="profile-actions">
            <button
              type="button"
              className="profile-action-btn primary"
              onClick={() => navigate('/profile/edit')}
            >
              <Pencil size={14} /> Edit profile
            </button>
            <Link className="profile-action-btn" to="/saved">
              <Bookmark size={14} /> Saved
            </Link>
            <Link className="profile-action-btn" to="/next-trip">
              <Navigation size={14} /> Next trip
            </Link>
          </div>
        )}
      </section>

      {/* Mobile-friendly Segmented Tabs */}
      <div className="profile-tabs" role="tablist" aria-label="Profile sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'places'}
          className={activeTab === 'places' ? 'profile-tab active' : 'profile-tab'}
          onClick={() => setActiveTab('places')}
        >
          <MapPin size={15} /> Places ({places.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'badges'}
          className={activeTab === 'badges' ? 'profile-tab active' : 'profile-tab'}
          onClick={() => setActiveTab('badges')}
        >
          <Compass size={15} /> Badges ({allBadgesCount})
        </button>
      </div>

      {/* Places Tab */}
      {activeTab === 'places' && (
        <section className="profile-contributions">
          {places.length > 0 ? (
            <div className="profile-places-grid">
              {places.map((p, idx) => (
                <PlaceCard key={p.id} place={p} variant="grid" user={user} index={idx} />
              ))}
            </div>
          ) : (
            <div className="profile-empty-wrap">
              <EmptyState
                icon={<MapPin />}
                title="No places shared yet"
                text={isOwnProfile ? 'Share your first hidden gem with the community.' : 'A first discovery is waiting to happen.'}
              />
              {isOwnProfile && (
                <Link className="button primary small" to="/add">
                  <Plus size={15} /> Share a hidden gem
                </Link>
              )}
            </div>
          )}
        </section>
      )}

      {/* Badges Tab */}
      {activeTab === 'badges' && (
        <section className="badge-section">
          <div className="badge-column">
            <div className="badge-col-head">
              <h2>Explorer badges</h2>
              <span>Discovery milestones</span>
            </div>
            {contribution.length > 0 ? (
              <div className="badge-grid">
                {contribution.map(b => (
                  <div className="badge-card" key={b.id}>
                    <div className="badge-icon"><Compass size={18} /></div>
                    <b>{b.badge.name}</b>
                    <small>{b.badge.description}</small>
                  </div>
                ))}
              </div>
            ) : (
              <p className="badge-empty-note">Add your first place to unlock Explorer badges.</p>
            )}
          </div>

          <div className="badge-column">
            <div className="badge-col-head">
              <h2>Community love</h2>
              <span>Appreciation milestones</span>
            </div>
            {love.length > 0 ? (
              <div className="badge-grid">
                {love.map(b => (
                  <div className="badge-card" key={b.id}>
                    <div className="badge-icon love"><Heart size={18} /></div>
                    <b>{b.badge.name}</b>
                    <small>{b.badge.description}</small>
                  </div>
                ))}
              </div>
            ) : (
              <p className="badge-empty-note">Likes from the community unlock appreciation badges.</p>
            )}
          </div>
        </section>
      )}
    </main>
  )
}
