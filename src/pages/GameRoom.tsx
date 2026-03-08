import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore, getBonusType, LETTER_VALUES, VALID_WORDS, getBagLetterCounts, ALL_LETTERS, LETTER_DISTRIBUTION } from '../store/gameStore';
import { useAuthStore } from '../store/authStore';
import ScrabbleLogo from '../components/ScrabbleLogo';

export default function GameRoom() {
  const navigate = useNavigate();
  const {
    board, playerRack, opponentRack, playerScore, opponentScore, playerTurn,
    status, mode, difficulty, betAmount, placedTiles, bag, opponentName,
    lastAiWord, consecutivePasses, moveHistory,
    placeTile, removePlacedTile, confirmWord, skipTurn, exchangeTile,
    abandonGame, resetGame, aiPlay,
  } = useGameStore();
  const { user, updateCoins, updateProfile } = useAuthStore();

  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [showAbandon, setShowAbandon] = useState(false);
  const [showBag, setShowBag] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error' | 'info'>('info');
  const [timer, setTimer] = useState(1200);
  const [gameOver, setGameOver] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);
  const [aiLastPlayed, setAiLastPlayed] = useState<{ row: number; col: number }[]>([]);
  const [is3D, setIs3D] = useState(true);
  const [hoveredCell, setHoveredCell] = useState<{ r: number; c: number } | null>(null);

  useEffect(() => {
    if (status !== 'playing') return;
    const interval = setInterval(() => {
      setTimer(t => {
        if (t <= 0) { clearInterval(interval); setGameOver(true); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [status]);

  useEffect(() => {
    if (consecutivePasses >= 6) setGameOver(true);
  }, [consecutivePasses]);

  const formatTime = (s: number) => `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  const showMsg = useCallback((msg: string, type: 'success' | 'error' | 'info') => {
    setMessage(msg); setMessageType(type);
    setTimeout(() => setMessage(''), 4000);
  }, []);

  const handleCellClick = (row: number, col: number) => {
    if (!playerTurn || status !== 'playing') return;
    if (placedTiles.find(t => t.row === row && t.col === col)) {
      removePlacedTile(row, col); return;
    }
    if (board[row][col]) return;
    if (selectedTile !== null && playerRack[selectedTile]) {
      placeTile(playerRack[selectedTile], row, col);
      setSelectedTile(null);
    }
  };

  const validateAndConfirm = () => {
    if (placedTiles.length === 0) { showMsg('Placez au moins une lettre !', 'error'); return; }
    const rows = new Set(placedTiles.map(t => t.row));
    const cols = new Set(placedTiles.map(t => t.col));
    if (rows.size > 1 && cols.size > 1) { showMsg('Lettres non alignées !', 'error'); return; }
    let word = '';
    if (rows.size === 1) {
      const row = placedTiles[0].row;
      const sorted = [...placedTiles].sort((a, b) => a.col - b.col);
      let sC = sorted[0].col; while (sC > 0 && board[row][sC - 1]) sC--;
      let eC = sorted[sorted.length - 1].col; while (eC < 14 && board[row][eC + 1]) eC++;
      for (let c = sC; c <= eC; c++) { if (board[row][c]) word += board[row][c]; }
    } else {
      const col = placedTiles[0].col;
      const sorted = [...placedTiles].sort((a, b) => a.row - b.row);
      let sR = sorted[0].row; while (sR > 0 && board[sR - 1][col]) sR--;
      let eR = sorted[sorted.length - 1].row; while (eR < 14 && board[eR + 1][col]) eR++;
      for (let r = sR; r <= eR; r++) { if (board[r][col]) word += board[r][col]; }
    }
    const upper = word.toUpperCase();
    if (upper.length < 2) { showMsg('Minimum 2 lettres !', 'error'); return; }
    if (!VALID_WORDS.has(upper)) {
      showMsg(`"${upper}" invalide ! Mot annulé.`, 'error');
      placedTiles.forEach(t => removePlacedTile(t.row, t.col)); return;
    }
    const score = confirmWord();
    showMsg(`"${upper}" validé ! +${score} pts 🎉`, 'success');
    setAiLastPlayed([]);
    if (mode === 'ai') triggerAiTurn();
  };

  const triggerAiTurn = () => {
    setAiThinking(true);
    const t = difficulty === 'simple' ? 1000 : difficulty === 'normal' ? 1500 : difficulty === 'difficile' ? 2000 : difficulty === 'dur' ? 2500 : 3000;
    setTimeout(() => {
      const result = aiPlay();
      if (result.word) {
        showMsg(`🤖 IA joue "${result.word}" +${result.score} pts`, 'info');
        setAiLastPlayed(result.tiles.map(t => ({ row: t.row, col: t.col })));
      } else {
        showMsg("🤖 L'IA passe et échange ses lettres.", 'info');
        setAiLastPlayed([]);
      }
      setAiThinking(false);
    }, t);
  };

  const handleSkip = () => {
    skipTurn(); showMsg('Tour passé ! Lettres échangées.', 'info'); setAiLastPlayed([]);
    if (mode === 'ai') triggerAiTurn();
  };

  const handleExchange = (idx: number) => {
    if (bag.length === 0) { showMsg('Sac vide !', 'error'); return; }
    exchangeTile(idx); setSelectedTile(null);
    showMsg('Lettre échangée ! -1 pt', 'info'); setAiLastPlayed([]);
    if (mode === 'ai') triggerAiTurn();
  };

  const handleAbandon = () => {
    abandonGame();
    if (user) updateProfile({ losses: user.losses + 1, total_games: user.total_games + 1 });
    setGameOver(true); showMsg('Partie abandonnée.', 'error');
  };

  const endGame = async () => {
    const won = playerScore > opponentScore && status !== 'abandoned';
    if (user) {
      if (won) { await updateCoins(betAmount * 2); await updateProfile({ wins: user.wins + 1, total_games: user.total_games + 1 }); }
      else { await updateProfile({ losses: user.losses + 1, total_games: user.total_games + 1 }); }
    }
    resetGame(); navigate('/dashboard');
  };

  if (status === 'idle') { navigate('/dashboard'); return null; }

  const bonusLabels: Record<string, string> = { TW: 'MOT\n×3', DW: 'MOT\n×2', TL: 'LET\n×3', DL: 'LET\n×2' };
  const bagCounts = getBagLetterCounts(bag);
  const totalInBag = bag.length;

  const getCellClass = (row: number, col: number) => {
    const letter = board[row][col];
    const isPlaced = placedTiles.some(t => t.row === row && t.col === col);
    const isAi = aiLastPlayed.some(t => t.row === row && t.col === col);
    const bonus = getBonusType(row, col);
    const isCenter = row === 7 && col === 7;

    if (letter) {
      if (isPlaced) return 'cell-3d cell-3d-tile-placed';
      if (isAi) return 'cell-3d cell-3d-tile-ai animate-ai-place';
      return 'cell-3d cell-3d-tile';
    }
    if (bonus === 'TW') return 'cell-3d cell-3d-empty cell-3d-bonus-tw';
    if (bonus === 'DW') return 'cell-3d cell-3d-empty cell-3d-bonus-dw';
    if (bonus === 'TL') return 'cell-3d cell-3d-empty cell-3d-bonus-tl';
    if (bonus === 'DL') return 'cell-3d cell-3d-empty cell-3d-bonus-dl';
    if (isCenter) return 'cell-3d cell-3d-empty cell-3d-center';
    return 'cell-3d cell-3d-empty';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0a1a] via-[#0d1025] to-[#0a0a1a] flex flex-col relative overflow-hidden">
      {/* Ambient lights */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-gold/5 rounded-full blur-[200px]" />
        <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-neon-green/5 rounded-full blur-[150px]" />
        <div className="absolute top-1/2 left-1/2 w-64 h-64 bg-neon-blue/3 rounded-full blur-[180px]" />
      </div>

      {/* ====== TOP BAR ====== */}
      <div className="relative z-10 flex items-center justify-between px-3 md:px-6 py-2 border-b border-white/10 bg-black/40 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <ScrabbleLogo size="sm" showText={false} />
          <div>
            <div className="font-orbitron text-[10px] md:text-xs text-white/60">
              {mode === 'ai' ? `vs IA (${difficulty})` : 'Match en Ligne'}
            </div>
            <div className="text-gold text-[9px] font-orbitron">Mise: {betAmount} 🪙</div>
          </div>
        </div>

        <div className={`font-orbitron text-sm md:text-lg font-bold px-4 py-1.5 rounded-xl ${timer <= 60 ? 'text-red-400 animate-pulse bg-red-500/10 border border-red-500/20' : 'text-white bg-white/5 border border-white/10'}`}>
          ⏱ {formatTime(timer)}
        </div>

        <div className="flex items-center gap-2">
          {/* 3D Toggle */}
          <button onClick={() => setIs3D(!is3D)}
            className={`toggle-3d-btn px-2 py-1 rounded-lg text-[10px] font-bold ${is3D ? 'active' : ''}`}>
            {is3D ? '3D' : '2D'}
          </button>
          <button onClick={() => setShowBag(!showBag)}
            className="glass px-2 py-1 rounded-lg text-[10px] text-white/60 hover:text-gold transition-colors flex items-center gap-1">
            🎒 <span className="font-orbitron font-bold text-gold">{totalInBag}</span>
          </button>
          <button onClick={() => setShowHistory(!showHistory)}
            className="glass px-2 py-1 rounded-lg text-[10px] text-white/60 hover:text-gold transition-colors">📜</button>
          <button onClick={() => setShowAbandon(true)}
            className="text-red-400 hover:text-red-300 text-xs font-bold transition-colors">🏳️</button>
        </div>
      </div>

      {/* ====== OPPONENT SECTION ====== */}
      <div className={`relative z-10 px-3 py-2 border-b border-white/5 ${!playerTurn ? 'bg-neon-green/5' : 'bg-black/20'}`}>
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-2">
            <div className={`w-2.5 h-2.5 rounded-full ${!playerTurn ? 'bg-neon-green animate-pulse shadow-lg shadow-neon-green/50' : 'bg-white/20'}`} />
            <span className="text-white/80 text-xs font-bold">{opponentName}</span>
            {aiThinking && (
              <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1 }}
                className="text-neon-green text-[10px]">🤖 réfléchit...</motion.span>
            )}
          </div>
          <div className="font-orbitron text-xl font-black text-neon-green drop-shadow-lg">{opponentScore}</div>
        </div>

        {/* Opponent Rack 3D */}
        <div className="rack-3d flex items-center justify-center gap-1">
          {opponentRack.map((letter, idx) => (
            <motion.div key={`opp-${idx}-${letter}`}
              initial={{ rotateY: 180, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }}
              transition={{ delay: idx * 0.05, duration: 0.4 }}
              className="opponent-tile-3d w-7 h-7 md:w-9 md:h-9 rounded-md bg-gradient-to-br from-gray-500 to-gray-700 border border-gray-500/60 flex items-center justify-center text-white font-black text-[10px] md:text-sm relative">
              {mode === 'ai' ? (
                <>{letter === '?' ? '★' : letter}
                  <span className="absolute bottom-0 right-0.5 text-[5px] text-white/40">{LETTER_VALUES[letter] ?? 0}</span>
                </>
              ) : (<span className="text-white/20 text-base">?</span>)}
            </motion.div>
          ))}
          {opponentRack.length === 0 && <span className="text-white/30 text-[10px] italic">Vide</span>}
        </div>
        {lastAiWord && (
          <div className="text-center mt-1">
            <span className="text-neon-green/50 text-[10px]">Dernier: <span className="text-neon-green font-bold">{lastAiWord}</span></span>
          </div>
        )}
      </div>

      {/* ====== MESSAGES ====== */}
      <AnimatePresence>
        {message && (
          <motion.div initial={{ opacity: 0, y: -20, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className={`relative z-30 mx-auto mt-2 px-5 py-2.5 rounded-xl text-xs font-bold text-center max-w-md backdrop-blur-md ${
              messageType === 'success' ? 'bg-green-500/20 text-green-300 border border-green-500/30 shadow-lg shadow-green-500/10' :
              messageType === 'error' ? 'bg-red-500/20 text-red-300 border border-red-500/30 shadow-lg shadow-red-500/10' :
              'bg-blue-500/20 text-blue-300 border border-blue-500/30 shadow-lg shadow-blue-500/10'
            }`}>{message}</motion.div>
        )}
      </AnimatePresence>

      {/* ====== MAIN AREA: BOARD + SIDEBARS ====== */}
      <div className="relative z-10 flex-1 flex flex-row items-start justify-center py-3 px-2 gap-3 overflow-auto">

        {/* BAG SIDEBAR */}
        <AnimatePresence>
          {showBag && (
            <motion.div initial={{ x: -200, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -200, opacity: 0 }}
              className="glass-dark rounded-2xl p-3 w-[130px] md:w-[150px] flex-shrink-0 max-h-[65vh] overflow-y-auto scrollbar-hide">
              <div className="text-center mb-3">
                <div className="bag-3d mx-auto w-16 h-20 flex items-center justify-center mb-2">
                  <span className="text-2xl">🎒</span>
                </div>
                <div className="text-gold font-orbitron text-xs font-bold">Sac de Lettres</div>
                <div className="text-white/50 text-[10px]">{totalInBag} restantes</div>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {[...ALL_LETTERS, '?'].map(letter => {
                  const inBag = bagCounts[letter] || 0;
                  const total = LETTER_DISTRIBUTION[letter] || 0;
                  return (
                    <div key={letter} className={`flex flex-col items-center p-1 rounded-lg text-[8px] transition-all ${inBag > 0 ? 'bg-white/8 hover:bg-white/15' : 'bg-white/2 opacity-25'}`}>
                      <span className="font-black text-white text-xs">{letter === '?' ? '★' : letter}</span>
                      <span className={`font-mono text-[9px] ${inBag > 0 ? 'text-gold' : 'text-white/30'}`}>{inBag}/{total}</span>
                      <span className="text-white/25 text-[8px]">{LETTER_VALUES[letter] ?? 0}pt</span>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ====== 3D SCRABBLE BOARD ====== */}
        <div className={`flex-shrink-0 ${is3D ? 'perspective-container' : ''}`}>
          <div className={`board-wood-frame p-2 md:p-3 rounded-2xl ${is3D ? 'board-3d' : 'board-3d-flat'}`}>
            <div className="board-felt p-1.5 md:p-2 rounded-xl">
              <div
                className="grid grid-cols-[repeat(15,1fr)] gap-[1.5px] md:gap-[2px]"
                style={{ width: 'min(82vw, 500px)', height: 'min(82vw, 500px)' }}
              >
                {Array.from({ length: 15 }).map((_, row) =>
                  Array.from({ length: 15 }).map((_, col) => {
                    const cellLetter = board[row][col];
                    const bonus = getBonusType(row, col);
                    const isPlaced = placedTiles.some(t => t.row === row && t.col === col);
                    const isCenter = row === 7 && col === 7;
                    const isAiPlaced = aiLastPlayed.some(t => t.row === row && t.col === col);
                    const isHovered = hoveredCell?.r === row && hoveredCell?.c === col;

                    return (
                      <div
                        key={`${row}-${col}`}
                        onClick={() => handleCellClick(row, col)}
                        onMouseEnter={() => setHoveredCell({ r: row, c: col })}
                        onMouseLeave={() => setHoveredCell(null)}
                        className={`aspect-square flex items-center justify-center rounded-[3px] cursor-pointer relative select-none transition-all duration-150 ${
                          cellLetter ? (
                            isPlaced
                              ? 'bg-gradient-to-br from-yellow-200 via-yellow-300 to-amber-400 border-2 border-yellow-400 cell-3d cell-3d-tile-placed'
                              : isAiPlaced
                              ? 'bg-gradient-to-br from-emerald-300 via-green-400 to-emerald-500 border border-green-400 cell-3d cell-3d-tile-ai animate-ai-place'
                              : 'bg-gradient-to-br from-[#F5DEB3] via-[#EED9A0] to-[#DEB887] border border-[#8B7355] cell-3d cell-3d-tile'
                          ) : getCellClass(row, col) + (
                            !cellLetter && isHovered && selectedTile !== null ? ' ring-2 ring-gold/60 scale-110' : ''
                          ) + (
                            !cellLetter && !bonus && !isCenter ? ' bg-[#1a5c38] hover:bg-[#237a4a] border border-[#145029]' : ''
                          )
                        }`}
                        style={is3D && cellLetter ? { transform: isPlaced ? 'translateZ(12px) scale(1.05)' : isAiPlaced ? 'translateZ(10px)' : 'translateZ(8px)' } : {}}
                      >
                        {cellLetter ? (
                          <div className="flex flex-col items-center justify-center w-full h-full">
                            <span className={`font-black leading-none ${
                              isPlaced ? 'text-[10px] md:text-[14px] text-amber-900' :
                              isAiPlaced ? 'text-[10px] md:text-[14px] text-emerald-900' :
                              'text-[9px] md:text-[13px] text-[#3B2507]'
                            }`}>
                              {cellLetter === '?' ? '★' : cellLetter}
                            </span>
                            <span className={`text-[4px] md:text-[6px] font-bold leading-none mt-[1px] ${
                              isPlaced ? 'text-amber-700/60' : isAiPlaced ? 'text-emerald-700/60' : 'text-[#3B2507]/40'
                            }`}>
                              {LETTER_VALUES[cellLetter] ?? 0}
                            </span>
                          </div>
                        ) : isCenter && !cellLetter ? (
                          <span className="text-[12px] md:text-[16px] drop-shadow-lg">★</span>
                        ) : bonus ? (
                          <span className="text-[4px] md:text-[6px] font-bold leading-tight text-center text-white/90 whitespace-pre-line drop-shadow">
                            {bonusLabels[bonus]}
                          </span>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Board label */}
          <div className="text-center mt-2">
            <span className="text-white/20 text-[9px] font-orbitron">
              {is3D ? '🎲 Vue 3D — Survolez pour interagir' : '📋 Vue 2D classique'}
            </span>
          </div>
        </div>

        {/* HISTORY SIDEBAR */}
        <AnimatePresence>
          {showHistory && (
            <motion.div initial={{ x: 200, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 200, opacity: 0 }}
              className="glass-dark rounded-2xl p-3 w-[140px] md:w-[170px] flex-shrink-0 max-h-[65vh] overflow-y-auto scrollbar-hide">
              <div className="text-center mb-3">
                <div className="text-gold font-orbitron text-xs font-bold">📜 Historique</div>
                <div className="text-white/40 text-[10px]">{moveHistory.length} coups</div>
              </div>
              {moveHistory.length === 0 && (
                <div className="text-white/20 text-[10px] text-center italic py-4">Aucun coup joué</div>
              )}
              <div className="space-y-1.5">
                {moveHistory.map((entry, i) => (
                  <div key={i} className={`text-[10px] px-2 py-1.5 rounded-lg ${
                    entry.startsWith('IA') ? 'bg-neon-green/10 text-neon-green/80 border-l-2 border-neon-green/30' :
                    entry.startsWith('Vous') ? 'bg-gold/10 text-gold/80 border-l-2 border-gold/30' :
                    'bg-white/5 text-white/40'
                  }`}>
                    <span className="font-mono text-white/30">{i + 1}.</span> {entry}
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ====== PLAYER SECTION (BOTTOM) ====== */}
      <div className={`relative z-10 border-t border-white/10 ${playerTurn ? 'bg-gradient-to-t from-gold/5 to-transparent' : 'bg-black/30'} backdrop-blur-md px-3 py-3`}>
        {/* Player info bar */}
        <div className="flex items-center justify-between mb-2 px-2">
          <div className="flex items-center gap-2">
            <div className={`w-2.5 h-2.5 rounded-full ${playerTurn ? 'bg-gold animate-pulse shadow-lg shadow-gold/50' : 'bg-white/20'}`} />
            <span className="text-white/80 text-xs font-bold">{user?.username || 'Vous'}</span>
            {playerTurn && <span className="text-gold text-[10px] font-orbitron animate-pulse">◀ VOTRE TOUR</span>}
          </div>
          <div className="font-orbitron text-xl font-black text-gold drop-shadow-lg">{playerScore}</div>
        </div>

        {/* Player Rack 3D */}
        <div className="rack-3d flex items-center justify-center gap-1.5 md:gap-2 mb-3">
          {playerRack.map((letter, idx) => (
            <motion.div
              key={`player-${idx}-${letter}-${Math.random()}`}
              initial={{ y: 50, opacity: 0, rotateX: -90 }}
              animate={{ y: 0, opacity: 1, rotateX: 0 }}
              transition={{ delay: idx * 0.06, type: 'spring', stiffness: 300, damping: 20 }}
              onClick={() => setSelectedTile(selectedTile === idx ? null : idx)}
              onDoubleClick={() => handleExchange(idx)}
              className={`rack-tile-3d w-11 h-11 md:w-14 md:h-14 rounded-lg bg-gradient-to-br from-[#F5DEB3] via-[#EED9A0] to-[#DEB887] border-2 border-[#8B7355] flex flex-col items-center justify-center cursor-pointer relative font-black text-[#3B2507] text-lg md:text-xl select-none ${
                selectedTile === idx ? 'rack-tile-3d-selected ring-2 ring-gold border-gold' : ''
              }`}
            >
              <span>{letter === '?' ? '★' : letter}</span>
              <span className="text-[7px] md:text-[8px] font-bold opacity-40 -mt-1">{LETTER_VALUES[letter] ?? 0}</span>
            </motion.div>
          ))}
          {playerRack.length === 0 && <span className="text-white/30 text-xs italic">Aucune lettre</span>}
        </div>

        {/* Hint */}
        <div className="text-center mb-2">
          <span className="text-white/25 text-[9px]">
            Cliquez une lettre → cliquez une case · Double-clic = échanger (-1pt)
          </span>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <motion.button whileHover={{ scale: 1.05, y: -2 }} whileTap={{ scale: 0.95 }}
            onClick={validateAndConfirm}
            disabled={!playerTurn || placedTiles.length === 0 || aiThinking}
            className="bg-gradient-to-r from-gold to-gold-dark text-royal px-5 md:px-7 py-2.5 rounded-xl font-orbitron text-[10px] md:text-xs font-bold disabled:opacity-30 disabled:cursor-not-allowed shadow-lg shadow-gold/20 transition-all">
            ✅ Valider le Mot
          </motion.button>

          <motion.button whileHover={{ scale: 1.05, y: -2 }} whileTap={{ scale: 0.95 }}
            onClick={handleSkip} disabled={!playerTurn || aiThinking}
            className="bg-gradient-to-r from-cyan-600 to-blue-700 text-white px-4 md:px-6 py-2.5 rounded-xl text-[10px] md:text-xs font-bold disabled:opacity-30 shadow-lg transition-all">
            🔄 Passer & Changer
          </motion.button>

          {selectedTile !== null && (
            <motion.button initial={{ scale: 0 }} animate={{ scale: 1 }}
              whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
              onClick={() => handleExchange(selectedTile)} disabled={!playerTurn || aiThinking}
              className="bg-orange-500/15 border border-orange-500/40 text-orange-300 px-4 py-2.5 rounded-xl text-[10px] font-bold disabled:opacity-30 shadow-lg transition-all">
              ♻️ Échanger (-1pt)
            </motion.button>
          )}

          <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
            onClick={() => setShowAbandon(true)}
            className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-2.5 rounded-xl text-[10px] font-bold transition-all">
            🏳️ Abandonner
          </motion.button>
        </div>

        {/* Info bar */}
        <div className="flex items-center justify-center gap-5 mt-2 text-[9px] text-white/25">
          <span>🎒 Sac: <span className="text-gold font-bold">{totalInBag}</span></span>
          <span>📝 Vous: <span className="text-gold font-bold">{playerRack.length}</span>/7</span>
          <span>🤖 Adv: <span className="text-neon-green font-bold">{opponentRack.length}</span>/7</span>
          <span>🏆 Scrabble = +50</span>
        </div>
      </div>

      {/* ====== ABANDON MODAL ====== */}
      <AnimatePresence>
        {showAbandon && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.7, y: 50 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.7, y: 50 }}
              className="glass-dark rounded-3xl p-8 max-w-md w-full text-center border border-red-500/20">
              <div className="text-6xl mb-4">🏳️</div>
              <h3 className="font-orbitron text-xl font-bold text-white mb-3">Abandonner la partie ?</h3>
              <p className="text-white/40 text-sm mb-6">
                Vous perdrez votre mise de <span className="text-gold font-bold">{betAmount} coins</span>.
              </p>
              <div className="flex gap-3 justify-center">
                <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  onClick={handleAbandon}
                  className="bg-red-500/20 border border-red-500/40 text-red-300 px-8 py-3 rounded-xl font-bold text-sm">
                  Oui, Abandonner
                </motion.button>
                <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  onClick={() => setShowAbandon(false)}
                  className="bg-gradient-to-r from-gold to-gold-dark text-royal px-8 py-3 rounded-xl font-bold text-sm">
                  Continuer
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ====== GAME OVER MODAL ====== */}
      <AnimatePresence>
        {(gameOver || status === 'abandoned' || status === 'finished') && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/90 backdrop-blur-lg z-50 flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.3, rotate: -10 }} animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 200 }}
              className="glass-dark rounded-3xl p-8 max-w-md w-full text-center border border-white/10">

              {playerScore > opponentScore && status !== 'abandoned' ? (
                <>
                  <motion.div animate={{ scale: [1, 1.2, 1], rotate: [0, 10, -10, 0] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="text-7xl mb-4">🏆</motion.div>
                  <h3 className="font-orbitron text-2xl font-black text-gradient-gold mb-3">VICTOIRE !</h3>
                  <p className="text-green-400 font-orbitron text-xl mb-2">+{betAmount * 2} coins 🪙</p>
                </>
              ) : status === 'abandoned' ? (
                <>
                  <div className="text-7xl mb-4">🏳️</div>
                  <h3 className="font-orbitron text-2xl font-bold text-red-400 mb-3">ABANDONNÉ</h3>
                  <p className="text-red-300/60 text-sm mb-2">Mise perdue: {betAmount} coins</p>
                </>
              ) : (
                <>
                  <div className="text-7xl mb-4">😔</div>
                  <h3 className="font-orbitron text-2xl font-bold text-white mb-3">DÉFAITE</h3>
                  <p className="text-red-300/60 text-sm mb-2">Mise perdue: {betAmount} coins</p>
                </>
              )}

              <div className="score-panel-3d rounded-2xl p-5 my-5 flex justify-around items-center">
                <div className="text-center">
                  <div className="text-white/40 text-[10px] mb-1">{user?.username || 'Vous'}</div>
                  <div className="font-orbitron text-3xl font-black text-gold">{playerScore}</div>
                </div>
                <div className="font-orbitron text-white/15 text-lg">VS</div>
                <div className="text-center">
                  <div className="text-white/40 text-[10px] mb-1">{opponentName}</div>
                  <div className="font-orbitron text-3xl font-black text-neon-green">{opponentScore}</div>
                </div>
              </div>

              <div className="glass rounded-xl p-3 mb-5 max-h-28 overflow-y-auto scrollbar-hide">
                <div className="text-white/30 text-[10px] mb-1 font-bold">Historique des coups</div>
                {moveHistory.map((entry, i) => (
                  <div key={i} className="text-[9px] text-white/35">{i + 1}. {entry}</div>
                ))}
              </div>

              <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                onClick={endGame}
                className="bg-gradient-to-r from-gold to-gold-dark text-royal px-10 py-3 rounded-xl font-orbitron text-sm w-full font-bold shadow-lg shadow-gold/20">
                Retour au Dashboard
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
