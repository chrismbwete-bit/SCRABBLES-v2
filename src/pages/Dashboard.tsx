import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { useGameStore } from '../store/gameStore'
import ScrabbleLogo from '../components/ScrabbleLogo'

const USD_TO_COINS = 1000
const CDF_TO_COINS = 0.5
const USD_TO_CDF = 2800

export default function Dashboard() {
  const navigate = useNavigate()
  const { user, signOut, deposit, withdraw, fetchTransactions, transactions, notifications, fetchNotifications, markNotificationRead, adminSettings } = useAuthStore()
  const { initGame } = useGameStore()

  const [tab, setTab] = useState<'play' | 'wallet' | 'rank' | 'notif'>('play')
  const [showAIModal, setShowAIModal] = useState(false)
  const [showOnlineModal, setShowOnlineModal] = useState(false)
  const [aiDifficulty, setAiDifficulty] = useState<'simple' | 'normal' | 'difficile' | 'dur' | 'expert'>('normal')
  const [betAmount, setBetAmount] = useState(100)

  // Wallet state
  const [walletAction, setWalletAction] = useState<'deposit' | 'withdraw'>('deposit')
  const [walletCurrency, setWalletCurrency] = useState<'USD' | 'CDF'>('USD')
  const [walletAmount, setWalletAmount] = useState('')
  const [walletMethod, setWalletMethod] = useState('M-Pesa')
  const [walletPhone, setWalletPhone] = useState('+243')
  const [walletStep, setWalletStep] = useState(1)
  const [walletMsg, setWalletMsg] = useState('')

  useEffect(() => {
    if (!user) navigate('/login')
    fetchTransactions()
    fetchNotifications()
  }, [user])

  if (!user) return null

  const coinsToUSD = (c: number) => (c / USD_TO_COINS).toFixed(2)
  const coinsToCDF = (c: number) => ((c / USD_TO_COINS) * USD_TO_CDF).toFixed(0)
  const inputToCoins = () => {
    const amt = parseFloat(walletAmount) || 0
    return walletCurrency === 'USD' ? amt * USD_TO_COINS : Math.floor(amt * CDF_TO_COINS)
  }

  const handleWalletSubmit = async () => {
    const amt = parseFloat(walletAmount) || 0
    if (amt <= 0) return
    setWalletMsg('')
    let success = false
    if (walletAction === 'deposit') {
      success = await deposit(amt, walletCurrency, walletMethod, walletPhone)
    } else {
      success = await withdraw(amt, walletCurrency, walletMethod, walletPhone)
    }
    if (success) {
      setWalletStep(3)
      setWalletMsg('✅ Transaction réussie!')
    } else {
      setWalletMsg('❌ Solde insuffisant ou erreur.')
    }
  }

  const handleStartAI = () => {
    if (user.coins < betAmount) return
    const commission = Math.floor(betAmount * (adminSettings.commission_percent / 100))
    initGame('ai', betAmount - commission, aiDifficulty)
    navigate('/game')
  }

  const ratio = user.total_games > 0 ? ((user.wins / user.total_games) * 100).toFixed(1) : '0'
  const unreadNotifs = notifications.filter(n => !n.is_read).length

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white">
      {/* Top Bar */}
      <div className="bg-gray-800/80 backdrop-blur border-b border-yellow-500/20 px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <ScrabbleLogo />
          <div className="flex items-center gap-4">
            <div className="bg-yellow-500/20 rounded-xl px-4 py-2 flex items-center gap-2">
              <span className="text-yellow-400 text-lg">🪙</span>
              <span className="text-yellow-400 font-bold">{user.coins.toLocaleString()}</span>
              <span className="text-gray-400 text-xs">(${coinsToUSD(user.coins)})</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full flex items-center justify-center font-bold text-gray-900">
                {user.username[0].toUpperCase()}
              </div>
              <span className="text-sm font-medium hidden sm:block">{user.username}</span>
            </div>
            <button onClick={() => { signOut(); navigate('/') }} className="text-gray-400 hover:text-red-400 transition text-sm">
              🚪
            </button>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
          {[
            { label: 'Victoires', val: user.wins, icon: '🏆', color: 'text-green-400' },
            { label: 'Défaites', val: user.losses, icon: '💀', color: 'text-red-400' },
            { label: 'Ratio', val: `${ratio}%`, icon: '📊', color: 'text-blue-400' },
            { label: 'Parties', val: user.total_games, icon: '🎮', color: 'text-purple-400' },
            { label: 'Rang', val: user.rank, icon: '🎖️', color: 'text-yellow-400' },
          ].map((s, i) => (
            <div key={i} className="bg-gray-800/60 backdrop-blur rounded-xl p-4 border border-gray-700/50 text-center">
              <div className="text-2xl mb-1">{s.icon}</div>
              <div className={`text-xl font-bold ${s.color}`}>{s.val}</div>
              <div className="text-xs text-gray-400">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          {[
            { key: 'play' as const, label: '🎮 Jouer', },
            { key: 'wallet' as const, label: `💰 Wallet`, },
            { key: 'rank' as const, label: '🏆 Classement', },
            { key: 'notif' as const, label: `🔔 Notifications ${unreadNotifs > 0 ? `(${unreadNotifs})` : ''}`, },
          ].map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`px-5 py-2.5 rounded-xl font-medium text-sm whitespace-nowrap transition ${tab === t.key ? 'bg-yellow-500 text-gray-900' : 'bg-gray-700/50 text-gray-300 hover:bg-gray-700'}`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB: Play */}
        {tab === 'play' && (
          <div className="grid md:grid-cols-2 gap-6">
            <div onClick={() => setShowAIModal(true)}
              className="bg-gradient-to-br from-blue-900/60 to-purple-900/60 rounded-2xl p-8 border border-blue-500/30 cursor-pointer hover:border-blue-400/60 transition group">
              <div className="text-5xl mb-4 group-hover:scale-110 transition">🤖</div>
              <h3 className="text-2xl font-bold text-blue-300 mb-2">Jouer vs IA</h3>
              <p className="text-gray-400">5 niveaux de difficulté. Entraînez-vous et gagnez des coins!</p>
              <div className="flex gap-2 mt-4 flex-wrap">
                {['Simple', 'Normal', 'Difficile', 'Dur', 'Expert'].map(d => (
                  <span key={d} className="px-2 py-1 bg-blue-500/20 text-blue-300 rounded text-xs">{d}</span>
                ))}
              </div>
            </div>
            <div onClick={() => setShowOnlineModal(true)}
              className="bg-gradient-to-br from-green-900/60 to-yellow-900/60 rounded-2xl p-8 border border-green-500/30 cursor-pointer hover:border-green-400/60 transition group">
              <div className="text-5xl mb-4 group-hover:scale-110 transition">⚔️</div>
              <h3 className="text-2xl font-bold text-green-300 mb-2">Match en Ligne</h3>
              <p className="text-gray-400">Défiez des joueurs réels. Chat + confrontation avec paris!</p>
              <div className="mt-4 text-sm text-yellow-400">💬 20 min de chat avant la partie</div>
            </div>
          </div>
        )}

        {/* TAB: Wallet */}
        {tab === 'wallet' && (
          <div className="space-y-6">
            {/* Balance Card */}
            <div className="bg-gradient-to-br from-yellow-900/40 to-orange-900/40 rounded-2xl p-6 border border-yellow-500/30">
              <h3 className="text-lg text-gray-300 mb-4">💰 Votre Solde</h3>
              <div className="text-4xl font-black text-yellow-400 mb-2">{user.coins.toLocaleString()} <span className="text-lg">coins</span></div>
              <div className="flex gap-6 text-sm">
                <span className="text-green-400">≈ ${coinsToUSD(user.coins)} USD</span>
                <span className="text-blue-400">≈ {parseInt(coinsToCDF(user.coins)).toLocaleString()} CDF</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
                <div className="bg-gray-800/60 rounded-lg p-3 text-center">
                  <div className="text-xs text-gray-400">Dépôts USD</div>
                  <div className="text-green-400 font-bold">${user.total_deposit_usd.toFixed(2)}</div>
                </div>
                <div className="bg-gray-800/60 rounded-lg p-3 text-center">
                  <div className="text-xs text-gray-400">Dépôts CDF</div>
                  <div className="text-green-400 font-bold">{user.total_deposit_cdf.toLocaleString()} CDF</div>
                </div>
                <div className="bg-gray-800/60 rounded-lg p-3 text-center">
                  <div className="text-xs text-gray-400">Retraits USD</div>
                  <div className="text-red-400 font-bold">${user.total_withdraw_usd.toFixed(2)}</div>
                </div>
                <div className="bg-gray-800/60 rounded-lg p-3 text-center">
                  <div className="text-xs text-gray-400">Retraits CDF</div>
                  <div className="text-red-400 font-bold">{user.total_withdraw_cdf.toLocaleString()} CDF</div>
                </div>
              </div>
              <div className="mt-4 text-xs text-gray-500">Taux: 1 USD = {USD_TO_COINS} coins = {USD_TO_CDF.toLocaleString()} CDF</div>
            </div>

            {/* Deposit / Withdraw Form */}
            <div className="bg-gray-800/60 rounded-2xl p-6 border border-gray-700/50">
              <div className="flex gap-2 mb-6">
                <button onClick={() => { setWalletAction('deposit'); setWalletStep(1); setWalletMsg('') }}
                  className={`flex-1 py-2.5 rounded-xl font-bold transition ${walletAction === 'deposit' ? 'bg-green-500 text-white' : 'bg-gray-700 text-gray-300'}`}>
                  📥 Dépôt
                </button>
                <button onClick={() => { setWalletAction('withdraw'); setWalletStep(1); setWalletMsg('') }}
                  className={`flex-1 py-2.5 rounded-xl font-bold transition ${walletAction === 'withdraw' ? 'bg-red-500 text-white' : 'bg-gray-700 text-gray-300'}`}>
                  📤 Retrait
                </button>
              </div>

              {walletStep === 1 && (
                <div className="space-y-4">
                  {/* Currency */}
                  <div>
                    <label className="text-sm text-gray-400 mb-2 block">Devise</label>
                    <div className="flex gap-3">
                      <button onClick={() => setWalletCurrency('USD')}
                        className={`flex-1 py-3 rounded-xl font-bold text-lg transition ${walletCurrency === 'USD' ? 'bg-green-600 text-white border-2 border-green-400' : 'bg-gray-700 text-gray-300'}`}>
                        💵 USD ($)
                      </button>
                      <button onClick={() => setWalletCurrency('CDF')}
                        className={`flex-1 py-3 rounded-xl font-bold text-lg transition ${walletCurrency === 'CDF' ? 'bg-blue-600 text-white border-2 border-blue-400' : 'bg-gray-700 text-gray-300'}`}>
                        🇨🇩 CDF (FC)
                      </button>
                    </div>
                  </div>
                  {/* Amount */}
                  <div>
                    <label className="text-sm text-gray-400 mb-2 block">Montant ({walletCurrency})</label>
                    <input type="number" value={walletAmount} onChange={e => setWalletAmount(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-xl text-white text-xl font-bold focus:border-yellow-500 focus:outline-none"
                      placeholder={walletCurrency === 'USD' ? '10.00' : '5000'} />
                    <div className="flex gap-2 mt-2">
                      {(walletCurrency === 'USD' ? [5, 10, 25, 50, 100] : [5000, 10000, 25000, 50000, 100000]).map(v => (
                        <button key={v} onClick={() => setWalletAmount(v.toString())}
                          className="flex-1 py-1.5 bg-gray-700 rounded-lg text-xs text-gray-300 hover:bg-gray-600 transition">
                          {walletCurrency === 'USD' ? `$${v}` : `${v.toLocaleString()}`}
                        </button>
                      ))}
                    </div>
                    {walletAmount && (
                      <div className="mt-2 text-sm text-yellow-400">= {inputToCoins().toLocaleString()} coins</div>
                    )}
                  </div>
                  {/* Method */}
                  <div>
                    <label className="text-sm text-gray-400 mb-2 block">Méthode de paiement</label>
                    <div className="grid grid-cols-3 gap-2">
                      {['M-Pesa', 'Airtel Money', 'Orange Money'].map(m => (
                        <button key={m} onClick={() => setWalletMethod(m)}
                          className={`py-2.5 rounded-xl text-sm font-medium transition ${walletMethod === m ? 'bg-yellow-500 text-gray-900' : 'bg-gray-700 text-gray-300'}`}>
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  {/* Phone */}
                  <div>
                    <label className="text-sm text-gray-400 mb-2 block">Numéro de téléphone</label>
                    <input type="tel" value={walletPhone} onChange={e => setWalletPhone(e.target.value)}
                      className="w-full px-4 py-3 bg-gray-700/50 border border-gray-600 rounded-xl text-white focus:border-yellow-500 focus:outline-none"
                      placeholder="+243 XX XXX XXXX" />
                  </div>
                  <button onClick={() => setWalletStep(2)} disabled={!walletAmount || parseFloat(walletAmount) <= 0}
                    className="w-full py-3 bg-gradient-to-r from-yellow-500 to-yellow-600 text-gray-900 font-bold rounded-xl hover:from-yellow-400 hover:to-yellow-500 transition disabled:opacity-50">
                    Continuer →
                  </button>
                </div>
              )}

              {walletStep === 2 && (
                <div className="space-y-4">
                  <h4 className="text-lg font-bold text-yellow-400">📋 Confirmation</h4>
                  <div className="bg-gray-700/50 rounded-xl p-4 space-y-2 text-sm">
                    <div className="flex justify-between"><span className="text-gray-400">Type:</span><span className={walletAction === 'deposit' ? 'text-green-400' : 'text-red-400'}>{walletAction === 'deposit' ? '📥 Dépôt' : '📤 Retrait'}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">Montant:</span><span className="text-white font-bold">{parseFloat(walletAmount).toLocaleString()} {walletCurrency}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">En coins:</span><span className="text-yellow-400 font-bold">{inputToCoins().toLocaleString()} coins</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">Méthode:</span><span className="text-white">{walletMethod}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400">Téléphone:</span><span className="text-white">{walletPhone}</span></div>
                    {walletAction === 'withdraw' && (
                      <div className="flex justify-between"><span className="text-gray-400">Solde après:</span><span className="text-white">{(user.coins - inputToCoins()).toLocaleString()} coins</span></div>
                    )}
                  </div>
                  {walletMsg && <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-3 text-red-300 text-sm">{walletMsg}</div>}
                  <div className="flex gap-3">
                    <button onClick={() => setWalletStep(1)} className="flex-1 py-3 bg-gray-700 text-gray-300 rounded-xl font-bold">← Retour</button>
                    <button onClick={handleWalletSubmit}
                      className={`flex-1 py-3 font-bold rounded-xl transition ${walletAction === 'deposit' ? 'bg-green-500 text-white hover:bg-green-400' : 'bg-red-500 text-white hover:bg-red-400'}`}>
                      ✅ Confirmer
                    </button>
                  </div>
                </div>
              )}

              {walletStep === 3 && (
                <div className="text-center py-8">
                  <div className="text-6xl mb-4">✅</div>
                  <h4 className="text-xl font-bold text-green-400 mb-2">Transaction Réussie!</h4>
                  <p className="text-gray-400 mb-2">Votre nouveau solde:</p>
                  <div className="text-3xl font-black text-yellow-400">{user.coins.toLocaleString()} coins</div>
                  <button onClick={() => { setWalletStep(1); setWalletAmount(''); setWalletMsg('') }}
                    className="mt-6 px-8 py-3 bg-yellow-500 text-gray-900 font-bold rounded-xl">
                    Nouvelle transaction
                  </button>
                </div>
              )}
            </div>

            {/* Transaction History */}
            <div className="bg-gray-800/60 rounded-2xl p-6 border border-gray-700/50">
              <h3 className="text-lg font-bold text-white mb-4">📜 Historique des transactions</h3>
              {transactions.length === 0 ? (
                <p className="text-gray-500 text-center py-8">Aucune transaction</p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {transactions.map((tx: any) => (
                    <div key={tx.id} className="flex items-center justify-between bg-gray-700/30 rounded-lg p-3">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{tx.type === 'deposit' ? '📥' : tx.type === 'withdraw' ? '📤' : tx.type === 'win' ? '🏆' : tx.type === 'bet' ? '🎲' : '💰'}</span>
                        <div>
                          <div className="text-sm font-medium">{tx.description}</div>
                          <div className="text-xs text-gray-400">{new Date(tx.created_at).toLocaleString('fr-FR')}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`font-bold ${tx.type === 'deposit' || tx.type === 'win' ? 'text-green-400' : 'text-red-400'}`}>
                          {tx.type === 'deposit' || tx.type === 'win' ? '+' : '-'}{tx.amount_coins.toLocaleString()} coins
                        </div>
                        <div className="text-xs text-gray-400">{tx.amount} {tx.currency}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: Rank */}
        {tab === 'rank' && (
          <div className="bg-gray-800/60 rounded-2xl p-6 border border-gray-700/50">
            <h3 className="text-xl font-bold text-yellow-400 mb-4">🏆 Classement</h3>
            <p className="text-gray-400 text-center py-12">Le classement sera disponible avec plus de joueurs connectés.</p>
          </div>
        )}

        {/* TAB: Notifications */}
        {tab === 'notif' && (
          <div className="bg-gray-800/60 rounded-2xl p-6 border border-gray-700/50">
            <h3 className="text-xl font-bold text-yellow-400 mb-4">🔔 Notifications</h3>
            {notifications.length === 0 ? (
              <p className="text-gray-400 text-center py-12">Aucune notification</p>
            ) : (
              <div className="space-y-2">
                {notifications.map(n => (
                  <div key={n.id}
                    onClick={() => !n.is_read && markNotificationRead(n.id)}
                    className={`p-4 rounded-xl border cursor-pointer transition ${n.is_read ? 'bg-gray-700/30 border-gray-700/50' : 'bg-yellow-500/10 border-yellow-500/30'}`}>
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-sm">{n.title}</h4>
                        <p className="text-gray-400 text-sm mt-1">{n.message}</p>
                      </div>
                      {!n.is_read && <span className="w-2 h-2 bg-yellow-400 rounded-full mt-1" />}
                    </div>
                    <div className="text-xs text-gray-500 mt-2">{new Date(n.created_at).toLocaleString('fr-FR')}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* AI Modal */}
      {showAIModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gray-800 rounded-2xl border border-blue-500/30 p-6 w-full max-w-md">
            <h3 className="text-xl font-bold text-blue-400 mb-6">🤖 Jouer contre l'IA</h3>
            <div className="space-y-4">
              <div>
                <label className="text-sm text-gray-400 mb-2 block">Niveau de difficulté</label>
                <div className="grid grid-cols-5 gap-1">
                  {(['simple', 'normal', 'difficile', 'dur', 'expert'] as const).map(d => (
                    <button key={d} onClick={() => setAiDifficulty(d)}
                      className={`py-2 rounded-lg text-xs font-bold transition capitalize ${aiDifficulty === d ? 'bg-blue-500 text-white' : 'bg-gray-700 text-gray-300'}`}>
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-sm text-gray-400 mb-2 block">Mise ({betAmount} coins = ${(betAmount / USD_TO_COINS).toFixed(2)})</label>
                <input type="range" min={adminSettings.min_bet} max={Math.min(adminSettings.max_bet, user.coins)} step={50} value={betAmount}
                  onChange={e => setBetAmount(parseInt(e.target.value))}
                  className="w-full accent-yellow-500" />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>{adminSettings.min_bet} coins</span>
                  <span className="text-yellow-400 font-bold">{betAmount} coins</span>
                  <span>{Math.min(adminSettings.max_bet, user.coins)} coins</span>
                </div>
                <div className="text-xs text-gray-500 mt-1">Commission: {adminSettings.commission_percent}% = {Math.floor(betAmount * adminSettings.commission_percent / 100)} coins</div>
              </div>
              <div className="flex gap-3 mt-6">
                <button onClick={() => setShowAIModal(false)} className="flex-1 py-3 bg-gray-700 text-gray-300 rounded-xl font-bold">Annuler</button>
                <button onClick={handleStartAI} disabled={user.coins < betAmount}
                  className="flex-1 py-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white font-bold rounded-xl disabled:opacity-50">
                  🎮 Lancer!
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Online Modal */}
      {showOnlineModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gray-800 rounded-2xl border border-green-500/30 p-6 w-full max-w-md">
            <h3 className="text-xl font-bold text-green-400 mb-4">⚔️ Match en Ligne</h3>
            <p className="text-gray-400 mb-4">
              Recherche d'un adversaire... Les matchs en ligne nécessitent un serveur temps réel.
              Cette fonctionnalité sera disponible avec l'intégration WebSocket complète.
            </p>
            <div className="bg-gray-700/50 rounded-xl p-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse" />
                <span className="text-sm text-gray-300">En attente d'un adversaire...</span>
              </div>
            </div>
            <button onClick={() => setShowOnlineModal(false)} className="w-full py-3 bg-gray-700 text-gray-300 rounded-xl font-bold">
              Annuler
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
