import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'

export default function Register() {
  const navigate = useNavigate()
  const { signUp } = useAuthStore()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (password.length < 6) { setError('Le mot de passe doit contenir au moins 6 caractères'); return }
    if (password !== confirmPassword) { setError('Les mots de passe ne correspondent pas'); return }
    if (username.length < 3) { setError('Le nom d\'utilisateur doit contenir au moins 3 caractères'); return }

    setLoading(true)
    const { error: err } = await signUp(email, password, username)
    setLoading(false)
    if (err) {
      if (err.includes('Vérifiez')) {
        setError(err)
        setTimeout(() => navigate('/login'), 3000)
      } else {
        setError(err)
      }
    } else {
      navigate('/dashboard')
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-green-900 to-gray-900 flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden">
        {[...'SCRABBLEBET'].map((l, i) => (
          <div key={i} className="absolute text-6xl font-bold text-green-500/5 animate-pulse"
            style={{ left: `${(i * 10) % 90}%`, top: `${(i * 15) % 80}%`, animationDelay: `${i * 0.3}s` }}>
            {l}
          </div>
        ))}
      </div>

      <div className="relative w-full max-w-md">
        <div className="bg-gray-800/80 backdrop-blur-xl rounded-2xl border border-green-500/20 p-8 shadow-2xl">
          <div className="text-center mb-8">
            <Link to="/" className="inline-block">
              <h1 className="text-3xl font-black">
                <span className="text-yellow-400">SCRABBLE</span>
                <span className="text-green-400">BET</span>
              </h1>
            </Link>
            <p className="text-gray-400 mt-2">Créez votre compte et recevez 1,000 coins 🎁</p>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            {error && (
              <div className={`${error.includes('✅') || error.includes('Vérifiez') ? 'bg-green-500/20 border-green-500/50 text-green-300' : 'bg-red-500/20 border-red-500/50 text-red-300'} border rounded-lg p-3 text-sm`}>{error}</div>
            )}
            <div>
              <label className="block text-gray-300 text-sm mb-1.5">Nom d'utilisateur</label>
              <input type="text" value={username} onChange={e => setUsername(e.target.value)} required
                className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-xl text-white focus:border-green-500 focus:outline-none transition" placeholder="VotreNom" />
            </div>
            <div>
              <label className="block text-gray-300 text-sm mb-1.5">Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required
                className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-xl text-white focus:border-green-500 focus:outline-none transition" placeholder="votre@email.com" />
            </div>
            <div>
              <label className="block text-gray-300 text-sm mb-1.5">Mot de passe</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} required
                className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-xl text-white focus:border-green-500 focus:outline-none transition" placeholder="••••••••" />
            </div>
            <div>
              <label className="block text-gray-300 text-sm mb-1.5">Confirmer le mot de passe</label>
              <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required
                className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-xl text-white focus:border-green-500 focus:outline-none transition" placeholder="••••••••" />
            </div>
            <button type="submit" disabled={loading}
              className="w-full py-3 bg-gradient-to-r from-green-500 to-green-600 text-white font-bold rounded-xl hover:from-green-400 hover:to-green-500 transition disabled:opacity-50">
              {loading ? '⏳ Création...' : '🎮 Créer mon compte'}
            </button>
            <div className="text-center text-sm">
              <Link to="/login" className="text-yellow-400 hover:underline">Déjà un compte? Se connecter</Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
