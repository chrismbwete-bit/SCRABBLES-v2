import { useState, useEffect } from 'react'
import { useAuthStore, UserProfile } from '../store/authStore'
import { supabase } from '../lib/supabase'

export default function AdminPanel() {
  const {
    adminSettings, fetchAdminSettings, updateAdminSettings,
    allPlayers, fetchAllPlayers, toggleBlockPlayer,
    adminWithdraw,
  } = useAuthStore()

  const [tab, setTab] = useState<'dashboard' | 'players' | 'matches' | 'wallet' | 'settings'>('dashboard')
  const [search, setSearch] = useState('')
  const [matches, setMatches] = useState<any[]>([])
  const [adminTransactions, setAdminTransactions] = useState<any[]>([])
  const [pwOld, setPwOld] = useState('')
  const [pwNew, setPwNew] = useState('')
  const [pwMsg, setPwMsg] = useState('')

  // Wallet admin
  const [wAmount, setWAmount] = useState('')
  const [wCurrency, setWCurrency] = useState<'USD' | 'CDF'>('USD')
  const [wMsg, setWMsg] = useState('')

  // Settings
  const [commission, setCommission] = useState(adminSettings.commission_percent)
  const [gameTimer, setGameTimer] = useState(adminSettings.game_timer_minutes)
  const [minBet, setMinBet] = useState(adminSettings.min_bet)
  const [maxBet, setMaxBet] = useState(adminSettings.max_bet)
  const [chatTimer, setChatTimer] = useState(adminSettings.chat_timer_minutes)

  useEffect(() => {
    fetchAdminSettings()
    fetchAllPlayers()
    fetchMatches()
    fetchAdminTransactions()
  }, [])

  useEffect(() => {
    setCommission(adminSettings.commission_percent)
    setGameTimer(adminSettings.game_timer_minutes)
    setMinBet(adminSettings.min_bet)
    setMaxBet(adminSettings.max_bet)
    setChatTimer(adminSettings.chat_timer_minutes)
  }, [adminSettings])

  const fetchMatches = async () => {
    const { data } = await supabase.from('matches').select('*').order('created_at', { ascending: false }).limit(50)
    if (data) setMatches(data)
  }

  const fetchAdminTransactions = async () => {
    const { data } = await supabase.from('admin_transactions').select('*').order('created_at', { ascending: false }).limit(50)
    if (data) setAdminTransactions(data)
  }

  const handleSaveSettings = async () => {
    await updateAdminSettings({
      commission_percent: commission,
      game_timer_minutes: gameTimer,
      min_bet: minBet,
      max_bet: maxBet,
      chat_timer_minutes: chatTimer,
    })
  }

  const handleChangePassword = async () => {
    if (pwOld !== adminSettings.admin_password) {
      setPwMsg('❌ Ancien mot de passe incorrect')
      return
    }
    if (pwNew.length < 3) {
      setPwMsg('❌ Le nouveau mot de passe doit avoir au moins 3 caractères')
      return
    }
    await updateAdminSettings({ admin_password: pwNew })
    setPwMsg('✅ Mot de passe admin modifié!')
    setPwOld('')
    setPwNew('')
  }

  const handleAdminWithdraw = async () => {
    const amt = parseFloat(wAmount)
    if (!amt || amt <= 0) return
    const success = await adminWithdraw(amt, wCurrency)
    if (success) {
      setWMsg('✅ Retrait effectué!')
      setWAmount('')
      fetchAdminTransactions()
    } else {
      setWMsg('❌ Solde admin insuffisant')
    }
  }

  const filteredPlayers = allPlayers.filter((u: UserProfile) =>
    u.username.toLowerCase().includes(search.toLowerCase()) ||
    (u.email || '').toLowerCase().includes(search.toLowerCase())
  )

  const totalCommissions = adminTransactions
    .filter((t: any) => t.type === 'commission')
    .reduce((sum: number, t: any) => sum + (t.amount_coins || 0), 0)

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white">
      {/* Header */}
      <div className="bg-gray-800/80 backdrop-blur border-b border-red-500/20 px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🔐</span>
            <div>
              <h1 className="text-xl font-black text-red-400">ADMIN PANEL</h1>
              <p className="text-xs text-gray-400">ScrabbleBet Pro Administration</p>
            </div>
          </div>
          <button onClick={() => window.location.href = '/'}
            className="px-4 py-2 bg-gray-700 text-gray-300 rounded-xl text-sm hover:bg-gray-600 transition">
            ← Retour à l'accueil
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          {[
            { key: 'dashboard' as const, label: '📊 Dashboard' },
            { key: 'players' as const, label: `👥 Joueurs (${allPlayers.length})` },
            { key: 'matches' as const, label: `🎮 Matchs (${matches.length})` },
            { key: 'wallet' as const, label: '💰 Wallet Admin' },
            { key: 'settings' as const, label: '⚙️ Paramètres' },
          ].map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`px-5 py-2.5 rounded-xl font-medium text-sm whitespace-nowrap transition ${tab === t.key ? 'bg-red-500 text-white' : 'bg-gray-700/50 text-gray-300 hover:bg-gray-700'}`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB: Dashboard */}
        {tab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Joueurs inscrits', val: allPlayers.length, icon: '👥', color: 'text-blue-400' },
                { label: 'Matchs joués', val: matches.length, icon: '🎮', color: 'text-green-400' },
                { label: 'Commissions totales', val: `${totalCommissions} coins`, icon: '💰', color: 'text-yellow-400' },
                { label: 'Wallet Admin', val: `${adminSettings.admin_wallet_coins} coins`, icon: '🏦', color: 'text-purple-400' },
              ].map((s, i) => (
                <div key={i} className="bg-gray-800/60 rounded-xl p-5 border border-gray-700/50">
                  <div className="text-3xl mb-2">{s.icon}</div>
                  <div className={`text-2xl font-bold ${s.color}`}>{s.val}</div>
                  <div className="text-xs text-gray-400 mt-1">{s.label}</div>
                </div>
              ))}
            </div>

            <div className="bg-gray-800/60 rounded-xl p-5 border border-gray-700/50">
              <h3 className="font-bold text-lg mb-3">💰 Wallet Admin</h3>
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-gray-700/50 rounded-lg p-4 text-center">
                  <div className="text-xs text-gray-400 mb-1">Coins</div>
                  <div className="text-xl font-bold text-yellow-400">{adminSettings.admin_wallet_coins.toLocaleString()}</div>
                </div>
                <div className="bg-gray-700/50 rounded-lg p-4 text-center">
                  <div className="text-xs text-gray-400 mb-1">USD</div>
                  <div className="text-xl font-bold text-green-400">${adminSettings.admin_wallet_usd.toFixed(2)}</div>
                </div>
                <div className="bg-gray-700/50 rounded-lg p-4 text-center">
                  <div className="text-xs text-gray-400 mb-1">CDF</div>
                  <div className="text-xl font-bold text-blue-400">{adminSettings.admin_wallet_cdf.toLocaleString()} FC</div>
                </div>
              </div>
            </div>

            <div className="bg-gray-800/60 rounded-xl p-5 border border-gray-700/50">
              <h3 className="font-bold text-lg mb-3">⚙️ Config actuelle</h3>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm">
                <div className="bg-gray-700/50 rounded-lg p-3"><span className="text-gray-400">Commission:</span> <span className="text-yellow-400 font-bold">{adminSettings.commission_percent}%</span></div>
                <div className="bg-gray-700/50 rounded-lg p-3"><span className="text-gray-400">Timer:</span> <span className="text-blue-400 font-bold">{adminSettings.game_timer_minutes} min</span></div>
                <div className="bg-gray-700/50 rounded-lg p-3"><span className="text-gray-400">Mise min:</span> <span className="text-green-400 font-bold">{adminSettings.min_bet}</span></div>
                <div className="bg-gray-700/50 rounded-lg p-3"><span className="text-gray-400">Mise max:</span> <span className="text-red-400 font-bold">{adminSettings.max_bet}</span></div>
                <div className="bg-gray-700/50 rounded-lg p-3"><span className="text-gray-400">Chat:</span> <span className="text-purple-400 font-bold">{adminSettings.chat_timer_minutes} min</span></div>
              </div>
            </div>
          </div>
        )}

        {/* TAB: Players */}
        {tab === 'players' && (
          <div className="space-y-4">
            <input type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="🔍 Rechercher un joueur..."
              className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-xl text-white focus:border-yellow-500 focus:outline-none" />

            <div className="space-y-2">
              {filteredPlayers.map((p: UserProfile) => (
                <div key={p.id} className="bg-gray-800/60 rounded-xl p-4 border border-gray-700/50 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full flex items-center justify-center font-bold text-gray-900">
                      {p.username[0].toUpperCase()}
                    </div>
                    <div>
                      <div className="font-bold flex items-center gap-2">
                        {p.username}
                        {p.is_online && <span className="w-2 h-2 bg-green-400 rounded-full" />}
                        {p.is_blocked && <span className="px-2 py-0.5 bg-red-500/20 text-red-400 text-xs rounded">Bloqué</span>}
                      </div>
                      <div className="text-xs text-gray-400">{p.email}</div>
                      <div className="text-xs text-gray-500 mt-1">
                        🪙 {p.coins} | 🏆 {p.wins}V/{p.losses}D | 🎮 {p.total_games} | 🎖️ {p.rank}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => toggleBlockPlayer(p.id, !p.is_blocked)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${p.is_blocked ? 'bg-green-500/20 text-green-400 hover:bg-green-500/30' : 'bg-red-500/20 text-red-400 hover:bg-red-500/30'}`}>
                      {p.is_blocked ? '✅ Débloquer' : '🚫 Bloquer'}
                    </button>
                  </div>
                </div>
              ))}
              {filteredPlayers.length === 0 && (
                <p className="text-center text-gray-500 py-8">Aucun joueur trouvé</p>
              )}
            </div>
          </div>
        )}

        {/* TAB: Matches */}
        {tab === 'matches' && (
          <div className="space-y-2">
            {matches.length === 0 ? (
              <p className="text-center text-gray-500 py-12">Aucun match enregistré</p>
            ) : (
              matches.map((m: any) => (
                <div key={m.id} className="bg-gray-800/60 rounded-xl p-4 border border-gray-700/50">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-bold">
                        Match {m.game_mode === 'ai' ? '🤖 vs IA' : '⚔️ En ligne'}
                        {m.ai_difficulty && <span className="text-gray-400 ml-2">({m.ai_difficulty})</span>}
                      </div>
                      <div className="text-xs text-gray-400 mt-1">
                        Score: {m.player1_score} - {m.player2_score} | Mise: {m.bet_amount} coins
                        {m.commission_amount > 0 && <span className="text-yellow-400"> | Commission: {m.commission_amount}</span>}
                      </div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                      m.status === 'finished' ? 'bg-green-500/20 text-green-400' :
                      m.status === 'playing' ? 'bg-blue-500/20 text-blue-400' :
                      m.status === 'cancelled' || m.status === 'abandoned' ? 'bg-red-500/20 text-red-400' :
                      'bg-gray-500/20 text-gray-400'
                    }`}>
                      {m.status}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500 mt-2">
                    {new Date(m.created_at).toLocaleString('fr-FR')}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB: Wallet Admin */}
        {tab === 'wallet' && (
          <div className="space-y-6">
            {/* Balance */}
            <div className="bg-gradient-to-br from-purple-900/40 to-blue-900/40 rounded-2xl p-6 border border-purple-500/30">
              <h3 className="text-lg text-gray-300 mb-4">🏦 Wallet Administrateur</h3>
              <div className="text-4xl font-black text-purple-400 mb-2">
                {adminSettings.admin_wallet_coins.toLocaleString()} <span className="text-lg">coins</span>
              </div>
              <div className="flex gap-6 text-sm mb-4">
                <span className="text-green-400">≈ ${adminSettings.admin_wallet_usd.toFixed(2)} USD</span>
                <span className="text-blue-400">≈ {adminSettings.admin_wallet_cdf.toLocaleString()} CDF</span>
              </div>
              <div className="bg-gray-800/60 rounded-lg p-3 text-sm">
                <span className="text-gray-400">Total commissions gagnées: </span>
                <span className="text-yellow-400 font-bold">{totalCommissions.toLocaleString()} coins</span>
              </div>
            </div>

            {/* Withdraw */}
            <div className="bg-gray-800/60 rounded-2xl p-6 border border-gray-700/50">
              <h4 className="font-bold text-lg mb-4 text-red-400">📤 Retrait Admin</h4>
              <div className="space-y-4">
                <div className="flex gap-3">
                  <button onClick={() => setWCurrency('USD')}
                    className={`flex-1 py-3 rounded-xl font-bold transition ${wCurrency === 'USD' ? 'bg-green-600 text-white border-2 border-green-400' : 'bg-gray-700 text-gray-300'}`}>
                    💵 USD
                  </button>
                  <button onClick={() => setWCurrency('CDF')}
                    className={`flex-1 py-3 rounded-xl font-bold transition ${wCurrency === 'CDF' ? 'bg-blue-600 text-white border-2 border-blue-400' : 'bg-gray-700 text-gray-300'}`}>
                    🇨🇩 CDF
                  </button>
                </div>
                <input type="number" value={wAmount} onChange={e => setWAmount(e.target.value)}
                  placeholder={`Montant en ${wCurrency}`}
                  className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-xl text-white text-lg font-bold focus:border-red-500 focus:outline-none" />
                {wMsg && (
                  <div className={`${wMsg.includes('✅') ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'} rounded-lg p-3 text-sm`}>{wMsg}</div>
                )}
                <button onClick={handleAdminWithdraw}
                  className="w-full py-3 bg-gradient-to-r from-red-500 to-red-600 text-white font-bold rounded-xl hover:from-red-400 hover:to-red-500 transition">
                  📤 Retirer
                </button>
              </div>
            </div>

            {/* Admin Transaction History */}
            <div className="bg-gray-800/60 rounded-2xl p-6 border border-gray-700/50">
              <h4 className="font-bold text-lg mb-4">📜 Historique des commissions & retraits</h4>
              {adminTransactions.length === 0 ? (
                <p className="text-gray-500 text-center py-8">Aucune transaction admin</p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {adminTransactions.map((tx: any) => (
                    <div key={tx.id} className="flex items-center justify-between bg-gray-700/30 rounded-lg p-3">
                      <div className="flex items-center gap-3">
                        <span className="text-xl">{tx.type === 'commission' ? '💰' : '📤'}</span>
                        <div>
                          <div className="text-sm font-medium">{tx.description}</div>
                          <div className="text-xs text-gray-400">{new Date(tx.created_at).toLocaleString('fr-FR')}</div>
                        </div>
                      </div>
                      <div className={`font-bold ${tx.type === 'commission' ? 'text-green-400' : 'text-red-400'}`}>
                        {tx.type === 'commission' ? '+' : '-'}{tx.amount_coins} coins
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: Settings */}
        {tab === 'settings' && (
          <div className="space-y-6">
            {/* Commission & Game Settings */}
            <div className="bg-gray-800/60 rounded-2xl p-6 border border-gray-700/50">
              <h4 className="font-bold text-lg mb-4 text-yellow-400">💸 Commission & Jeu</h4>
              <div className="space-y-4">
                <div>
                  <label className="flex justify-between text-sm text-gray-300 mb-2">
                    <span>Commission par défi</span>
                    <span className="text-yellow-400 font-bold">{commission}%</span>
                  </label>
                  <input type="range" min={1} max={20} step={0.5} value={commission}
                    onChange={e => setCommission(parseFloat(e.target.value))}
                    className="w-full accent-yellow-500" />
                  <div className="flex justify-between text-xs text-gray-500"><span>1%</span><span>20%</span></div>
                </div>
                <div>
                  <label className="flex justify-between text-sm text-gray-300 mb-2">
                    <span>Durée des parties</span>
                    <span className="text-blue-400 font-bold">{gameTimer} min</span>
                  </label>
                  <input type="range" min={10} max={60} step={5} value={gameTimer}
                    onChange={e => setGameTimer(parseInt(e.target.value))}
                    className="w-full accent-blue-500" />
                  <div className="flex justify-between text-xs text-gray-500"><span>10 min</span><span>60 min</span></div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm text-gray-300 mb-2 block">Mise minimum (coins)</label>
                    <input type="number" value={minBet} onChange={e => setMinBet(parseInt(e.target.value) || 0)}
                      className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-xl text-white focus:border-yellow-500 focus:outline-none" />
                  </div>
                  <div>
                    <label className="text-sm text-gray-300 mb-2 block">Mise maximum (coins)</label>
                    <input type="number" value={maxBet} onChange={e => setMaxBet(parseInt(e.target.value) || 0)}
                      className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-xl text-white focus:border-yellow-500 focus:outline-none" />
                  </div>
                </div>
                <div>
                  <label className="flex justify-between text-sm text-gray-300 mb-2">
                    <span>Temps de chat pré-match</span>
                    <span className="text-purple-400 font-bold">{chatTimer} min</span>
                  </label>
                  <input type="range" min={5} max={30} step={5} value={chatTimer}
                    onChange={e => setChatTimer(parseInt(e.target.value))}
                    className="w-full accent-purple-500" />
                </div>
                <button onClick={handleSaveSettings}
                  className="w-full py-3 bg-gradient-to-r from-yellow-500 to-yellow-600 text-gray-900 font-bold rounded-xl hover:from-yellow-400 hover:to-yellow-500 transition">
                  💾 Sauvegarder les paramètres
                </button>
              </div>
            </div>

            {/* IA Settings */}
            <div className="bg-gray-800/60 rounded-2xl p-6 border border-gray-700/50">
              <h4 className="font-bold text-lg mb-4 text-blue-400">🤖 Niveaux IA</h4>
              <div className="space-y-3">
                {[
                  { level: 'Simple', desc: 'Mots de 2-3 lettres, stratégie basique', color: 'bg-green-500/20 text-green-400 border-green-500/30' },
                  { level: 'Normal', desc: 'Mots de 2-4 lettres, bonus simples', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
                  { level: 'Difficile', desc: 'Mots de 2-5 lettres, cherche les bonus', color: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' },
                  { level: 'Dur', desc: 'Mots de 2-6 lettres, stratégie avancée', color: 'bg-orange-500/20 text-orange-400 border-orange-500/30' },
                  { level: 'Expert', desc: 'Mots de 2-7 lettres, stratégie maximale', color: 'bg-red-500/20 text-red-400 border-red-500/30' },
                ].map(ai => (
                  <div key={ai.level} className={`rounded-xl p-4 border ${ai.color}`}>
                    <div className="font-bold">{ai.level}</div>
                    <div className="text-xs opacity-70 mt-1">{ai.desc}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Change Password */}
            <div className="bg-gray-800/60 rounded-2xl p-6 border border-gray-700/50">
              <h4 className="font-bold text-lg mb-4 text-red-400">🔑 Changer le mot de passe Admin</h4>
              <div className="space-y-4">
                <div>
                  <label className="text-sm text-gray-300 mb-1.5 block">Ancien mot de passe</label>
                  <input type="password" value={pwOld} onChange={e => setPwOld(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-xl text-white focus:border-red-500 focus:outline-none" />
                </div>
                <div>
                  <label className="text-sm text-gray-300 mb-1.5 block">Nouveau mot de passe</label>
                  <input type="password" value={pwNew} onChange={e => setPwNew(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-xl text-white focus:border-red-500 focus:outline-none" />
                </div>
                {pwMsg && (
                  <div className={`${pwMsg.includes('✅') ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'} rounded-lg p-3 text-sm`}>{pwMsg}</div>
                )}
                <button onClick={handleChangePassword}
                  className="w-full py-3 bg-gradient-to-r from-red-500 to-red-600 text-white font-bold rounded-xl hover:from-red-400 hover:to-red-500 transition">
                  🔑 Changer le mot de passe
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
