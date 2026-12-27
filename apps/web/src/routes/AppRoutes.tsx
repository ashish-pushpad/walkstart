import { Navigate, Route, Routes } from 'react-router-dom'
import { Header } from '../components/layout/Header'
import { MobileBottomNavigation } from '../components/navigation/MobileBottomNavigation'
import { ProtectedRoute } from '../components/navigation/ProtectedRoute'
import { AddPlacePage } from '../pages/AddPlacePage'
import { AuthPage } from '../pages/AuthPage'
import { CollectionPage } from '../pages/CollectionPage'
import { EditPlacePage } from '../pages/EditPlacePage'
import { EditProfilePage } from '../pages/EditProfilePage'
import { ExplorePage } from '../pages/ExplorePage'
import { HomePage } from '../pages/HomePage'
import { PlaceDetailsPage } from '../pages/PlaceDetailsPage'
import { ProfilePage } from '../pages/ProfilePage'
import type { useAuth } from '../hooks/useAuth'
import { useCurrentLocation } from '../hooks/useCurrentLocation'

type AuthState = ReturnType<typeof useAuth>

export function AppRoutes({ auth }: { auth: AuthState }) {
  const { coordinates, locationLoading, locationError, requestLocation } = useCurrentLocation()

  return (
    <>
      <Header user={auth.user} logout={auth.logout} />
      <Routes>
        <Route path="/" element={<HomePage user={auth.user} coordinates={coordinates} locationLoading={locationLoading} locationError={locationError} requestLocation={() => requestLocation(true)} />} />
        <Route path="/explore" element={<ExplorePage user={auth.user} />} />
        <Route path="/places/:id" element={<PlaceDetailsPage user={auth.user} />} />
        <Route path="/login" element={auth.user ? <Navigate to="/explore" /> : <AuthPage mode="login" login={auth.login} />} />
        <Route path="/register" element={auth.user ? <Navigate to="/explore" /> : <AuthPage mode="register" login={auth.login} />} />
        <Route path="/add" element={<ProtectedRoute user={auth.user}><AddPlacePage user={auth.user} /></ProtectedRoute>} />
        <Route path="/places/:id/edit" element={<ProtectedRoute user={auth.user}><EditPlacePage user={auth.user} /></ProtectedRoute>} />
        <Route path="/profile/edit" element={<ProtectedRoute user={auth.user}><EditProfilePage user={auth.user} /></ProtectedRoute>} />
        <Route path="/saved" element={<ProtectedRoute user={auth.user}><CollectionPage type="saved" user={auth.user} /></ProtectedRoute>} />
        <Route path="/next-trip" element={<ProtectedRoute user={auth.user}><CollectionPage type="trip" user={auth.user} /></ProtectedRoute>} />
        <Route path="/users/:id" element={<ProfilePage user={auth.user} />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
      <MobileBottomNavigation user={auth.user} />
    </>
  )
}
