import { Link, useLocation } from 'react-router-dom'
import { Compass, Heart, Home, Plus, User as UserIcon } from 'lucide-react'
import type { User } from '../../types'

type MobileBottomNavigationProps = {
  user: User | null
}

export function MobileBottomNavigation({ user }: MobileBottomNavigationProps) {
  const { pathname } = useLocation()

  const profilePath = user ? `/users/${user.id}` : '/login'
  const addPath = user ? '/add' : '/login'
  const activityPath = user ? '/saved' : '/login'

  const isHomeActive = pathname === '/'
  const isExploreActive = pathname === '/explore' || pathname.startsWith('/places/')
  const isAddActive = pathname === '/add'
  const isActivityActive = !!user && (pathname === '/saved' || pathname === '/next-trip')
  const isProfileActive = user
    ? pathname === `/users/${user.id}` || pathname === '/profile/edit'
    : pathname === '/login' || pathname === '/register'

  return (
    <nav className="mobile-bottom-nav" aria-label="Primary mobile navigation">
      <Link
        to="/"
        className={isHomeActive ? 'mobile-bottom-nav-item active' : 'mobile-bottom-nav-item'}
        aria-label="Home"
        aria-current={isHomeActive ? 'page' : undefined}
      >
        <Home size={22} strokeWidth={isHomeActive ? 2.5 : 1.85} />
        <span>Home</span>
      </Link>

      <Link
        to="/explore"
        className={isExploreActive ? 'mobile-bottom-nav-item active' : 'mobile-bottom-nav-item'}
        aria-label="Explore"
        aria-current={isExploreActive ? 'page' : undefined}
      >
        <Compass size={22} strokeWidth={isExploreActive ? 2.5 : 1.85} />
        <span>Explore</span>
      </Link>

      <Link
        to={addPath}
        className={isAddActive ? 'mobile-bottom-nav-item mobile-bottom-nav-add active' : 'mobile-bottom-nav-item mobile-bottom-nav-add'}
        aria-label="Add recommendation"
        aria-current={isAddActive ? 'page' : undefined}
      >
        <span className="mobile-bottom-nav-add-icon" aria-hidden="true">
          <Plus size={22} strokeWidth={2.5} />
        </span>
        <span className="sr-only">Add</span>
      </Link>

      <Link
        to={activityPath}
        className={isActivityActive ? 'mobile-bottom-nav-item active' : 'mobile-bottom-nav-item'}
        aria-label="Activity"
        aria-current={isActivityActive ? 'page' : undefined}
      >
        <Heart
          size={22}
          strokeWidth={isActivityActive ? 2.5 : 1.85}
          fill={isActivityActive ? 'currentColor' : 'none'}
        />
        <span>Activity</span>
      </Link>

      <Link
        to={profilePath}
        className={isProfileActive ? 'mobile-bottom-nav-item active' : 'mobile-bottom-nav-item'}
        aria-label="Profile"
        aria-current={isProfileActive ? 'page' : undefined}
      >
        <UserIcon
          size={22}
          strokeWidth={isProfileActive ? 2.5 : 1.85}
          fill={isProfileActive ? 'currentColor' : 'none'}
        />
        <span>Profile</span>
      </Link>
    </nav>
  )
}
