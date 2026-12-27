import { useQuery } from '@tanstack/react-query'
import { Bookmark, Navigation } from 'lucide-react'
import { api } from '../services/api/client'
import { PlaceCard } from '../components/places/PlaceCard'
import { EmptyState } from '../components/common/EmptyState'
import { SkeletonGrid } from '../components/common/SkeletonGrid'
import type { Place, User } from '../types'

export function CollectionPage({ type, user }: { type: 'saved' | 'trip'; user: User | null }) {
  const queryKey = type === 'saved' ? ['saved-places', user?.id] : ['next-trip']
  const { data, isLoading } = useQuery({ queryKey, queryFn: () => api(type === 'saved' ? '/saved-places' : '/next-trip') })
  const places: Place[] = data || []
  return (
    <main className="page-section">
      <div className="explore-heading"><div><span className="kicker">{type === 'saved' ? 'YOUR COLLECTION' : 'UPCOMING WALKS'}</span><h1>{type === 'saved' ? 'Saved places' : 'Next trip'}</h1></div></div>
      {isLoading ? <SkeletonGrid /> : places.length ? <div className="place-grid">{places.map(p => <PlaceCard key={p.id} place={p} user={user} />)}</div> : <EmptyState icon={type === 'saved' ? <Bookmark /> : <Navigation />} title={type === 'saved' ? 'Nothing saved yet' : 'No plans yet'} text="Discover a place and add it here." />}
    </main>
  )
}
