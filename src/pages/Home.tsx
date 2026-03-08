import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../store/authStore';
import ScrabbleLogo from '../components/ScrabbleLogo';

const TILES = ['S','C','R','A','B','B','L','E','B','E','T'];
const TILE_VALUES: Record<string, number> = { S:1, C:3, R:1, A:1, B:3, L:1, E:1, T:1 };

const FLOATING_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function ScrabbleTile({ letter, index, large }: { letter: string; index: number; large?: boolean }) {
  return (
    <motion.div
      initial={{ y: -120, rotate: Math.random() * 40 - 20, opacity: 0 }}
      animate={{ y: 0, rotate: 0, opacity: 1 }}
      transition={{ delay: index * 0.08, type: 'spring', stiffness: 200, damping: 15 }}
      whileHover={{ scale: 1.15, rotate: [-2, 2, 0], transition: { duration: 0.2 } }}
      className={`scrabble-tile relative select-none ${large ? 'w-14 h-14 text-2xl md:w-16 md:h-16 md:text-3xl' : 'w-10 h-10 text-lg md:w-12 md:h-12 md:text-xl'}`}
    >
      {letter}
      <span className="absolute bottom-0.5 right-1 text-[8px] font-bold opacity-70">
        {TILE_VALUES[letter] || 0}
      </span>
    </motion.div>
  );
}

function FloatingParticle({ delay }: { delay: number }) {
  const letter = FLOATING_LETTERS[Math.floor(Math.random() * FLOATING_LETTERS.length)];
  const left = Math.random() * 100;
  const duration = 8 + Math.random() * 12;

  return (
    <motion.div
      initial={{ y: '110vh', x: `${left}vw`, opacity: 0, rotate: 0 }}
      animate={{ y: '-10vh', opacity: [0, 0.15, 0.08, 0], rotate: 360 }}
      transition={{ delay, duration, repeat: Infinity, ease: 'linear' }}
      className="fixed text-gold/20 text-2xl font-bold pointer-events-none font-orbitron"
      style={{ left: 0 }}
    >
      {letter}
    </motion.div>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const [currentFeature, setCurrentFeature] = useState(0);
  const [particles] = useState(() => Array.from({ length: 25 }, (_, i) => i));

  const features = [
    { icon: '🎮', title: 'Matchs en Ligne', desc: 'Affrontez des joueurs du monde entier en temps réel' },
    { icon: '🤖', title: 'Jouer contre l\'IA', desc: '5 niveaux de difficulté pour perfectionner votre jeu' },
    { icon: '💰', title: 'Paris & Wallet', desc: 'Misez et gagnez des récompenses à chaque victoire' },
    { icon: '📖', title: 'Dictionnaire Pro', desc: 'Vérification automatique des mots par IA intégrée' },
    { icon: '🏆', title: 'Classements', desc: 'Grimpez dans les rangs et devenez une légende' },
    { icon: '💬', title: 'Chat & Défis', desc: 'Discutez et défiez vos adversaires avant le match' },
  ];

  const autoRotate = useCallback(() => {
    setCurrentFeature(f => (f + 1) % features.length);
  }, [features.length]);

  useEffect(() => {
    const timer = setInterval(autoRotate, 3000);
    return () => clearInterval(timer);
  }, [autoRotate]);

  const stats = [
    { value: '10K+', label: 'Joueurs Actifs' },
    { value: '50K+', label: 'Parties Jouées' },
    { value: '€100K+', label: 'Prix Distribués' },
    { value: '24/7', label: 'Disponibilité' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0a1a] via-[#0d1025] to-[#0a0a1a] relative overflow-hidden">
      {/* Floating particles */}
      {particles.map(i => <FloatingParticle key={i} delay={i * 0.8} />)}

      {/* Background orbs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-gold/5 rounded-full blur-[120px] animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-neon-blue/5 rounded-full blur-[120px] animate-pulse" style={{ animationDelay: '1s' }} />
      <div className="absolute top-1/2 left-1/2 w-64 h-64 bg-neon-purple/5 rounded-full blur-[100px] animate-pulse" style={{ animationDelay: '2s' }} />

      {/* Navigation Bar */}
      <motion.nav
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6 }}
        className="relative z-20 flex items-center justify-between px-6 md:px-12 py-5"
      >
        <ScrabbleLogo size="md" showText={true} />
        <div className="flex items-center gap-4">
          {isAuthenticated ? (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate('/dashboard')}
              className="btn-gold px-6 py-2.5 rounded-xl font-orbitron text-sm"
            >
              Dashboard
            </motion.button>
          ) : (
            <>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => navigate('/login')}
                className="btn-neon px-6 py-2.5 rounded-xl text-sm"
              >
                Connexion
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => navigate('/register')}
                className="btn-gold px-6 py-2.5 rounded-xl font-orbitron text-sm"
              >
                Inscription
              </motion.button>
            </>
          )}
        </div>
      </motion.nav>

      {/* Hero Section */}
      <section className="relative z-10 flex flex-col items-center justify-center px-4 pt-8 md:pt-16 pb-12">
        {/* Main title tiles */}
        <div className="flex flex-wrap justify-center gap-1.5 md:gap-2 mb-6">
          {TILES.map((letter, i) => (
            <ScrabbleTile key={i} letter={letter} index={i} large />
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.2, duration: 0.8 }}
          className="text-center mb-8"
        >
          <h2 className="font-orbitron text-xl md:text-2xl text-white/80 mb-3">
            Le Premier Jeu de <span className="text-gradient-gold">Paris Scrabble</span> Professionnel
          </h2>
          <p className="text-white/50 text-sm md:text-base max-w-xl mx-auto leading-relaxed">
            Affrontez des joueurs du monde entier, pariez sur vos compétences et gagnez des récompenses.
            Dictionnaire intégré, IA avancée et matchs en temps réel.
          </p>
        </motion.div>

        {/* CTA Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.6, duration: 0.6 }}
          className="flex flex-col sm:flex-row gap-4 mb-16"
        >
          <motion.button
            whileHover={{ scale: 1.05, boxShadow: '0 0 50px rgba(255,215,0,0.4)' }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate(isAuthenticated ? '/dashboard' : '/register')}
            className="btn-gold px-10 py-4 rounded-2xl font-orbitron text-base flex items-center gap-3 animate-pulse-glow"
          >
            <span className="text-2xl">🎮</span>
            Jouer Maintenant
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate(isAuthenticated ? '/dashboard' : '/register')}
            className="btn-neon px-10 py-4 rounded-2xl text-base flex items-center gap-3"
          >
            <span className="text-2xl">🤖</span>
            Défier l'IA
          </motion.button>
        </motion.div>

        {/* Stats Bar */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 2, duration: 0.6 }}
          className="glass rounded-2xl px-6 md:px-12 py-6 grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-12 w-full max-w-3xl"
        >
          {stats.map((stat, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 2.2 + i * 0.15 }}
              className="text-center"
            >
              <div className="font-orbitron text-2xl md:text-3xl font-black text-gradient-gold">{stat.value}</div>
              <div className="text-white/50 text-xs mt-1">{stat.label}</div>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* Features Section */}
      <section className="relative z-10 px-4 py-16 max-w-6xl mx-auto">
        <motion.h3
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="font-orbitron text-2xl md:text-3xl font-bold text-center mb-12 text-gradient-neon"
        >
          Fonctionnalités Pro
        </motion.h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {features.map((feature, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              whileHover={{ scale: 1.03, borderColor: 'rgba(255,215,0,0.3)' }}
              onClick={() => setCurrentFeature(i)}
              className={`glass rounded-2xl p-6 cursor-pointer transition-all duration-300 ${
                currentFeature === i ? 'border-gold/40 bg-white/10' : 'border-white/5'
              }`}
            >
              <div className="text-4xl mb-4">{feature.icon}</div>
              <h4 className="font-orbitron text-sm font-bold text-gold mb-2">{feature.title}</h4>
              <p className="text-white/50 text-sm leading-relaxed">{feature.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 3D Animated Board Preview */}
      <section className="relative z-10 px-4 py-16 flex flex-col items-center">
        <motion.h3
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="font-orbitron text-2xl md:text-3xl font-bold text-center mb-4 text-gradient-gold"
        >
          Plateau 3D Professionnel
        </motion.h3>
        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="text-white/40 text-sm mb-8 text-center"
        >
          Un plateau immersif avec vue 3D, cases bonus réalistes et tuiles en relief
        </motion.p>
        <motion.div
          initial={{ opacity: 0, scale: 0.7, rotateX: 40 }}
          whileInView={{ opacity: 1, scale: 1, rotateX: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, type: 'spring', stiffness: 80 }}
          className="perspective-container"
        >
          <div className="board-3d board-wood-frame p-3 md:p-4 rounded-2xl max-w-md w-full">
            <div className="board-felt p-2 rounded-xl">
              <MiniBoard />
            </div>
          </div>
        </motion.div>
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.5 }}
          className="flex items-center gap-4 mt-6 text-[10px] text-white/30"
        >
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-red-600 inline-block"></span> MOT ×3</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-pink-500 inline-block"></span> MOT ×2</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-blue-700 inline-block"></span> LET ×3</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-cyan-500 inline-block"></span> LET ×2</span>
        </motion.div>
      </section>

      {/* How to Play */}
      <section className="relative z-10 px-4 py-16 max-w-4xl mx-auto">
        <motion.h3
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="font-orbitron text-2xl md:text-3xl font-bold text-center mb-12 text-gradient-neon"
        >
          Comment Jouer
        </motion.h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[
            { step: '01', title: 'Créez votre compte', desc: 'Inscription gratuite avec wallet de démarrage', icon: '📝' },
            { step: '02', title: 'Lancez un défi', desc: 'En ligne ou contre l\'IA, choisissez votre mise', icon: '⚔️' },
            { step: '03', title: 'Jouez au Scrabble', desc: 'Formez des mots, validés par notre dictionnaire IA', icon: '🎯' },
            { step: '04', title: 'Gagnez & Encaissez', desc: 'Remportez la mise et grimpez au classement', icon: '💰' },
          ].map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.15 }}
              className="glass rounded-2xl p-6 text-center relative overflow-hidden"
            >
              <div className="absolute top-2 right-3 font-orbitron text-4xl font-black text-white/5">{item.step}</div>
              <div className="text-3xl mb-3">{item.icon}</div>
              <h4 className="font-orbitron text-xs font-bold text-gold mb-2">{item.title}</h4>
              <p className="text-white/50 text-xs">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Difficulty Levels */}
      <section className="relative z-10 px-4 py-16 max-w-5xl mx-auto">
        <motion.h3
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="font-orbitron text-2xl md:text-3xl font-bold text-center mb-12 text-gradient-gold"
        >
          Niveaux IA
        </motion.h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { level: 'Simple', color: 'from-green-500 to-green-700', emoji: '🌱', stars: 1 },
            { level: 'Normal', color: 'from-blue-500 to-blue-700', emoji: '🎯', stars: 2 },
            { level: 'Difficile', color: 'from-orange-500 to-orange-700', emoji: '🔥', stars: 3 },
            { level: 'Dur', color: 'from-red-500 to-red-700', emoji: '💀', stars: 4 },
            { level: 'Expert', color: 'from-purple-500 to-purple-700', emoji: '👑', stars: 5 },
          ].map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.8 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              whileHover={{ scale: 1.08, y: -5 }}
              className={`bg-gradient-to-br ${item.color} rounded-2xl p-5 text-center cursor-pointer shadow-lg`}
            >
              <div className="text-3xl mb-2">{item.emoji}</div>
              <div className="font-orbitron text-xs font-bold mb-1">{item.level}</div>
              <div className="text-yellow-300 text-sm">{'⭐'.repeat(item.stars)}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA Bottom */}
      <section className="relative z-10 px-4 py-20 text-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="glass rounded-3xl p-10 max-w-2xl mx-auto"
        >
          <h3 className="font-playfair text-3xl md:text-4xl font-bold mb-4 text-gradient-gold">
            Prêt à Dominer ?
          </h3>
          <p className="text-white/60 mb-8">Rejoignez des milliers de joueurs et montrez vos talents au Scrabble</p>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate(isAuthenticated ? '/dashboard' : '/register')}
            className="btn-gold px-12 py-4 rounded-2xl font-orbitron text-lg animate-pulse-glow"
          >
            🚀 Commencer Gratuitement
          </motion.button>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/5 py-8 px-4 text-center text-white/30 text-xs">
        <div className="font-orbitron mb-2">ScrabbleBet Pro © 2025</div>
        <p>Le jeu de paris Scrabble professionnel — Tous droits réservés</p>
      </footer>
    </div>
  );
}

function MiniBoard() {
  const bonusMap: Record<string, { label: string; color: string }> = {};
  const twPos = [[0,0],[0,7],[0,14],[7,0],[7,14],[14,0],[14,7],[14,14]];
  const dwPos = [[1,1],[2,2],[3,3],[4,4],[1,13],[2,12],[3,11],[4,10],[13,1],[12,2],[11,3],[10,4],[13,13],[12,12],[11,11],[10,10],[7,7]];
  const tlPos = [[1,5],[1,9],[5,1],[5,5],[5,9],[5,13],[9,1],[9,5],[9,9],[9,13],[13,5],[13,9]];
  const dlPos = [[0,3],[0,11],[2,6],[2,8],[3,0],[3,7],[3,14],[6,2],[6,6],[6,8],[6,12],[7,3],[7,11],[8,2],[8,6],[8,8],[8,12],[11,0],[11,7],[11,14],[12,6],[12,8],[14,3],[14,11]];

  twPos.forEach(([r,c]) => bonusMap[`${r}-${c}`] = { label: 'M×3', color: 'cell-3d-bonus-tw' });
  dwPos.forEach(([r,c]) => bonusMap[`${r}-${c}`] = { label: 'M×2', color: 'cell-3d-bonus-dw' });
  tlPos.forEach(([r,c]) => bonusMap[`${r}-${c}`] = { label: 'L×3', color: 'cell-3d-bonus-tl' });
  dlPos.forEach(([r,c]) => bonusMap[`${r}-${c}`] = { label: 'L×2', color: 'cell-3d-bonus-dl' });
  bonusMap['7-7'] = { label: '★', color: 'cell-3d-center' };

  // Pre-placed demo words: "SCRABBLE" horizontal + "BET" vertical
  const demoWord: Record<string, string> = {
    '7-3': 'S', '7-4': 'C', '7-5': 'R', '7-6': 'A', '7-7': 'B', '7-8': 'B', '7-9': 'L', '7-10': 'E',
    '8-7': 'E', '9-7': 'T',
    '5-5': 'P', '6-5': 'R', '8-5': 'O',
  };

  const VALS: Record<string, number> = { S:1, C:3, R:1, A:1, B:3, L:1, E:1, T:1, P:3, O:1 };

  return (
    <div className="grid grid-cols-[repeat(15,1fr)] gap-[1.5px]">
      {Array.from({ length: 15 }).map((_, row) =>
        Array.from({ length: 15 }).map((_, col) => {
          const key = `${row}-${col}`;
          const bonus = bonusMap[key];
          const letter = demoWord[key];
          return (
            <motion.div
              key={key}
              initial={letter ? { scale: 0, rotateY: 180, translateZ: 40 } : { opacity: 0 }}
              whileInView={letter ? { scale: 1, rotateY: 0, translateZ: 8 } : { opacity: 1 }}
              viewport={{ once: true }}
              transition={letter ? { delay: 1.5 + (col - 3) * 0.1 + (row - 5) * 0.05, type: 'spring', stiffness: 200 } : { delay: 0.01 * (row + col) }}
              className={`aspect-square flex items-center justify-center rounded-[2px] md:rounded-[3px] relative select-none ${
                letter
                  ? 'bg-gradient-to-br from-[#F5DEB3] via-[#EED9A0] to-[#DEB887] border border-[#8B7355] cell-3d cell-3d-tile'
                  : bonus
                  ? `${bonus.color} cell-3d cell-3d-empty`
                  : 'bg-[#1a5c38] border border-[#145029] cell-3d cell-3d-empty'
              }`}
            >
              {letter ? (
                <div className="flex flex-col items-center justify-center">
                  <span className="font-black text-[#3B2507] text-[7px] md:text-[10px] leading-none">{letter}</span>
                  <span className="text-[3px] md:text-[5px] font-bold text-[#3B2507]/40 leading-none">{VALS[letter] ?? 0}</span>
                </div>
              ) : bonus ? (
                <span className="text-[3px] md:text-[5px] font-bold text-white/80 text-center leading-tight whitespace-pre-line drop-shadow">{bonus.label}</span>
              ) : null}
            </motion.div>
          );
        })
      )}
    </div>
  );
}
