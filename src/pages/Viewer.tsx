import { useEffect, useState } from 'react'
import { supabase, BUCKET } from '../lib/supabase'

export function Viewer() {
  const [pdfUrl, setPdfUrl]   = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState('')

  useEffect(() => {
    async function loadCatalogue() {
      // Lister les fichiers dans le bucket pour trouver le catalogue actuel
      const { data: files, error: listErr } = await supabase.storage
        .from(BUCKET)
        .list('', { limit: 10, sortBy: { column: 'created_at', order: 'desc' } })

      if (listErr) { setError('Impossible de charger le catalogue.'); setLoading(false); return }

      const pdf = files?.find(f => f.name.toLowerCase().endsWith('.pdf'))
      if (!pdf) { setError('Aucun catalogue disponible pour le moment.'); setLoading(false); return }

      const { data } = supabase.storage.from(BUCKET).getPublicUrl(pdf.name)
      // Ajouter un timestamp pour éviter le cache navigateur après mise à jour
      setPdfUrl(data.publicUrl + '?t=' + new Date(pdf.updated_at ?? pdf.created_at ?? '').getTime())
      setLoading(false)
    }
    loadCatalogue()
  }, [])

  if (loading) return (
    <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1a1a2e', flexDirection: 'column', gap: 16 }}>
      <div style={{ width: 36, height: 36, border: '3px solid rgba(255,255,255,0.1)', borderTopColor: '#60a5fa', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      <span style={{ color: '#64748b', fontSize: 14 }}>Chargement du catalogue…</span>
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )

  if (error) return (
    <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1a1a2e', flexDirection: 'column', gap: 12 }}>
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
        <polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="12" y1="9" x2="12.01" y2="9"/>
      </svg>
      <span style={{ color: '#94a3b8', fontSize: 15 }}>{error}</span>
    </div>
  )

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#000' }}>
      <iframe
        src={`${pdfUrl}#toolbar=0&navpanes=0&view=FitH`}
        style={{ flex: 1, border: 'none', width: '100%' }}
        title="Catalogue"
      />
    </div>
  )
}
