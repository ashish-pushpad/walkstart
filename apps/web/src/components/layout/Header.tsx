import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Bookmark, LogOut, Menu, Navigation, X } from 'lucide-react'
import { Logo } from './Logo'
import type { User } from '../../types'

export function Header({ user, logout }: { user: User | null; logout: () => void }) {
  const [open, setOpen] = useState(false)
  return (
    <header className="header">
      <div className="nav-shell">
        <Logo />
        <nav className={open ? 'nav-links open' : 'nav-links'}>
          <NavLink to="/explore" onClick={() => setOpen(false)}>Discover</NavLink>
          <NavLink to="/explore?sort=loved" onClick={() => setOpen(false)}>Community</NavLink>
          <NavLink to="/" onClick={() => setOpen(false)}>Nearby</NavLink>
          {user ? <NavLink to="/add" onClick={() => setOpen(false)}>Add a place</NavLink> : <NavLink to="/login" onClick={() => setOpen(false)}>Add a place</NavLink>}
        </nav>
        <div className="nav-actions">
          {user ? (
            <>
              <Link className="icon-button" to="/saved" aria-label="Saved places"><Bookmark size={18} /></Link>
              <Link className="icon-button" to="/next-trip" aria-label="Next trip"><Navigation size={18} /></Link>
              <Link className="avatar" to={`/users/${user.id}`} aria-label="Profile">{user.name.slice(0, 1)}</Link>
              <button className="icon-button" onClick={logout} aria-label="Log out"><LogOut size={17} /></button>
            </>
          ) : (
            <><Link className="text-link" to="/login">Log in</Link><Link className="button primary small" to="/register">Join now</Link></>
          )}
          <button className="mobile-menu" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X /> : <Menu />}</button>
        </div>
      </div>
    </header>
  )
}
