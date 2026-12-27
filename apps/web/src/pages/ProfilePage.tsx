import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Compass, Heart, MapPin } from 'lucide-react'
import { api } from '../services/api/client'
import { PlaceCard } from '../components/places/PlaceCard'
import { EmptyState } from '../components/common/EmptyState'
import type { Place, User } from '../types'

export function ProfilePage({ user }: { user: User | null }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data, isLoading } = useQuery({ queryKey: ['profile', id], queryFn: () => api(`/users/${id}`), enabled: !!id })
  if (isLoading) return <main className="page-section"><div className="detail-skeleton" /></main>
  if (!data) return <Navigate to="/explore" />
  const contribution = data.badges?.filter((b: any) => b.badge.type === 'CONTRIBUTION') || []
  const love = data.badges?.filter((b: any) => b.badge.type === 'COMMUNITY_LOVE') || []
  return (
    <main className="profile-page">
      <section className="profile-hero">
        <div className="profile-avatar">{data.avatar ? <img src={data.avatar} alt={data.name} /> : data.name.slice(0,1)}</div>
        <div className="profile-copy"><span className="kicker">LOCAL EXPLORER</span><h1>{data.name}</h1><p>{data.bio || 'Finding and sharing places worth the walk.'}</p><span className="profile-city"><MapPin size={14} /> {data.city || 'Location not added'}</span></div>
        {user?.id === data.id && <div className="profile-actions"><button className="button secondary" onClick={() => navigate('/profile/edit')}>Edit profile</button></div>}
      </section>
      <section className="profile-stats">
        <div><span>Places discovered</span><strong>{data.placeCount}</strong></div>
        <div><span>Community love</span><strong>{data.communityLove}</strong></div>
      </section>
      <section className="badge-section">
        <div className="badge-column"><div className="section-heading"><h2>Explorer badges</h2><span>Discovery milestones</span></div><div className="badge-grid">{contribution.length ? contribution.map((b: any) => <div className="badge-card" key={b.id}><div className="badge-icon"><Compass /></div><b>{b.badge.name}</b><small>{b.badge.description}</small></div>) : <EmptyState icon={<Compass />} title="Start exploring" text="Add your first place to earn a badge." />}</div></div>
        <div className="badge-column"><div className="section-heading"><h2>Community love</h2><span>Appreciation milestones</span></div><div className="badge-grid">{love.length ? love.map((b: any) => <div className="badge-card" key={b.id}><div className="badge-icon"><Heart /></div><b>{b.badge.name}</b><small>{b.badge.description}</small></div>) : <EmptyState icon={<Heart />} title="Love is earned" text="Community likes will unlock badges." />}</div></div>
      </section>
      <section className="profile-contributions"><div className="section-heading"><div><span className="kicker">SHARED DISCOVERIES</span><h2>Places by {data.name.split(' ')[0]}</h2></div></div><div className="place-grid">{data.places?.length ? data.places.map((p: Place) => <PlaceCard key={p.id} place={p} user={user} />) : <EmptyState icon={<MapPin />} title="No places yet" text="A first discovery is waiting to happen." />}</div></section>
    </main>
  )
}
