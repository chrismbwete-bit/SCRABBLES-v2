import { create } from 'zustand'
import { supabase } from '../lib/supabase'

export interface Transaction {
  id: string
  type: 'deposit' | 'withdraw' | 'bet' | 'win' | 'commission' | 'refund' | 'bonus'
  amount: number
  currency: 'USD' | 'CDF' | 'coins'
  amount_coins: number
  description: string
  method?: string
  phone?: string
  status: 'completed' | 'pending' | 'failed' | 'cancelled'
  created_at: string
  related_match_id?: string
  related_challenge_id?: string
}

export interface UserProfile {
  id: string
  username: string
  email: string
  avatar_url?: string
  coins: number
  total_deposit_cdf: number
  total_deposit_usd: number
  total_withdraw_cdf: number
  total_withdraw_usd: number
  wins: number
  losses: number
  draws: number
  total_games: number
  best_score: number
  best_word: string
  total_points_scored: number
  rank: string
  is_blocked: boolean
  is_online: boolean
  last_seen: string
  created_at: string
  updated_at: string
}

export interface Notification {
  id: string
  user_id: string
  title: string
  message: string
  type: 'info' | 'challenge' | 'match' | 'wallet' | 'system' | 'chat'
  is_read: boolean
  related_id?: string
  related_type?: string
  action_url?: string
  sender_id?: string
  sender_username?: string
  created_at: string
}

export interface AdminSettings {
  commission_percent: number
  game_timer_minutes: number
  min_bet: number
  max_bet: number
  chat_timer_minutes: number
  admin_password: string
  admin_wallet_coins: number
  admin_wallet_usd: number
  admin_wallet_cdf: number
  total_commissions_ever: number
  ia_enabled: boolean
  ia_max_difficulty: string
  ia_response_delay_ms: number
  bonus_inscription: number
  maintenance_mode: boolean
  maintenance_message: string
}

interface AuthState {
  user: UserProfile | null
  session: any
  isAuthenticated: boolean
  loading: boolean
  transactions: Transaction[]
  notifications: Notification[]
  adminSettings: AdminSettings
  allPlayers: UserProfile[]

  // Auth
  signUp: (email: string, password: string, username: string) => Promise<{ error: string | null }>
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<{ error: string | null }>
  initSession: () => Promise<void>

  // Profile
  fetchProfile: () => Promise<void>
  updateProfile: (data: Partial<UserProfile>) => Promise<void>
  updateCoins: (amount: number) => Promise<void>

  // Wallet
  deposit: (amount: number, currency: 'USD' | 'CDF', method: string, phone: string) => Promise<boolean>
  withdraw: (amount: number, currency: 'USD' | 'CDF', method: string, phone: string) => Promise<boolean>
  fetchTransactions: () => Promise<void>

  // Notifications
  fetchNotifications: () => Promise<void>
  markNotificationRead: (id: string) => Promise<void>
  sendNotification: (userId: string, title: string, message: string, type: string) => Promise<void>

  // Admin
  fetchAdminSettings: () => Promise<void>
  updateAdminSettings: (data: Partial<AdminSettings>) => Promise<void>
  fetchAllPlayers: () => Promise<void>
  toggleBlockPlayer: (playerId: string, blocked: boolean) => Promise<void>
  addCommission: (amount: number, matchId?: string, userId?: string) => Promise<void>
  adminWithdraw: (amount: number, currency: 'USD' | 'CDF') => Promise<boolean>
}

const USD_TO_COINS = 1000
const CDF_TO_COINS = 0.5
const USD_TO_CDF = 2800

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  session: null,
  isAuthenticated: false,
  loading: true,
  transactions: [],
  notifications: [],
  allPlayers: [],
  adminSettings: {
    commission_percent: 3,
    game_timer_minutes: 20,
    min_bet: 50,
    max_bet: 10000,
    chat_timer_minutes: 20,
    admin_password: '123',
    admin_wallet_coins: 0,
    admin_wallet_usd: 0,
    admin_wallet_cdf: 0,
    total_commissions_ever: 0,
    ia_enabled: true,
    ia_max_difficulty: 'expert',
    ia_response_delay_ms: 2000,
    bonus_inscription: 1000,
    maintenance_mode: false,
    maintenance_message: '',
  },

  // ===================== AUTH =====================

  initSession: async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.user) {
        set({ session, loading: false })
        await get().fetchProfile()
        await get().fetchNotifications()
        await get().fetchAdminSettings()
      } else {
        set({ loading: false })
      }
    } catch {
      set({ loading: false })
    }
  },

  signUp: async (email, password, username) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { username } }
      })
      if (error) return { error: error.message }
      if (data.user) {
        // Wait a moment for the trigger to create the profile
        await new Promise(r => setTimeout(r, 1500))
        set({ session: data.session })
        await get().fetchProfile()
        return { error: null }
      }
      return { error: 'Inscription réussie! Vérifiez votre email pour confirmer.' }
    } catch (e: any) {
      return { error: e.message }
    }
  },

  signIn: async (email, password) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) return { error: error.message }
      set({ session: data.session })
      await get().fetchProfile()
      await get().fetchNotifications()
      // Set online
      if (data.user) {
        await supabase.from('profiles').update({ is_online: true }).eq('id', data.user.id)
      }
      return { error: null }
    } catch (e: any) {
      return { error: e.message }
    }
  },

  signOut: async () => {
    const user = get().user
    if (user) {
      await supabase.from('profiles').update({ is_online: false }).eq('id', user.id)
    }
    await supabase.auth.signOut()
    set({ user: null, session: null, isAuthenticated: false, transactions: [], notifications: [] })
  },

  resetPassword: async (email) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + '/login'
      })
      if (error) return { error: error.message }
      return { error: null }
    } catch (e: any) {
      return { error: e.message }
    }
  },

  // ===================== PROFILE =====================

  fetchProfile: async () => {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser()
      if (!authUser) return

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .single()

      if (error || !data) {
        // Profile might not exist yet, create it
        const { error: insertError } = await supabase.from('profiles').insert({
          id: authUser.id,
          username: authUser.user_metadata?.username || authUser.email?.split('@')[0] || 'Player',
          email: authUser.email,
          coins: 1000
        })
        if (!insertError) {
          const { data: newProfile } = await supabase.from('profiles').select('*').eq('id', authUser.id).single()
          if (newProfile) {
            set({ user: newProfile as UserProfile, isAuthenticated: true })
          }
        }
      } else {
        set({ user: data as UserProfile, isAuthenticated: true })
      }
    } catch (e) {
      console.error('fetchProfile error:', e)
    }
  },

  updateProfile: async (data) => {
    const user = get().user
    if (!user) return
    await supabase.from('profiles').update(data).eq('id', user.id)
    set({ user: { ...user, ...data } })
  },

  updateCoins: async (amount) => {
    const user = get().user
    if (!user) return
    const newCoins = user.coins + amount
    await supabase.from('profiles').update({ coins: newCoins }).eq('id', user.id)
    set({ user: { ...user, coins: newCoins } })
  },

  // ===================== WALLET =====================

  deposit: async (amount, currency, method, phone) => {
    const user = get().user
    if (!user) return false

    const amountCoins = currency === 'USD' ? amount * USD_TO_COINS : Math.floor(amount * CDF_TO_COINS)
    const newCoins = user.coins + amountCoins

    const depositField = currency === 'USD' ? 'total_deposit_usd' : 'total_deposit_cdf'
    const currentDeposit = currency === 'USD' ? user.total_deposit_usd : user.total_deposit_cdf

    // Update profile
    await supabase.from('profiles').update({
      coins: newCoins,
      [depositField]: currentDeposit + amount
    }).eq('id', user.id)

    // Insert transaction
    await supabase.from('transactions').insert({
      user_id: user.id,
      type: 'deposit',
      amount,
      currency,
      amount_coins: amountCoins,
      description: `Dépôt de ${amount} ${currency} via ${method}`,
      method,
      phone,
      status: 'completed'
    })

    set({
      user: {
        ...user,
        coins: newCoins,
        [depositField]: currentDeposit + amount
      }
    })

    await get().fetchTransactions()
    return true
  },

  withdraw: async (amount, currency, method, phone) => {
    const user = get().user
    if (!user) return false

    const amountCoins = currency === 'USD' ? amount * USD_TO_COINS : Math.floor(amount * CDF_TO_COINS)
    if (user.coins < amountCoins) return false

    const newCoins = user.coins - amountCoins
    const withdrawField = currency === 'USD' ? 'total_withdraw_usd' : 'total_withdraw_cdf'
    const currentWithdraw = currency === 'USD' ? user.total_withdraw_usd : user.total_withdraw_cdf

    await supabase.from('profiles').update({
      coins: newCoins,
      [withdrawField]: currentWithdraw + amount
    }).eq('id', user.id)

    await supabase.from('transactions').insert({
      user_id: user.id,
      type: 'withdraw',
      amount,
      currency,
      amount_coins: amountCoins,
      description: `Retrait de ${amount} ${currency} via ${method}`,
      method,
      phone,
      status: 'completed'
    })

    set({
      user: {
        ...user,
        coins: newCoins,
        [withdrawField]: currentWithdraw + amount
      }
    })

    await get().fetchTransactions()
    return true
  },

  fetchTransactions: async () => {
    const user = get().user
    if (!user) return
    const { data } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50)
    if (data) set({ transactions: data as Transaction[] })
  },

  // ===================== NOTIFICATIONS =====================

  fetchNotifications: async () => {
    const user = get().user
    if (!user) return
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30)
    if (data) set({ notifications: data as Notification[] })
  },

  markNotificationRead: async (id) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id)
    set({ notifications: get().notifications.map(n => n.id === id ? { ...n, is_read: true } : n) })
  },

  sendNotification: async (userId, title, message, type) => {
    await supabase.from('notifications').insert({
      user_id: userId,
      title,
      message,
      type,
      is_read: false
    })
  },

  // ===================== ADMIN =====================

  fetchAdminSettings: async () => {
    try {
      const { data } = await supabase.from('admin_settings').select('*').eq('id', 1).single()
      if (data) {
        set({ adminSettings: data as AdminSettings })
      }
    } catch {
      // Table might not exist yet, use defaults
    }
  },

  updateAdminSettings: async (newData) => {
    const current = get().adminSettings
    const updated = { ...current, ...newData, updated_at: new Date().toISOString() }
    await supabase.from('admin_settings').update(updated).eq('id', 1)
    set({ adminSettings: updated })
  },

  fetchAllPlayers: async () => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })
    if (data) set({ allPlayers: data as UserProfile[] })
  },

  toggleBlockPlayer: async (playerId, blocked) => {
    await supabase.from('profiles').update({ is_blocked: blocked }).eq('id', playerId)
    set({
      allPlayers: get().allPlayers.map(p =>
        p.id === playerId ? { ...p, is_blocked: blocked } : p
      )
    })
  },

  addCommission: async (amount, matchId, userId) => {
    const settings = get().adminSettings
    const commissionCoins = Math.floor(amount * (settings.commission_percent / 100))
    const commissionUSD = commissionCoins / USD_TO_COINS
    const commissionCDF = commissionUSD * USD_TO_CDF

    // Update admin wallet
    await supabase.from('admin_settings').update({
      admin_wallet_coins: settings.admin_wallet_coins + commissionCoins,
      admin_wallet_usd: settings.admin_wallet_usd + commissionUSD,
      admin_wallet_cdf: settings.admin_wallet_cdf + commissionCDF,
    }).eq('id', 1)

    // Record admin transaction
    await supabase.from('admin_transactions').insert({
      type: 'commission',
      amount: commissionCoins,
      currency: 'coins',
      amount_coins: commissionCoins,
      description: `Commission ${settings.commission_percent}% sur pari de ${amount} coins`,
      related_match_id: matchId || null,
      related_user_id: userId || null
    })

    set({
      adminSettings: {
        ...settings,
        admin_wallet_coins: settings.admin_wallet_coins + commissionCoins,
        admin_wallet_usd: settings.admin_wallet_usd + commissionUSD,
        admin_wallet_cdf: settings.admin_wallet_cdf + commissionCDF,
      }
    })
  },

  adminWithdraw: async (amount, currency) => {
    const settings = get().adminSettings
    const amountCoins = currency === 'USD' ? amount * USD_TO_COINS : Math.floor(amount * CDF_TO_COINS)

    if (settings.admin_wallet_coins < amountCoins) return false

    const newCoins = settings.admin_wallet_coins - amountCoins
    const newUSD = newCoins / USD_TO_COINS
    const newCDF = newUSD * USD_TO_CDF

    await supabase.from('admin_settings').update({
      admin_wallet_coins: newCoins,
      admin_wallet_usd: newUSD,
      admin_wallet_cdf: newCDF
    }).eq('id', 1)

    await supabase.from('admin_transactions').insert({
      type: 'withdraw',
      amount,
      currency,
      amount_coins: amountCoins,
      description: `Retrait admin de ${amount} ${currency}`
    })

    set({
      adminSettings: {
        ...settings,
        admin_wallet_coins: newCoins,
        admin_wallet_usd: newUSD,
        admin_wallet_cdf: newCDF,
      }
    })
    return true
  },
}))
