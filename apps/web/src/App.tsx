import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { AuthProvider } from './context/AuthProvider'
import { useAuth } from './hooks/useAuth'
import { Footer } from './components/layout/Footer'
import { AppRoutes } from './routes/AppRoutes'

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } })

function WalkstartApplication() {
  const auth = useAuth()
  return (
    <BrowserRouter>
      <AppRoutes auth={auth} />
      <Footer />
      <Toaster position="bottom-right" />
    </BrowserRouter>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <WalkstartApplication />
      </AuthProvider>
    </QueryClientProvider>
  )
}
