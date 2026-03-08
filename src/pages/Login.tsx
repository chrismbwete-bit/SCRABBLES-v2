import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'

export default function Login() {
  const navigate = useNavigate()
  const { signIn, resetPassword } = useAuthStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showReset, setShowReset] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [resetMsg, setResetMsg] = useState('')

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error: err } = await signIn(email, password)
    setLoading(false)
    if (err) {
      setError(err)
    } else {
      navigate('/dashboard')
    }
  }

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setResetMsg('')
    const { error: err } = await resetPassword(resetEmail)
    if (err) setResetMsg(err)
    else setResetMsg('✅ Email de récupération envoyé! Vérifiez votre boîte.')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-green-900 to-gray-900 flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden">
        {[...'SCRABBLEBET'].map((l, i) => (
          <div key={i} className="absolute text-6xl font-bold text-yellow-500/5 animate-pulse"
            style={{ left: `${(i * 10) % 90}%`, top: `${(i * 15) % 80}%`, animationDelay: `${i * 0.3}s` }}>
            {l}
          </div>
        ))}
      </div>

      <div className="relative w-full max-w-md">
        <div className="bg-gray-800/80 backdrop-blur-xl rounded-2xl border border-yellow-500/20 p-8 shadow-2xl">
          <div className="text-center mb-8">
            <Link to="/" className="inline-block">
              <h1 className="text-3xl font-black">
                <span className="text-yellow-400">SCRABBLE</span>
                <span className="text-green-400">BET</span>
              </h1>
            </Link>
            <p className="text-gray-400 mt-2">
              {showReset ? 'Récupération du mot de passe' : 'Connexion à votre compte'}
            </p>
          </div>

          {!showReset ? (
            <form onSubmit={handleLogin} className="space-y-5">
              {error && (
                <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-3 text-red-300 text-sm">{error}</div>
              )}
              <div>
                <label className="block text-gray-300 text-sm mb-1.5">Email</label>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} required
                  className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-xl text-white focus:border-yellow-500 focus:outline-none transition" placeholder="votre@email.com" />
              </div>
              <div>
                <label className="block text-gray-300 text-sm mb-1.5">Mot de passe</label>
                <input type="password" value={password} onChange={e => setPassword(e.target.value)} required
                  className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-xl text-white focus:border-yellow-500 focus:outline-none transition" placeholder="••••••••" />
              </div>
              <button type="submit" disabled={loading}
                className="w-full py-3 bg-gradient-to-r from-yellow-500 to-yellow-600 text-gray-900 font-bold rounded-xl hover:from-yellow-400 hover:to-yellow-500 transition disabled:opacity-50">
                {loading ? '⏳ Connexion...' : '🎮 Se connecter'}
              </button>
              <div className="flex justify-between text-sm">
                <button type="button" onClick={() => setShowReset(true)} className="text-yellow-400 hover:underline">
                  Mot de passe oublié?
                </button>
                <Link to="/register" className="text-green-400 hover:underline">Créer un compte</Link>
              </div>
            </form>
          ) : (
            <form onSubmit={handleReset} className="space-y-5">
              {resetMsg && (
                <div className={`${resetMsg.includes('✅') ? 'bg-green-500/20 border-green-500/50 text-green-300' : 'bg-red-500/20 border-red-500/50 text-red-300'} border rounded-lg p-3 text-sm`}>{resetMsg}</div>
              )}
              <div>
                <label className="block text-gray-300 text-sm mb-1.5">Email du compte</label>
                <input type="email" value={resetEmail} onChange={e => setResetEmail(e.target.value)} required
                  className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-xl text-white focus:border-yellow-500 focus:outline-none transition" placeholder="votre@email.com" />
              </div>
              <button type="submit"
                className="w-full py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white font-bold rounded-xl hover:from-blue-400 hover:to-blue-500 transition">
                📧 Envoyer le lien de récupération
              </button>
              <button type="button" onClick={() => setShowReset(false)} className="w-full text-gray-400 hover:text-white text-sm">
                ← Retour à la connexion
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
