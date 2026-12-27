export function SkeletonGrid() {
  return <div className="place-grid">{[1,2,3].map(i => <div className="skeleton-card" key={i}><div className="skeleton image" /><div className="skeleton line" /><div className="skeleton line short" /></div>)}</div>
}
