import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../../services/api/client'
import type { Place, User } from '../../types'

export function SupportUploader({ place, user }: { place: Place; user: User | null }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState(50)
  const support = useMutation({
    mutationFn: () => api(`/places/${place.id}/support`, { method: 'POST', body: JSON.stringify({ amount }) }),
    onSuccess: () => { setOpen(false); toast.success(`Demo support recorded for ${place.contributor.name}`) },
    onError: (error: Error) => toast.error(error.message),
  })
  if (user?.id === place.contributor.id) return null
  return (
    <div className="support-uploader">
      <button className="action-button" onClick={() => user ? setOpen(!open) : navigate('/login')}><Heart size={18} /><span>Support uploader</span></button>
      {open && <div className="support-panel"><p>Send a demo contribution directly to {place.contributor.name}. No money moves yet.</p><label>Amount<select value={amount} onChange={event => setAmount(Number(event.target.value))}><option value={50}>₹50</option><option value={100}>₹100</option><option value={200}>₹200</option></select></label><button className="button primary full" onClick={() => support.mutate()} disabled={support.isPending}>{support.isPending ? 'Recording…' : `Support with ₹${amount}`}</button></div>}
    </div>
  )
}
