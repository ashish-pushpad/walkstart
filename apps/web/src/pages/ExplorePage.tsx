import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Compass, Search } from 'lucide-react'
import { api } from '../services/api/client'
import { categories } from '../constants/categories'
import { PlaceCard } from '../components/places/PlaceCard'
import { EmptyState } from '../components/common/EmptyState'
import { SkeletonGrid } from '../components/common/SkeletonGrid'
import type { Place, User } from '../types'

export function ExplorePage({ user }: { user: User | null }) {
  const urlParams = new URLSearchParams(window.location.search)
  const [search, setSearch] = useState(urlParams.get('search') || '')
  const [category, setCategory] = useState(urlParams.get('category') || '')
  const [sort, setSort] = useState(urlParams.get('sort') || 'newest')
  const [city, setCity] = useState(urlParams.get('city') || user?.city || '')
  const qs = `search=${encodeURIComponent(search)}&category=${encodeURIComponent(category)}&city=${encodeURIComponent(city)}&sort=${sort}`
  const { data, isLoading } = useQuery({ queryKey: ['places', qs], queryFn: () => api(`/places?limit=12&${qs}`) })
  const places: Place[] = data?.items || []
  return (
    <main className="page-section">
      <div className="explore-heading"><div><span className="kicker">COMMUNITY MAP</span><h1>Explore places</h1></div><p>{city ? `Recommendations in ${city}.` : 'Choose a city to see local recommendations.'}</p></div>
      <div className="filter-bar">
        <div className="search-field"><Search size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or city" /></div>
        <input className="city-filter" value={city} onChange={e => setCity(e.target.value)} placeholder="Choose a city" aria-label="Filter places by city" />
        <select value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}</select>
        <select value={sort} onChange={e => setSort(e.target.value)}><option value="newest">Newest first</option><option value="loved">Most loved</option></select>
      </div>
      {isLoading ? <SkeletonGrid /> : places.length ? <div className="place-grid">{places.map(p => <PlaceCard key={p.id} place={p} user={user} />)}</div> : <EmptyState icon={<Compass />} title="No places found" text={city ? `No recommendations in ${city} yet. Try another city or add the first local gem.` : 'Choose a city or try a different search.'} />}
    </main>
  )
}
