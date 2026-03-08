-- ================================================================
--  SCRABBLEBET PRO — SCHEMA SQL COMPLET POUR SUPABASE
-- ================================================================
--
--  INSTRUCTIONS:
--    1. Allez sur https://supabase.com/dashboard
--    2. Sélectionnez votre projet
--    3. Menu gauche → SQL Editor
--    4. Collez TOUT ce script
--    5. Cliquez "Run"
--
--  ⚠️  Ce script SUPPRIME les anciennes tables si elles existent
--       puis les recrée proprement.
--
-- ================================================================


-- ================================================================
-- 0. NETTOYAGE — Supprimer les anciens objets
-- ================================================================

-- Supprimer les triggers d'abord
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS on_match_finished ON public.matches;
DROP TRIGGER IF EXISTS on_match_commission ON public.matches;
DROP TRIGGER IF EXISTS on_match_distribute ON public.matches;
DROP TRIGGER IF EXISTS set_profiles_updated_at ON public.profiles;
DROP TRIGGER IF EXISTS set_admin_settings_updated_at ON public.admin_settings;

-- Supprimer les fonctions
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.update_player_ranking() CASCADE;
DROP FUNCTION IF EXISTS public.process_commission() CASCADE;
DROP FUNCTION IF EXISTS public.distribute_winnings() CASCADE;
DROP FUNCTION IF EXISTS public.expire_old_challenges() CASCADE;
DROP FUNCTION IF EXISTS public.calculate_rank(INTEGER) CASCADE;
DROP FUNCTION IF EXISTS public.update_updated_at() CASCADE;

-- Supprimer les vues
DROP VIEW IF EXISTS public.v_leaderboard CASCADE;
DROP VIEW IF EXISTS public.v_active_matches CASCADE;
DROP VIEW IF EXISTS public.v_admin_stats CASCADE;
DROP VIEW IF EXISTS public.v_admin_dashboard CASCADE;

-- Supprimer les tables (ordre = dépendances inversées)
DROP TABLE IF EXISTS public.game_moves CASCADE;
DROP TABLE IF EXISTS public.chat_messages CASCADE;
DROP TABLE IF EXISTS public.notifications CASCADE;
DROP TABLE IF EXISTS public.admin_transactions CASCADE;
DROP TABLE IF EXISTS public.transactions CASCADE;
DROP TABLE IF EXISTS public.challenges CASCADE;
DROP TABLE IF EXISTS public.matches CASCADE;
DROP TABLE IF EXISTS public.player_rankings CASCADE;
DROP TABLE IF EXISTS public.admin_settings CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;


-- ================================================================
-- 0.1 EXTENSIONS
-- ================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";


-- ================================================================
-- 1. TABLE: profiles (JOUEURS)
-- ================================================================
-- Stocke les informations des joueurs, leur wallet, leurs stats
-- et leur statut en ligne.
-- ================================================================
CREATE TABLE public.profiles (
  id                  UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  username            TEXT UNIQUE NOT NULL,
  email               TEXT,
  avatar_url          TEXT DEFAULT '',

  -- ══════ WALLET ══════
  coins               INTEGER DEFAULT 1000 NOT NULL,
  total_deposit_cdf   NUMERIC(15,2) DEFAULT 0,
  total_deposit_usd   NUMERIC(15,2) DEFAULT 0,
  total_withdraw_cdf  NUMERIC(15,2) DEFAULT 0,
  total_withdraw_usd  NUMERIC(15,2) DEFAULT 0,

  -- ══════ STATS ══════
  wins                INTEGER DEFAULT 0,
  losses              INTEGER DEFAULT 0,
  draws               INTEGER DEFAULT 0,
  total_games         INTEGER DEFAULT 0,
  best_score          INTEGER DEFAULT 0,
  best_word           TEXT DEFAULT '',
  total_points_scored INTEGER DEFAULT 0,

  -- ══════ RANG ══════
  -- Bronze → Argent → Or → Platine → Diamant
  rank                TEXT DEFAULT 'Bronze' CHECK (rank IN ('Bronze','Argent','Or','Platine','Diamant')),

  -- ══════ STATUT ══════
  is_blocked          BOOLEAN DEFAULT FALSE,
  is_online           BOOLEAN DEFAULT FALSE,
  last_seen           TIMESTAMPTZ DEFAULT NOW(),

  -- ══════ DATES ══════
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

-- Index pour recherches rapides
CREATE INDEX idx_profiles_username ON public.profiles(username);
CREATE INDEX idx_profiles_online ON public.profiles(is_online) WHERE is_online = TRUE;
CREATE INDEX idx_profiles_rank ON public.profiles(rank);
CREATE INDEX idx_profiles_wins ON public.profiles(wins DESC);

COMMENT ON TABLE public.profiles IS 'Table principale des joueurs ScrabbleBet';


-- ================================================================
-- 2. TABLE: transactions (WALLET JOUEURS)
-- ================================================================
-- Historique complet de toutes les opérations financières:
-- dépôts, retraits, paris, gains, commissions, remboursements
-- ================================================================
CREATE TABLE public.transactions (
  id              UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id         UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,

  type            TEXT NOT NULL CHECK (type IN (
                    'deposit',      -- Dépôt d'argent
                    'withdraw',     -- Retrait d'argent
                    'bet',          -- Mise sur un défi
                    'win',          -- Gain d'une partie
                    'commission',   -- Commission prélevée
                    'refund',       -- Remboursement (défi expiré/annulé)
                    'bonus'         -- Bonus (inscription, promo)
                  )),

  amount          NUMERIC(15,2) NOT NULL,
  currency        TEXT NOT NULL CHECK (currency IN ('USD', 'CDF', 'coins')),
  amount_coins    INTEGER NOT NULL,

  description     TEXT DEFAULT '',
  method          TEXT DEFAULT '',       -- M-Pesa, Airtel Money, Orange Money, Carte, Virement
  phone           TEXT DEFAULT '',       -- Numéro +243...

  status          TEXT DEFAULT 'completed' CHECK (status IN (
                    'completed',    -- Terminé
                    'pending',      -- En attente
                    'failed',       -- Échoué
                    'cancelled'     -- Annulé
                  )),

  -- Référence optionnelle au match/défi
  related_match_id    UUID,
  related_challenge_id UUID,

  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_tx_user ON public.transactions(user_id);
CREATE INDEX idx_tx_type ON public.transactions(type);
CREATE INDEX idx_tx_date ON public.transactions(created_at DESC);
CREATE INDEX idx_tx_status ON public.transactions(status);

COMMENT ON TABLE public.transactions IS 'Historique des transactions wallet des joueurs';


-- ================================================================
-- 3. TABLE: matches (PARTIES DE JEU)
-- ================================================================
-- Enregistre chaque partie jouée (en ligne ou contre IA)
-- avec les scores, mises, état du plateau, etc.
-- ================================================================
CREATE TABLE public.matches (
  id                UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

  -- ══════ JOUEURS ══════
  player1_id        UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  player2_id        UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  player1_username  TEXT DEFAULT '',
  player2_username  TEXT DEFAULT '',

  -- ══════ SCORES ══════
  player1_score     INTEGER DEFAULT 0,
  player2_score     INTEGER DEFAULT 0,

  -- ══════ PARIS ══════
  bet_amount        INTEGER DEFAULT 0,          -- Mise de chaque joueur
  total_pot         INTEGER DEFAULT 0,          -- Pot total (bet × 2)
  commission_amount INTEGER DEFAULT 0,          -- Commission admin prélevée
  winner_prize      INTEGER DEFAULT 0,          -- Gain net du gagnant

  -- ══════ STATUT ══════
  status            TEXT DEFAULT 'waiting' CHECK (status IN (
                      'waiting',      -- En attente d'un adversaire
                      'chatting',     -- Phase conversation (20 min)
                      'playing',      -- Partie en cours
                      'finished',     -- Partie terminée
                      'cancelled',    -- Annulée avant le début
                      'abandoned'     -- Abandonnée en cours
                    )),

  winner_id         UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  abandon_by        UUID REFERENCES public.profiles(id) ON DELETE SET NULL,

  -- ══════ MODE DE JEU ══════
  game_mode         TEXT DEFAULT 'online' CHECK (game_mode IN ('online', 'ai')),
  ai_difficulty     TEXT CHECK (ai_difficulty IN ('simple', 'normal', 'difficile', 'dur', 'expert')),

  -- ══════ TIMER ══════
  timer_minutes     INTEGER DEFAULT 20,
  chat_minutes      INTEGER DEFAULT 20,

  -- ══════ DONNÉES JEU ══════
  board_state       JSONB DEFAULT '[]'::JSONB,      -- État du plateau 15×15
  tile_bag          JSONB DEFAULT '[]'::JSONB,       -- Lettres restantes dans le sac
  player1_rack      JSONB DEFAULT '[]'::JSONB,       -- Chevalet joueur 1
  player2_rack      JSONB DEFAULT '[]'::JSONB,       -- Chevalet joueur 2
  move_history      JSONB DEFAULT '[]'::JSONB,       -- Historique des coups
  current_turn      TEXT DEFAULT 'player1' CHECK (current_turn IN ('player1', 'player2')),
  consecutive_passes INTEGER DEFAULT 0,

  -- ══════ DATES ══════
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  chat_started_at   TIMESTAMPTZ,
  started_at        TIMESTAMPTZ,
  finished_at       TIMESTAMPTZ
);

CREATE INDEX idx_match_p1 ON public.matches(player1_id);
CREATE INDEX idx_match_p2 ON public.matches(player2_id);
CREATE INDEX idx_match_status ON public.matches(status);
CREATE INDEX idx_match_mode ON public.matches(game_mode);
CREATE INDEX idx_match_date ON public.matches(created_at DESC);
CREATE INDEX idx_match_winner ON public.matches(winner_id);

COMMENT ON TABLE public.matches IS 'Sessions de jeu Scrabble (en ligne et IA)';


-- ================================================================
-- 4. TABLE: challenges (DÉFIS ENTRE JOUEURS)
-- ================================================================
-- Gère l'envoi, l'acceptation, le refus et l'expiration des défis.
-- Inclut le système de conversation pré-match de 20 minutes.
-- ================================================================
CREATE TABLE public.challenges (
  id              UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

  -- ══════ JOUEURS ══════
  from_user_id    UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  to_user_id      UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  from_username   TEXT DEFAULT '',
  to_username     TEXT DEFAULT '',

  -- ══════ PARI ══════
  bet_amount      INTEGER DEFAULT 0,

  -- ══════ STATUT ══════
  status          TEXT DEFAULT 'pending' CHECK (status IN (
                    'pending',      -- En attente de réponse
                    'accepted',     -- Accepté → conversation puis match
                    'declined',     -- Refusé
                    'expired',      -- Expiré (pas de réponse)
                    'cancelled',    -- Annulé par l'envoyeur
                    'playing'       -- En cours de jeu (après conversation)
                  )),

  -- ══════ LIENS ══════
  match_id        UUID REFERENCES public.matches(id) ON DELETE SET NULL,
  message         TEXT DEFAULT '',      -- Message du challengeur

  -- ══════ CONVERSATION ══════
  chat_started    BOOLEAN DEFAULT FALSE,
  chat_accepted   BOOLEAN DEFAULT FALSE,   -- Les deux joueurs acceptent de jouer
  player1_ready   BOOLEAN DEFAULT FALSE,
  player2_ready   BOOLEAN DEFAULT FALSE,

  -- ══════ DATES ══════
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  expires_at      TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '30 minutes'),
  responded_at    TIMESTAMPTZ,
  chat_started_at TIMESTAMPTZ
);

CREATE INDEX idx_challenge_from ON public.challenges(from_user_id);
CREATE INDEX idx_challenge_to ON public.challenges(to_user_id);
CREATE INDEX idx_challenge_status ON public.challenges(status);
CREATE INDEX idx_challenge_pending ON public.challenges(status, expires_at) WHERE status = 'pending';
CREATE INDEX idx_challenge_date ON public.challenges(created_at DESC);

COMMENT ON TABLE public.challenges IS 'Défis entre joueurs avec système de pari';


-- ================================================================
-- 5. TABLE: notifications
-- ================================================================
-- Notifications temps réel pour défis, matchs, wallet, système.
-- ================================================================
CREATE TABLE public.notifications (
  id              UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

  user_id         UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,

  title           TEXT NOT NULL,
  message         TEXT NOT NULL,

  type            TEXT DEFAULT 'info' CHECK (type IN (
                    'info',         -- Information générale
                    'challenge',    -- Défi reçu / accepté / refusé
                    'match',        -- Match commencé / terminé
                    'wallet',       -- Transaction wallet
                    'system',       -- Message système / admin
                    'chat'          -- Message de chat
                  )),

  is_read         BOOLEAN DEFAULT FALSE,

  -- Lien vers un objet (défi, match, etc.)
  related_id      UUID,
  related_type    TEXT DEFAULT '' CHECK (related_type IN ('', 'challenge', 'match', 'transaction')),

  -- Métadonnées
  action_url      TEXT DEFAULT '',       -- URL d'action (ex: /game/xxx)
  sender_id       UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  sender_username TEXT DEFAULT '',

  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notif_user ON public.notifications(user_id);
CREATE INDEX idx_notif_unread ON public.notifications(user_id, is_read) WHERE is_read = FALSE;
CREATE INDEX idx_notif_type ON public.notifications(type);
CREATE INDEX idx_notif_date ON public.notifications(created_at DESC);

COMMENT ON TABLE public.notifications IS 'Notifications temps réel pour les joueurs';


-- ================================================================
-- 6. TABLE: chat_messages
-- ================================================================
-- Messages entre joueurs pendant la phase pré-match (20 min)
-- et pendant la partie.
-- ================================================================
CREATE TABLE public.chat_messages (
  id              UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

  -- ══════ CONTEXTE ══════
  match_id        UUID REFERENCES public.matches(id) ON DELETE CASCADE,
  challenge_id    UUID REFERENCES public.challenges(id) ON DELETE CASCADE,

  -- ══════ AUTEUR ══════
  user_id         UUID REFERENCES public.profiles(id) ON DELETE SET NULL NOT NULL,
  username        TEXT DEFAULT '',

  -- ══════ MESSAGE ══════
  message         TEXT NOT NULL,
  message_type    TEXT DEFAULT 'text' CHECK (message_type IN (
                    'text',         -- Message texte
                    'system',       -- Message système (ex: "Joueur a rejoint")
                    'emoji',        -- Emoji / réaction
                    'ready',        -- Joueur prêt à commencer
                    'cancel'        -- Joueur annule
                  )),

  -- ══════ DATES ══════
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_chat_match ON public.chat_messages(match_id);
CREATE INDEX idx_chat_challenge ON public.chat_messages(challenge_id);
CREATE INDEX idx_chat_user ON public.chat_messages(user_id);
CREATE INDEX idx_chat_date ON public.chat_messages(created_at ASC);

COMMENT ON TABLE public.chat_messages IS 'Chat entre joueurs (pré-match et in-game)';


-- ================================================================
-- 7. TABLE: game_moves (COUPS JOUÉS)
-- ================================================================
-- Historique détaillé de chaque coup joué dans une partie.
-- ================================================================
CREATE TABLE public.game_moves (
  id              UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

  match_id        UUID REFERENCES public.matches(id) ON DELETE CASCADE NOT NULL,
  player_id       UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  player_username TEXT DEFAULT '',

  -- ══════ COUP ══════
  move_number     INTEGER NOT NULL,
  word            TEXT DEFAULT '',
  score           INTEGER DEFAULT 0,
  position_row    INTEGER,
  position_col    INTEGER,
  direction       TEXT CHECK (direction IN ('horizontal', 'vertical')),
  tiles_placed    JSONB DEFAULT '[]'::JSONB,     -- [{letter, row, col, points, isBlank}]

  move_type       TEXT DEFAULT 'word' CHECK (move_type IN (
                    'word',         -- Mot posé
                    'pass',         -- Tour passé
                    'exchange',     -- Échange de lettres (-1 point)
                    'abandon'       -- Abandon de la partie
                  )),

  -- ══════ BONUS ══════
  bonus_details   JSONB DEFAULT '[]'::JSONB,     -- [{type: "MOT×2", multiplier: 2}]
  is_bingo        BOOLEAN DEFAULT FALSE,         -- 7 lettres posées = +50 points

  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_moves_match ON public.game_moves(match_id);
CREATE INDEX idx_moves_player ON public.game_moves(player_id);
CREATE INDEX idx_moves_number ON public.game_moves(match_id, move_number);

COMMENT ON TABLE public.game_moves IS 'Historique détaillé des coups joués';


-- ================================================================
-- 8. TABLE: player_rankings (CLASSEMENT)
-- ================================================================
-- Classement des joueurs calculé automatiquement.
-- ================================================================
CREATE TABLE public.player_rankings (
  player_id       UUID REFERENCES public.profiles(id) ON DELETE CASCADE PRIMARY KEY,
  username        TEXT DEFAULT '',

  total_points    INTEGER DEFAULT 0,
  total_wins      INTEGER DEFAULT 0,
  total_losses    INTEGER DEFAULT 0,
  total_games     INTEGER DEFAULT 0,
  win_ratio       NUMERIC(5,2) DEFAULT 0,

  best_score      INTEGER DEFAULT 0,
  best_word       TEXT DEFAULT '',
  longest_streak  INTEGER DEFAULT 0,      -- Plus longue série de victoires
  current_streak  INTEGER DEFAULT 0,      -- Série actuelle

  rank_position   INTEGER DEFAULT 0,
  rank_tier       TEXT DEFAULT 'Bronze',

  coins_won       INTEGER DEFAULT 0,      -- Total coins gagnés
  coins_lost      INTEGER DEFAULT 0,      -- Total coins perdus

  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_rank_position ON public.player_rankings(rank_position ASC);
CREATE INDEX idx_rank_points ON public.player_rankings(total_points DESC);
CREATE INDEX idx_rank_wins ON public.player_rankings(total_wins DESC);

COMMENT ON TABLE public.player_rankings IS 'Classement global des joueurs';


-- ================================================================
-- 9. TABLE: admin_settings (CONFIGURATION ADMIN)
-- ================================================================
-- Une seule ligne (id=1) contenant tous les paramètres du jeu,
-- le wallet admin et la configuration IA.
-- ================================================================
CREATE TABLE public.admin_settings (
  id                      INTEGER PRIMARY KEY DEFAULT 1,

  -- ══════ COMMISSION ══════
  commission_percent      NUMERIC(5,2) DEFAULT 3.00,

  -- ══════ TIMER ══════
  game_timer_minutes      INTEGER DEFAULT 20,
  chat_timer_minutes      INTEGER DEFAULT 20,

  -- ══════ MISES ══════
  min_bet                 INTEGER DEFAULT 50,
  max_bet                 INTEGER DEFAULT 10000,

  -- ══════ SÉCURITÉ ══════
  admin_password          TEXT DEFAULT '123',

  -- ══════ WALLET ADMIN ══════
  admin_wallet_coins      INTEGER DEFAULT 0,
  admin_wallet_usd        NUMERIC(15,2) DEFAULT 0,
  admin_wallet_cdf        NUMERIC(15,2) DEFAULT 0,
  total_commissions_ever  INTEGER DEFAULT 0,        -- Total commissions depuis le début

  -- ══════ IA ══════
  ia_enabled              BOOLEAN DEFAULT TRUE,
  ia_max_difficulty       TEXT DEFAULT 'expert',
  ia_response_delay_ms    INTEGER DEFAULT 2000,

  -- Paramètres IA par niveau
  ia_simple_vocab_size    INTEGER DEFAULT 50,
  ia_simple_max_word      INTEGER DEFAULT 3,
  ia_normal_vocab_size    INTEGER DEFAULT 100,
  ia_normal_max_word      INTEGER DEFAULT 4,
  ia_difficile_vocab_size INTEGER DEFAULT 200,
  ia_difficile_max_word   INTEGER DEFAULT 5,
  ia_dur_vocab_size       INTEGER DEFAULT 500,
  ia_dur_max_word         INTEGER DEFAULT 6,
  ia_expert_vocab_size    INTEGER DEFAULT 1000,
  ia_expert_max_word      INTEGER DEFAULT 7,

  -- ══════ JEU ══════
  bonus_inscription       INTEGER DEFAULT 1000,     -- Coins offerts à l'inscription
  allow_spectators        BOOLEAN DEFAULT FALSE,
  maintenance_mode        BOOLEAN DEFAULT FALSE,
  maintenance_message     TEXT DEFAULT '',

  -- ══════ DATES ══════
  created_at              TIMESTAMPTZ DEFAULT NOW(),
  updated_at              TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE public.admin_settings IS 'Configuration globale du jeu et wallet admin';


-- ================================================================
-- 10. TABLE: admin_transactions (WALLET ADMIN)
-- ================================================================
-- Historique des commissions reçues et retraits admin.
-- ================================================================
CREATE TABLE public.admin_transactions (
  id                UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

  type              TEXT NOT NULL CHECK (type IN (
                      'commission',   -- Commission sur un match
                      'deposit',      -- Dépôt manuel
                      'withdraw'      -- Retrait admin
                    )),

  amount            NUMERIC(15,2) NOT NULL,
  currency          TEXT NOT NULL CHECK (currency IN ('USD', 'CDF', 'coins')),
  amount_coins      INTEGER NOT NULL,

  description       TEXT DEFAULT '',

  -- Références optionnelles
  related_match_id  UUID REFERENCES public.matches(id) ON DELETE SET NULL,
  related_user_id   UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  related_username  TEXT DEFAULT '',

  status            TEXT DEFAULT 'completed' CHECK (status IN ('completed', 'pending', 'failed')),

  created_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_admin_tx_type ON public.admin_transactions(type);
CREATE INDEX idx_admin_tx_date ON public.admin_transactions(created_at DESC);

COMMENT ON TABLE public.admin_transactions IS 'Historique du wallet admin (commissions + retraits)';


-- ================================================================
-- 11. ROW LEVEL SECURITY (RLS)
-- ================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_moves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_rankings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_transactions ENABLE ROW LEVEL SECURITY;


-- ================================================================
-- 12. POLICIES: profiles
-- ================================================================
CREATE POLICY "profiles_select"
  ON public.profiles FOR SELECT
  USING (true);

CREATE POLICY "profiles_insert"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_update"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);


-- ================================================================
-- 13. POLICIES: transactions
-- ================================================================
CREATE POLICY "tx_select_own"
  ON public.transactions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "tx_insert_own"
  ON public.transactions FOR INSERT
  WITH CHECK (auth.uid() = user_id);


-- ================================================================
-- 14. POLICIES: matches
-- ================================================================
CREATE POLICY "matches_select"
  ON public.matches FOR SELECT
  USING (true);

CREATE POLICY "matches_insert"
  ON public.matches FOR INSERT
  WITH CHECK (auth.uid() = player1_id);

CREATE POLICY "matches_update"
  ON public.matches FOR UPDATE
  USING (auth.uid() = player1_id OR auth.uid() = player2_id);


-- ================================================================
-- 15. POLICIES: challenges
-- ================================================================
CREATE POLICY "challenges_select"
  ON public.challenges FOR SELECT
  USING (auth.uid() = from_user_id OR auth.uid() = to_user_id);

CREATE POLICY "challenges_insert"
  ON public.challenges FOR INSERT
  WITH CHECK (auth.uid() = from_user_id);

CREATE POLICY "challenges_update"
  ON public.challenges FOR UPDATE
  USING (auth.uid() = from_user_id OR auth.uid() = to_user_id);

CREATE POLICY "challenges_delete"
  ON public.challenges FOR DELETE
  USING (auth.uid() = from_user_id);


-- ================================================================
-- 16. POLICIES: notifications
-- ================================================================
CREATE POLICY "notif_select_own"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "notif_insert_any"
  ON public.notifications FOR INSERT
  WITH CHECK (true);

CREATE POLICY "notif_update_own"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "notif_delete_own"
  ON public.notifications FOR DELETE
  USING (auth.uid() = user_id);


-- ================================================================
-- 17. POLICIES: chat_messages
-- ================================================================
CREATE POLICY "chat_select"
  ON public.chat_messages FOR SELECT
  USING (true);

CREATE POLICY "chat_insert"
  ON public.chat_messages FOR INSERT
  WITH CHECK (auth.uid() = user_id);


-- ================================================================
-- 18. POLICIES: game_moves
-- ================================================================
CREATE POLICY "moves_select"
  ON public.game_moves FOR SELECT
  USING (true);

CREATE POLICY "moves_insert"
  ON public.game_moves FOR INSERT
  WITH CHECK (auth.uid() = player_id);


-- ================================================================
-- 19. POLICIES: player_rankings
-- ================================================================
CREATE POLICY "rankings_select"
  ON public.player_rankings FOR SELECT
  USING (true);

CREATE POLICY "rankings_insert"
  ON public.player_rankings FOR INSERT
  WITH CHECK (true);

CREATE POLICY "rankings_update"
  ON public.player_rankings FOR UPDATE
  USING (true);


-- ================================================================
-- 20. POLICIES: admin_settings
-- ================================================================
CREATE POLICY "admin_select"
  ON public.admin_settings FOR SELECT
  USING (true);

CREATE POLICY "admin_update"
  ON public.admin_settings FOR UPDATE
  USING (true);

CREATE POLICY "admin_insert"
  ON public.admin_settings FOR INSERT
  WITH CHECK (true);


-- ================================================================
-- 21. POLICIES: admin_transactions
-- ================================================================
CREATE POLICY "admin_tx_select"
  ON public.admin_transactions FOR SELECT
  USING (true);

CREATE POLICY "admin_tx_insert"
  ON public.admin_transactions FOR INSERT
  WITH CHECK (true);


-- ================================================================
-- 22. FONCTION: handle_new_user()
-- ================================================================
-- Déclenchée automatiquement à chaque inscription.
-- Crée le profil, le wallet (1000 coins), le classement,
-- une transaction bonus et une notification de bienvenue.
-- ================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_username TEXT;
  v_bonus INTEGER;
BEGIN
  -- Déterminer le nom d'utilisateur
  v_username := COALESCE(
    NEW.raw_user_meta_data->>'username',
    SPLIT_PART(NEW.email, '@', 1)
  );

  -- Récupérer le bonus d'inscription
  SELECT COALESCE(bonus_inscription, 1000)
  INTO v_bonus
  FROM public.admin_settings
  WHERE id = 1;

  IF v_bonus IS NULL THEN
    v_bonus := 1000;
  END IF;

  -- 1. Créer le profil avec wallet
  INSERT INTO public.profiles (id, username, email, coins)
  VALUES (NEW.id, v_username, NEW.email, v_bonus);

  -- 2. Créer l'entrée classement
  INSERT INTO public.player_rankings (player_id, username)
  VALUES (NEW.id, v_username);

  -- 3. Transaction bonus inscription
  INSERT INTO public.transactions (
    user_id, type, amount, currency, amount_coins, description, status
  ) VALUES (
    NEW.id, 'bonus', v_bonus, 'coins', v_bonus,
    'Bonus de bienvenue — Inscription ScrabbleBet Pro',
    'completed'
  );

  -- 4. Notification de bienvenue
  INSERT INTO public.notifications (
    user_id, title, message, type
  ) VALUES (
    NEW.id,
    '🎉 Bienvenue sur ScrabbleBet Pro!',
    'Votre compte a été créé avec succès! Vous recevez ' || v_bonus || ' coins de bienvenue. Lancez votre première partie maintenant!',
    'system'
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ================================================================
-- 23. TRIGGER: auto-création profil à l'inscription
-- ================================================================
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- ================================================================
-- 24. FONCTION: process_commission()
-- ================================================================
-- Calcule et prélève automatiquement la commission admin
-- quand un match passe au statut "playing".
-- ================================================================
CREATE OR REPLACE FUNCTION public.process_commission()
RETURNS TRIGGER AS $$
DECLARE
  v_percent NUMERIC;
  v_pot INTEGER;
  v_commission INTEGER;
  v_prize INTEGER;
BEGIN
  -- Seulement quand le match passe à "playing" avec un pari
  IF NEW.status = 'playing'
    AND (OLD.status IS NULL OR OLD.status != 'playing')
    AND NEW.bet_amount > 0
  THEN
    -- Récupérer le pourcentage de commission
    SELECT COALESCE(commission_percent, 3.0)
    INTO v_percent
    FROM public.admin_settings
    WHERE id = 1;

    -- Calculer
    v_pot := NEW.bet_amount * 2;
    v_commission := FLOOR(v_pot * (v_percent / 100.0));
    v_prize := v_pot - v_commission;

    -- Enregistrer dans le match
    NEW.total_pot := v_pot;
    NEW.commission_amount := v_commission;
    NEW.winner_prize := v_prize;
    NEW.started_at := NOW();

    -- Créditer le wallet admin
    UPDATE public.admin_settings SET
      admin_wallet_coins = admin_wallet_coins + v_commission,
      admin_wallet_usd = admin_wallet_usd + (v_commission::NUMERIC / 1000.0),
      admin_wallet_cdf = admin_wallet_cdf + (v_commission::NUMERIC / 1000.0 * 2800),
      total_commissions_ever = total_commissions_ever + v_commission,
      updated_at = NOW()
    WHERE id = 1;

    -- Transaction admin
    INSERT INTO public.admin_transactions (
      type, amount, currency, amount_coins, description,
      related_match_id, related_username
    ) VALUES (
      'commission',
      v_commission,
      'coins',
      v_commission,
      FORMAT('Commission %s%% — Pot: %s coins (Match #%s)',
             v_percent, v_pot, LEFT(NEW.id::TEXT, 8)),
      NEW.id,
      COALESCE(NEW.player1_username, '') || ' vs ' || COALESCE(NEW.player2_username, '')
    );

    -- Débiter les deux joueurs
    UPDATE public.profiles
    SET coins = coins - NEW.bet_amount
    WHERE id = NEW.player1_id;

    UPDATE public.profiles
    SET coins = coins - NEW.bet_amount
    WHERE id = NEW.player2_id AND NEW.game_mode = 'online';

    -- Transaction de mise pour joueur 1
    INSERT INTO public.transactions (
      user_id, type, amount, currency, amount_coins,
      description, related_match_id, status
    ) VALUES (
      NEW.player1_id, 'bet', NEW.bet_amount, 'coins', NEW.bet_amount,
      FORMAT('Mise sur match #%s', LEFT(NEW.id::TEXT, 8)),
      NEW.id, 'completed'
    );

    -- Transaction de mise pour joueur 2 (si en ligne)
    IF NEW.player2_id IS NOT NULL AND NEW.game_mode = 'online' THEN
      INSERT INTO public.transactions (
        user_id, type, amount, currency, amount_coins,
        description, related_match_id, status
      ) VALUES (
        NEW.player2_id, 'bet', NEW.bet_amount, 'coins', NEW.bet_amount,
        FORMAT('Mise sur match #%s', LEFT(NEW.id::TEXT, 8)),
        NEW.id, 'completed'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ================================================================
-- 25. TRIGGER: commission auto au démarrage du match
-- ================================================================
CREATE TRIGGER on_match_commission
  BEFORE UPDATE ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.process_commission();


-- ================================================================
-- 26. FONCTION: distribute_winnings()
-- ================================================================
-- Distribue les gains au gagnant et envoie des notifications
-- quand un match passe au statut "finished".
-- ================================================================
CREATE OR REPLACE FUNCTION public.distribute_winnings()
RETURNS TRIGGER AS $$
DECLARE
  v_winnings INTEGER;
  v_loser_id UUID;
  v_winner_name TEXT;
  v_loser_name TEXT;
BEGIN
  IF NEW.status = 'finished'
    AND OLD.status = 'playing'
    AND NEW.winner_id IS NOT NULL
  THEN
    v_winnings := COALESCE(NEW.winner_prize, (NEW.bet_amount * 2) - COALESCE(NEW.commission_amount, 0));

    -- Créditer le gagnant
    IF v_winnings > 0 THEN
      UPDATE public.profiles
      SET coins = coins + v_winnings
      WHERE id = NEW.winner_id;

      -- Transaction de gain
      INSERT INTO public.transactions (
        user_id, type, amount, currency, amount_coins,
        description, related_match_id, status
      ) VALUES (
        NEW.winner_id, 'win', v_winnings, 'coins', v_winnings,
        FORMAT('Victoire match #%s — Score: %s-%s',
               LEFT(NEW.id::TEXT, 8), NEW.player1_score, NEW.player2_score),
        NEW.id, 'completed'
      );
    END IF;

    -- Identifier le perdant
    v_loser_id := CASE
      WHEN NEW.winner_id = NEW.player1_id THEN NEW.player2_id
      ELSE NEW.player1_id
    END;

    -- Noms pour les notifications
    v_winner_name := CASE
      WHEN NEW.winner_id = NEW.player1_id THEN COALESCE(NEW.player1_username, 'Joueur 1')
      ELSE COALESCE(NEW.player2_username, 'Joueur 2')
    END;

    v_loser_name := CASE
      WHEN v_loser_id = NEW.player1_id THEN COALESCE(NEW.player1_username, 'Joueur 1')
      ELSE COALESCE(NEW.player2_username, 'Joueur 2')
    END;

    -- Notification au gagnant
    INSERT INTO public.notifications (
      user_id, title, message, type, related_id, related_type
    ) VALUES (
      NEW.winner_id,
      '🏆 Victoire!',
      FORMAT('Bravo! Vous avez battu %s (%s-%s). Gain: %s coins!',
             v_loser_name, NEW.player1_score, NEW.player2_score, v_winnings),
      'match', NEW.id, 'match'
    );

    -- Notification au perdant
    IF v_loser_id IS NOT NULL THEN
      INSERT INTO public.notifications (
        user_id, title, message, type, related_id, related_type
      ) VALUES (
        v_loser_id,
        '😔 Défaite',
        FORMAT('Vous avez perdu contre %s (%s-%s). Mise perdue: %s coins.',
               v_winner_name, NEW.player1_score, NEW.player2_score, NEW.bet_amount),
        'match', NEW.id, 'match'
      );
    END IF;

    -- Mettre à jour les stats du joueur 1
    UPDATE public.profiles SET
      total_games = total_games + 1,
      wins = CASE WHEN NEW.winner_id = NEW.player1_id THEN wins + 1 ELSE wins END,
      losses = CASE WHEN NEW.winner_id != NEW.player1_id THEN losses + 1 ELSE losses END,
      best_score = GREATEST(best_score, NEW.player1_score),
      total_points_scored = total_points_scored + NEW.player1_score,
      rank = CASE
        WHEN wins + (CASE WHEN NEW.winner_id = NEW.player1_id THEN 1 ELSE 0 END) >= 100 THEN 'Diamant'
        WHEN wins + (CASE WHEN NEW.winner_id = NEW.player1_id THEN 1 ELSE 0 END) >= 50  THEN 'Platine'
        WHEN wins + (CASE WHEN NEW.winner_id = NEW.player1_id THEN 1 ELSE 0 END) >= 25  THEN 'Or'
        WHEN wins + (CASE WHEN NEW.winner_id = NEW.player1_id THEN 1 ELSE 0 END) >= 10  THEN 'Argent'
        ELSE 'Bronze'
      END
    WHERE id = NEW.player1_id;

    -- Mettre à jour les stats du joueur 2 (si humain)
    IF NEW.player2_id IS NOT NULL AND NEW.game_mode = 'online' THEN
      UPDATE public.profiles SET
        total_games = total_games + 1,
        wins = CASE WHEN NEW.winner_id = NEW.player2_id THEN wins + 1 ELSE wins END,
        losses = CASE WHEN NEW.winner_id != NEW.player2_id THEN losses + 1 ELSE losses END,
        best_score = GREATEST(best_score, NEW.player2_score),
        total_points_scored = total_points_scored + NEW.player2_score,
        rank = CASE
          WHEN wins + (CASE WHEN NEW.winner_id = NEW.player2_id THEN 1 ELSE 0 END) >= 100 THEN 'Diamant'
          WHEN wins + (CASE WHEN NEW.winner_id = NEW.player2_id THEN 1 ELSE 0 END) >= 50  THEN 'Platine'
          WHEN wins + (CASE WHEN NEW.winner_id = NEW.player2_id THEN 1 ELSE 0 END) >= 25  THEN 'Or'
          WHEN wins + (CASE WHEN NEW.winner_id = NEW.player2_id THEN 1 ELSE 0 END) >= 10  THEN 'Argent'
          ELSE 'Bronze'
        END
      WHERE id = NEW.player2_id;
    END IF;

    -- Mettre à jour le classement
    UPDATE public.player_rankings SET
      total_wins = (SELECT wins FROM public.profiles WHERE id = NEW.player1_id),
      total_losses = (SELECT losses FROM public.profiles WHERE id = NEW.player1_id),
      total_games = (SELECT total_games FROM public.profiles WHERE id = NEW.player1_id),
      win_ratio = CASE
        WHEN (SELECT total_games FROM public.profiles WHERE id = NEW.player1_id) > 0
        THEN ROUND((SELECT wins::NUMERIC / total_games FROM public.profiles WHERE id = NEW.player1_id) * 100, 2)
        ELSE 0
      END,
      best_score = GREATEST(
        COALESCE(best_score, 0),
        NEW.player1_score
      ),
      coins_won = CASE
        WHEN NEW.winner_id = NEW.player1_id THEN coins_won + v_winnings
        ELSE coins_won
      END,
      coins_lost = CASE
        WHEN NEW.winner_id != NEW.player1_id THEN coins_lost + NEW.bet_amount
        ELSE coins_lost
      END,
      updated_at = NOW()
    WHERE player_id = NEW.player1_id;

    IF NEW.player2_id IS NOT NULL THEN
      UPDATE public.player_rankings SET
        total_wins = (SELECT wins FROM public.profiles WHERE id = NEW.player2_id),
        total_losses = (SELECT losses FROM public.profiles WHERE id = NEW.player2_id),
        total_games = (SELECT total_games FROM public.profiles WHERE id = NEW.player2_id),
        win_ratio = CASE
          WHEN (SELECT total_games FROM public.profiles WHERE id = NEW.player2_id) > 0
          THEN ROUND((SELECT wins::NUMERIC / total_games FROM public.profiles WHERE id = NEW.player2_id) * 100, 2)
          ELSE 0
        END,
        best_score = GREATEST(
          COALESCE(best_score, 0),
          NEW.player2_score
        ),
        coins_won = CASE
          WHEN NEW.winner_id = NEW.player2_id THEN coins_won + v_winnings
          ELSE coins_won
        END,
        coins_lost = CASE
          WHEN NEW.winner_id != NEW.player2_id THEN coins_lost + NEW.bet_amount
          ELSE coins_lost
        END,
        updated_at = NOW()
      WHERE player_id = NEW.player2_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ================================================================
-- 27. TRIGGER: distribution des gains à la fin du match
-- ================================================================
CREATE TRIGGER on_match_finished
  AFTER UPDATE ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.distribute_winnings();


-- ================================================================
-- 28. FONCTION: expire_old_challenges()
-- ================================================================
-- À appeler périodiquement (cron ou manuellement) pour expirer
-- les défis non répondus et rembourser les mises.
-- ================================================================
CREATE OR REPLACE FUNCTION public.expire_old_challenges()
RETURNS INTEGER AS $$
DECLARE
  v_expired INTEGER := 0;
  v_challenge RECORD;
BEGIN
  FOR v_challenge IN
    SELECT id, from_user_id, bet_amount, from_username
    FROM public.challenges
    WHERE status = 'pending'
      AND expires_at < NOW()
  LOOP
    -- Marquer comme expiré
    UPDATE public.challenges
    SET status = 'expired', responded_at = NOW()
    WHERE id = v_challenge.id;

    -- Rembourser la mise au challengeur
    IF v_challenge.bet_amount > 0 THEN
      UPDATE public.profiles
      SET coins = coins + v_challenge.bet_amount
      WHERE id = v_challenge.from_user_id;

      INSERT INTO public.transactions (
        user_id, type, amount, currency, amount_coins,
        description, related_challenge_id, status
      ) VALUES (
        v_challenge.from_user_id, 'refund',
        v_challenge.bet_amount, 'coins', v_challenge.bet_amount,
        FORMAT('Remboursement — Défi expiré #%s', LEFT(v_challenge.id::TEXT, 8)),
        v_challenge.id, 'completed'
      );

      INSERT INTO public.notifications (
        user_id, title, message, type, related_id, related_type
      ) VALUES (
        v_challenge.from_user_id,
        '⏰ Défi expiré',
        FORMAT('Votre défi n''a pas reçu de réponse. Mise remboursée: %s coins.', v_challenge.bet_amount),
        'challenge', v_challenge.id, 'challenge'
      );
    END IF;

    v_expired := v_expired + 1;
  END LOOP;

  RETURN v_expired;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ================================================================
-- 29. FONCTION: calculate_rank()
-- ================================================================
CREATE OR REPLACE FUNCTION public.calculate_rank(p_wins INTEGER)
RETURNS TEXT AS $$
BEGIN
  RETURN CASE
    WHEN p_wins >= 100 THEN 'Diamant'
    WHEN p_wins >= 50  THEN 'Platine'
    WHEN p_wins >= 25  THEN 'Or'
    WHEN p_wins >= 10  THEN 'Argent'
    ELSE 'Bronze'
  END;
END;
$$ LANGUAGE plpgsql IMMUTABLE;


-- ================================================================
-- 30. FONCTION: update_updated_at()
-- ================================================================
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger profiles
CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Trigger admin_settings
CREATE TRIGGER set_admin_settings_updated_at
  BEFORE UPDATE ON public.admin_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


-- ================================================================
-- 31. VUES SQL
-- ================================================================

-- VUE: Classement global
CREATE OR REPLACE VIEW public.v_leaderboard AS
SELECT
  p.id,
  p.username,
  p.avatar_url,
  p.coins,
  p.wins,
  p.losses,
  p.draws,
  p.total_games,
  p.rank,
  p.best_score,
  p.total_points_scored,
  p.is_online,
  CASE WHEN p.total_games > 0
    THEN ROUND((p.wins::NUMERIC / p.total_games) * 100, 1)
    ELSE 0
  END AS win_ratio,
  ROW_NUMBER() OVER (ORDER BY p.wins DESC, p.total_points_scored DESC) AS position
FROM public.profiles p
WHERE p.is_blocked = FALSE
ORDER BY p.wins DESC, p.total_points_scored DESC;


-- VUE: Matchs actifs avec noms des joueurs
CREATE OR REPLACE VIEW public.v_active_matches AS
SELECT
  m.*,
  p1.username AS p1_name,
  p1.rank AS p1_rank,
  p2.username AS p2_name,
  p2.rank AS p2_rank,
  w.username AS winner_name
FROM public.matches m
LEFT JOIN public.profiles p1 ON m.player1_id = p1.id
LEFT JOIN public.profiles p2 ON m.player2_id = p2.id
LEFT JOIN public.profiles w ON m.winner_id = w.id
WHERE m.status IN ('waiting', 'chatting', 'playing')
ORDER BY m.created_at DESC;


-- VUE: Statistiques admin complètes
CREATE OR REPLACE VIEW public.v_admin_dashboard AS
SELECT
  (SELECT COUNT(*) FROM public.profiles) AS total_players,
  (SELECT COUNT(*) FROM public.profiles WHERE is_online = TRUE) AS online_players,
  (SELECT COUNT(*) FROM public.profiles WHERE is_blocked = TRUE) AS blocked_players,
  (SELECT COUNT(*) FROM public.profiles WHERE created_at >= NOW() - INTERVAL '24 hours') AS new_players_24h,
  (SELECT COUNT(*) FROM public.matches) AS total_matches,
  (SELECT COUNT(*) FROM public.matches WHERE status = 'playing') AS active_matches,
  (SELECT COUNT(*) FROM public.matches WHERE status = 'finished') AS finished_matches,
  (SELECT COUNT(*) FROM public.matches WHERE created_at >= NOW() - INTERVAL '24 hours') AS matches_24h,
  (SELECT COUNT(*) FROM public.challenges WHERE status = 'pending') AS pending_challenges,
  (SELECT COALESCE(SUM(commission_amount), 0) FROM public.matches WHERE status = 'finished') AS total_commissions,
  (SELECT COALESCE(SUM(bet_amount), 0) FROM public.matches WHERE status = 'finished') AS total_bets,
  (SELECT admin_wallet_coins FROM public.admin_settings WHERE id = 1) AS admin_wallet_coins,
  (SELECT admin_wallet_usd FROM public.admin_settings WHERE id = 1) AS admin_wallet_usd,
  (SELECT admin_wallet_cdf FROM public.admin_settings WHERE id = 1) AS admin_wallet_cdf,
  (SELECT commission_percent FROM public.admin_settings WHERE id = 1) AS commission_rate;


-- ================================================================
-- 32. DONNÉES INITIALES
-- ================================================================

-- Insérer la configuration admin par défaut
INSERT INTO public.admin_settings (
  id,
  commission_percent,
  game_timer_minutes,
  chat_timer_minutes,
  min_bet, max_bet,
  admin_password,
  bonus_inscription
)
VALUES (
  1,
  3.00,
  20,
  20,
  50, 10000,
  '123',
  1000
)
ON CONFLICT (id) DO NOTHING;


-- ================================================================
-- 33. REALTIME — Activer les souscriptions temps réel
-- ================================================================
-- Ces tables seront mises à jour en temps réel dans l'app

DO $$
BEGIN
  -- Tenter d'ajouter les tables au realtime
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.challenges;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.matches;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
END;
$$;


-- ================================================================
-- FIN DU SCRIPT
-- ================================================================
--
-- ╔══════════════════════════════════════════════════════════════╗
-- ║              SCRABBLEBET PRO — RÉSUMÉ                       ║
-- ╠══════════════════════════════════════════════════════════════╣
-- ║                                                              ║
-- ║  10 TABLES:                                                  ║
-- ║    1.  profiles            — Joueurs + Wallet + Stats         ║
-- ║    2.  transactions        — Historique wallet joueurs        ║
-- ║    3.  matches             — Sessions de jeu                  ║
-- ║    4.  challenges          — Défis entre joueurs              ║
-- ║    5.  notifications       — Notifications temps réel         ║
-- ║    6.  chat_messages       — Chat pré-match et in-game        ║
-- ║    7.  game_moves          — Historique des coups             ║
-- ║    8.  player_rankings     — Classement global                ║
-- ║    9.  admin_settings      — Configuration + Wallet admin     ║
-- ║    10. admin_transactions  — Historique wallet admin           ║
-- ║                                                              ║
-- ║  4 TRIGGERS:                                                 ║
-- ║    • on_auth_user_created  → Profil auto à l'inscription      ║
-- ║    • on_match_commission   → Commission auto au démarrage     ║
-- ║    • on_match_finished     → Gains + Stats auto à la fin      ║
-- ║    • set_*_updated_at      → Timestamp auto sur update        ║
-- ║                                                              ║
-- ║  6 FONCTIONS:                                                ║
-- ║    • handle_new_user()      → Création profil + bonus         ║
-- ║    • process_commission()   → Calcul commission               ║
-- ║    • distribute_winnings()  → Distribution gains              ║
-- ║    • expire_old_challenges()→ Expiration + remboursement      ║
-- ║    • calculate_rank()       → Calcul du rang                  ║
-- ║    • update_updated_at()    → Auto-timestamp                  ║
-- ║                                                              ║
-- ║  3 VUES:                                                     ║
-- ║    • v_leaderboard          → Classement joueurs              ║
-- ║    • v_active_matches       → Matchs en cours                 ║
-- ║    • v_admin_dashboard      → Stats admin complètes           ║
-- ║                                                              ║
-- ║  REALTIME activé sur:                                        ║
-- ║    profiles, notifications, chat_messages,                    ║
-- ║    challenges, matches                                       ║
-- ║                                                              ║
-- ╚══════════════════════════════════════════════════════════════╝
