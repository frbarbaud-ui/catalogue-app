import { useEffect, useRef, useState } from 'react'
import { supabase, BUCKET } from '../lib/supabase'
import type { Session } from '@supabase/supabase-js'

export function Admin() {
  const [session, setSession]       = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => subscription.unsubscribe()
  }, [])

  if (authLoading) return (
    <div style={centerStyle}>
      <div style={spinnerStyle} /><style>{spinAnim}</style>
    </div>
  )

  if (!session) return <LoginForm />
  return <UploadPanel session={session} />
}

// ── Login ─────────────────────────────────────────────────────────────────────

function LoginForm() {
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setError('')
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (err) setError(err.message === 'Invalid login credentials' ? 'Email ou mot de passe incorrect' : err.message)
    setLoading(false)
  }

  return (
    <div style={{ ...centerStyle, background: '#0f172a' }}>
      <div style={{ width: 380, background: '#1e293b', borderRadius: 16, overflow: 'hidden', boxShadow: '0 24px 64px rgba(0,0,0,0.5)' }}>
        <div style={{ background: '#162032', padding: '24px 28px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: '#60a5fa', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>Espace administration</div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'white' }}>Connexion</h2>
        </div>
        <form onSubmit={handleLogin} style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={labelSt}>Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)}
              placeholder="votre@email.com" required autoFocus
              style={inputSt} />
          </div>
          <div>
            <label style={labelSt}>Mot de passe</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)}
              required style={inputSt} />
          </div>
          {error && <div style={{ fontSize: 13, color: '#f87171', background: 'rgba(239,68,68,0.08)', borderRadius: 7, padding: '8px 12px' }}>{error}</div>}
          <button type="submit" disabled={loading}
            style={{ padding: '11px', background: loading ? '#1e3a6e' : 'linear-gradient(135deg, #1e40af, #2563eb)', border: 'none', borderRadius: 9, color: 'white', fontWeight: 700, fontSize: 14, cursor: loading ? 'default' : 'pointer', marginTop: 4 }}>
            {loading ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>
      </div>
    </div>
  )
}

// ── Upload panel ──────────────────────────────────────────────────────────────

function UploadPanel({ session }: { session: Session }) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [current, setCurrent]     = useState<{ name: string; url: string; date: string } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress]   = useState('')
  const [success, setSuccess]     = useState('')
  const [error, setError]         = useState('')
  const [dragOver, setDragOver]   = useState(false)

  useEffect(() => { loadCurrent() }, [])

  async function loadCurrent() {
    const { data: files } = await supabase.storage
      .from(BUCKET)
      .list('', { limit: 10, sortBy: { column: 'created_at', order: 'desc' } })
    const pdf = files?.find(f => f.name.toLowerCase().endsWith('.pdf'))
    if (pdf) {
      const { data } = supabase.storage.from(BUCKET).getPublicUrl(pdf.name)
      const d = new Date(pdf.updated_at ?? pdf.created_at ?? '')
      setCurrent({ name: pdf.name, url: data.publicUrl, date: d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }) })
    } else {
      setCurrent(null)
    }
  }

  async function handleUpload(file: File) {
    if (!file.name.toLowerCase().endsWith('.pdf')) { setError('Seuls les fichiers PDF sont acceptés.'); return }
    setUploading(true); setError(''); setSuccess(''); setProgress('')

    // 1. Supprimer tous les fichiers existants
    setProgress('Suppression de l\'ancien catalogue…')
    const { data: existing } = await supabase.storage.from(BUCKET).list('', { limit: 100 })
    if (existing && existing.length > 0) {
      await supabase.storage.from(BUCKET).remove(existing.map(f => f.name))
    }

    // 2. Upload du nouveau fichier
    setProgress('Upload en cours…')
    const { error: uploadErr } = await supabase.storage
      .from(BUCKET)
      .upload(file.name, file, { contentType: 'application/pdf', upsert: true })

    if (uploadErr) {
      setError('Erreur lors de l\'upload : ' + uploadErr.message)
      setUploading(false); setProgress('')
      return
    }

    setSuccess(`"${file.name}" mis en ligne avec succès !`)
    setProgress('')
    setUploading(false)
    await loadCurrent()
  }

  async function handleSignOut() {
    await supabase.auth.signOut()
  }

  return (
    <div style={{ minHeight: '100vh', background: '#0f172a', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '40px 20px' }}>
      {/* Header */}
      <div style={{ width: '100%', maxWidth: 580, display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 }}>
        <div>
          <div style={{ fontSize: 10, fontWeight: 700, color: '#60a5fa', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>Administration</div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: 'white' }}>Gestion du catalogue</h1>
        </div>
        <button onClick={handleSignOut}
          style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 7, padding: '7px 14px', color: '#94a3b8', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
          onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.1)')}
          onMouseLeave={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.06)')}>
          Déconnexion
        </button>
      </div>

      <div style={{ width: '100%', maxWidth: 580, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Catalogue actuel */}
        <div style={{ background: '#1e293b', borderRadius: 14, padding: '20px 24px', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 14 }}>Catalogue en ligne</div>
          {current ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 40, height: 40, background: 'rgba(239,68,68,0.12)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                </svg>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{current.name}</div>
                <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>Mis en ligne le {current.date}</div>
              </div>
              <a href={current.url} target="_blank" rel="noreferrer"
                style={{ fontSize: 12, color: '#60a5fa', fontWeight: 600, textDecoration: 'none', flexShrink: 0 }}>
                Voir →
              </a>
            </div>
          ) : (
            <div style={{ fontSize: 13, color: '#475569', fontStyle: 'italic' }}>Aucun catalogue en ligne pour le moment.</div>
          )}
        </div>

        {/* Zone d'upload */}
        <div style={{ background: '#1e293b', borderRadius: 14, padding: '20px 24px', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 14 }}>
            {current ? 'Remplacer le catalogue' : 'Mettre un catalogue en ligne'}
          </div>

          <div
            onDragOver={e => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={e => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleUpload(f) }}
            onClick={() => !uploading && fileInputRef.current?.click()}
            style={{
              border: `2px dashed ${dragOver ? 'rgba(96,165,250,0.7)' : 'rgba(96,165,250,0.25)'}`,
              borderRadius: 12, padding: '36px 24px', textAlign: 'center',
              cursor: uploading ? 'default' : 'pointer',
              background: dragOver ? 'rgba(96,165,250,0.08)' : 'rgba(96,165,250,0.03)',
              transition: 'all 0.15s',
            }}>
            {uploading ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                <div style={spinnerStyle} /><style>{spinAnim}</style>
                <span style={{ fontSize: 13, color: '#60a5fa', fontWeight: 600 }}>{progress}</span>
              </div>
            ) : (
              <>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 10 }}>
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#e2e8f0', marginBottom: 4 }}>Glisser-déposer ou cliquer</div>
                <div style={{ fontSize: 12, color: '#475569' }}>Fichier PDF uniquement — remplace automatiquement l'ancien</div>
              </>
            )}
          </div>
          <input ref={fileInputRef} type="file" accept=".pdf,application/pdf" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(f); e.target.value = '' }} />
        </div>

        {/* Messages */}
        {success && (
          <div style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: 10, padding: '12px 16px', fontSize: 13, color: '#4ade80', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 18 }}>✓</span> {success}
          </div>
        )}
        {error && (
          <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '12px 16px', fontSize: 13, color: '#f87171' }}>
            {error}
          </div>
        )}

        <p style={{ fontSize: 11, color: '#334155', textAlign: 'center', margin: 0 }}>
          Connecté en tant que <strong style={{ color: '#475569' }}>{session.user.email}</strong>
        </p>
      </div>
    </div>
  )
}

// ── Styles partagés ───────────────────────────────────────────────────────────

const centerStyle: React.CSSProperties = {
  height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0f172a',
}
const spinnerStyle: React.CSSProperties = {
  width: 28, height: 28, border: '3px solid rgba(255,255,255,0.08)',
  borderTopColor: '#60a5fa', borderRadius: '50%', animation: 'spin 0.8s linear infinite',
}
const spinAnim = `@keyframes spin { to { transform: rotate(360deg) } }`
const labelSt: React.CSSProperties = {
  fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase',
  letterSpacing: '0.07em', display: 'block', marginBottom: 6,
}
const inputSt: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', background: 'rgba(255,255,255,0.05)',
  border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8,
  padding: '10px 12px', color: 'white', fontSize: 14, outline: 'none',
}
