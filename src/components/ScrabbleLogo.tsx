import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

interface ScrabbleLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
}

export default function ScrabbleLogo({ size = 'md', showText = true, className = '' }: ScrabbleLogoProps) {
  const [clickCount, setClickCount] = useState(0);
  const [showRipple, setShowRipple] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [adminPassword] = useState(() => {
    const stored = localStorage.getItem('scrabble_admin_pass');
    return stored || '123';
  });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navigate = useNavigate();

  const sizeClasses = {
    sm: 'w-8 h-8 text-sm',
    md: 'w-10 h-10 text-lg',
    lg: 'w-14 h-14 text-2xl',
  };

  const textSizes = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-lg',
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleClick = () => {
    const next = clickCount + 1;
    setClickCount(next);
    setShowRipple(true);
    setTimeout(() => setShowRipple(false), 300);

    // Reset after 3 seconds of inactivity
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setClickCount(0);
    }, 3000);

    if (next >= 5) {
      setShowPasswordModal(true);
      setClickCount(0);
      setPassword('');
      setError('');
      if (timerRef.current) clearTimeout(timerRef.current);
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === adminPassword) {
      setShowPasswordModal(false);
      setPassword('');
      setError('');
      navigate('/admin');
    } else {
      setError('Mot de passe incorrect !');
      setPassword('');
    }
  };

  // Progress dots (show how many clicks done)
  const progressDots = clickCount > 0 && clickCount < 5;

  return (
    <>
      <div className={`flex items-center gap-3 cursor-pointer select-none ${className}`} onClick={handleClick}>
        <motion.div
          whileTap={{ scale: 0.85, rotate: 15 }}
          whileHover={{ scale: 1.08 }}
          className={`${sizeClasses[size]} rounded-lg bg-gradient-to-br from-gold to-gold-dark flex items-center justify-center text-royal font-black relative overflow-hidden`}
        >
          S
          {/* Ripple effect on click */}
          {showRipple && (
            <motion.div
              initial={{ scale: 0, opacity: 0.6 }}
              animate={{ scale: 3, opacity: 0 }}
              transition={{ duration: 0.4 }}
              className="absolute inset-0 bg-white rounded-full"
            />
          )}
        </motion.div>
        
        {showText && (
          <div className="relative">
            <span className={`font-orbitron ${textSizes[size]} font-bold text-gradient-gold`}>
              ScrabbleBet Pro
            </span>
            {/* Progress indicator - subtle dots */}
            <AnimatePresence>
              {progressDots && (
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="absolute -bottom-2.5 left-0 flex gap-1"
                >
                  {Array.from({ length: 5 }).map((_, i) => (
                    <motion.div
                      key={i}
                      initial={{ scale: 0 }}
                      animate={{ scale: i < clickCount ? 1 : 0.5 }}
                      className={`w-1.5 h-1.5 rounded-full transition-colors ${
                        i < clickCount ? 'bg-gold' : 'bg-white/10'
                      }`}
                    />
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Admin Password Modal */}
      <AnimatePresence>
        {showPasswordModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-lg z-[100] flex items-center justify-center p-4"
            onClick={() => setShowPasswordModal(false)}
          >
            <motion.div
              initial={{ scale: 0.5, y: 50, rotateX: 20 }}
              animate={{ scale: 1, y: 0, rotateX: 0 }}
              exit={{ scale: 0.5, y: 50, opacity: 0 }}
              transition={{ type: 'spring', damping: 20 }}
              className="glass rounded-3xl p-8 max-w-sm w-full border border-red-500/20 shadow-2xl shadow-red-500/10"
              onClick={e => e.stopPropagation()}
            >
              {/* Admin Icon */}
              <div className="text-center mb-6">
                <motion.div
                  animate={{ rotate: [0, -10, 10, -10, 0] }}
                  transition={{ duration: 0.5, delay: 0.3 }}
                  className="inline-block"
                >
                  <div className="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center text-4xl shadow-lg shadow-red-500/30 mb-3">
                    🔐
                  </div>
                </motion.div>
                <h3 className="font-orbitron text-lg font-bold text-red-400">
                  Accès Administrateur
                </h3>
                <p className="text-white/40 text-xs mt-2">
                  Zone réservée — Entrez le mot de passe
                </p>
              </div>

              {/* Security Animation */}
              <div className="flex justify-center gap-2 mb-6">
                {['🛡️', '🔒', '⚙️', '🔑', '🛡️'].map((icon, i) => (
                  <motion.span
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 0.4, y: 0 }}
                    transition={{ delay: 0.1 * i }}
                    className="text-lg"
                  >
                    {icon}
                  </motion.span>
                ))}
              </div>

              <form onSubmit={handlePasswordSubmit}>
                <div className="relative mb-4">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30">
                    🔑
                  </div>
                  <input
                    type="password"
                    value={password}
                    onChange={e => { setPassword(e.target.value); setError(''); }}
                    autoFocus
                    className="w-full bg-white/5 border border-white/10 rounded-xl pl-12 pr-4 py-4 text-white text-center text-lg tracking-[0.5em] font-bold focus:outline-none focus:border-red-500/50 transition-colors placeholder:tracking-normal placeholder:text-sm"
                    placeholder="• • • • •"
                  />
                </div>

                {/* Error message */}
                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -10, height: 0 }}
                      animate={{ opacity: 1, y: 0, height: 'auto' }}
                      exit={{ opacity: 0, y: -10, height: 0 }}
                      className="bg-red-500/10 border border-red-500/20 text-red-300 text-xs px-4 py-3 rounded-xl mb-4 text-center font-bold flex items-center justify-center gap-2"
                    >
                      <motion.span
                        animate={{ rotate: [0, -20, 20, 0] }}
                        transition={{ duration: 0.3 }}
                      >
                        ❌
                      </motion.span>
                      {error}
                    </motion.div>
                  )}
                </AnimatePresence>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="submit"
                  className="w-full bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white py-4 rounded-xl font-orbitron text-sm font-bold shadow-lg shadow-red-500/20 transition-all flex items-center justify-center gap-2"
                >
                  <span>🔓</span> Accéder au Panel Admin
                </motion.button>
              </form>

              <button
                onClick={() => setShowPasswordModal(false)}
                className="w-full text-white/30 hover:text-white/60 text-xs mt-4 py-2 transition-colors"
              >
                Annuler
              </button>

              {/* Subtle hint */}
              <div className="text-center mt-4">
                <div className="text-white/10 text-[9px]">
                  Cliquez 5 fois sur le logo ScrabbleBet pour accéder
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
