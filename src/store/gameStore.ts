import { create } from 'zustand';

export type Difficulty = 'simple' | 'normal' | 'difficile' | 'dur' | 'expert';
export type GameMode = 'online' | 'ai';
export type GameStatus = 'idle' | 'matchmaking' | 'chatting' | 'ready' | 'playing' | 'finished' | 'abandoned';

// French Scrabble letter values
export const LETTER_VALUES: Record<string, number> = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1,
  J: 8, K: 10, L: 1, M: 2, N: 1, O: 1, P: 3, Q: 8, R: 1,
  S: 1, T: 1, U: 1, V: 4, W: 10, X: 10, Y: 10, Z: 10, '': 0
};

// French Scrabble letter distribution (102 tiles total)
export const LETTER_DISTRIBUTION: Record<string, number> = {
  A: 9, B: 2, C: 2, D: 3, E: 15, F: 2, G: 2, H: 2, I: 8,
  J: 1, K: 1, L: 5, M: 3, N: 6, O: 6, P: 2, Q: 1, R: 6,
  S: 6, T: 6, U: 6, V: 2, W: 1, X: 1, Y: 1, Z: 1, '?': 2
};

// All letters for bag display
export const ALL_LETTERS = Object.keys(LETTER_DISTRIBUTION).filter(l => l !== '?');

export interface PlacedTile {
  letter: string;
  row: number;
  col: number;
  points: number;
}

// Simple French word list for AI to play
export const AI_WORDS: Record<number, string[]> = {
  2: ['LE','LA','UN','ET','EN','DE','DU','AU','JE','TU','IL','ON','CE','SE','NE','ME','TE','SI','OU','NI','MA','SA','TA','OR','OS','AN','AS','AI'],
  3: ['LES','UNE','DES','MOT','JEU','VIE','AIR','EAU','FEU','BON','MAL','BAS','BEL','AMI','FIN','OUI','NON','PAS','QUE','EST','SUR','PEU','PAR','NOS','VOS','RUE','CLE','BLE','PRE','THE','AGE','ILE'],
  4: ['AIDE','AIME','ANGE','BEAU','BIEN','BLEU','BOIS','CHAT','CHER','CIEL','DAME','DEUX','DIRE','DOUX','GRIS','HAUT','JOIE','JOUR','LUNE','MAIN','NOIR','NUIT','PAIN','PAIX','PEUR','PONT','ROSE','RIRE','SANG','SOIR','VENT','VRAI','ZERO','ZONE','FETE','IDEE','ACTE','BORD','FOND','GOUT','MIEL','ROBE','SAGE','LUXE'],
  5: ['ARBRE','AVOIR','COEUR','FAIRE','FEMME','FILLE','FLEUR','GRAND','HOMME','MERCI','MONDE','PLEIN','PORTE','TERRE','TEMPS','JEUNE','JUSTE','LARGE','LIBRE','PLACE','PLAGE','PLUME','POINT','PRIME','REGLE','REPOS','RESTE','ROUGE','ROUTE','ROYAL','SCENE','TABLE','TITRE','ADORE','CALME','EXACT','MORAL'],
  6: ['ETOILE','MAISON','SOLEIL','LETTRE','POINTS','PARTIE','GAGNER','PERDRE','VOYAGE','JARDIN','BEAUTE','CHANCE','ESPRIT','NATURE','PAROLE','REGARD','RAISON','AMITIE','AVENIR','BATEAU','DESTIN','ENFANT','FLAMME','LUMIERE'],
  7: ['BONHEUR','COURAGE','FAMILLE','HISTOIRE','VICTOIRE','LIBERTE','CULTURE','PASSION','RESPECT','SILENCE','SAGESSE','JUSTICE','HONNEUR','MEMOIRE','MIRACLE'],
};

// Valid words set for validation
export const VALID_WORDS = new Set<string>();
Object.values(AI_WORDS).forEach(words => words.forEach(w => VALID_WORDS.add(w)));

interface GameState {
  board: string[][];
  playerRack: string[];
  opponentRack: string[];
  bag: string[];
  playerScore: number;
  opponentScore: number;
  playerTurn: boolean;
  status: GameStatus;
  mode: GameMode;
  difficulty: Difficulty;
  betAmount: number;
  placedTiles: PlacedTile[];
  moveHistory: string[];
  timeLeft: number;
  opponentName: string;
  lastAiWord: string;
  consecutivePasses: number;

  initGame: (mode: GameMode, bet: number, difficulty?: Difficulty) => void;
  setDifficulty: (d: Difficulty) => void;
  setStatus: (s: GameStatus) => void;
  setBet: (amount: number) => void;
  placeTile: (letter: string, row: number, col: number) => void;
  removePlacedTile: (row: number, col: number) => void;
  confirmWord: () => number;
  skipTurn: () => void;
  exchangeTile: (index: number) => void;
  exchangeAllTiles: () => void;
  aiPlay: () => { word: string; score: number; tiles: { letter: string; row: number; col: number }[] };
  abandonGame: () => void;
  resetGame: () => void;
  refillRack: (forPlayer: boolean) => void;
}

const createBag = (): string[] => {
  const bag: string[] = [];
  Object.entries(LETTER_DISTRIBUTION).forEach(([letter, count]) => {
    for (let i = 0; i < count; i++) bag.push(letter);
  });
  // Shuffle Fisher-Yates
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
};

// Count remaining letters in bag by letter
export function getBagLetterCounts(bag: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  bag.forEach(l => { counts[l] = (counts[l] || 0) + 1; });
  return counts;
}

export const useGameStore = create<GameState>((set, get) => ({
  board: Array(15).fill(null).map(() => Array(15).fill('')),
  playerRack: [],
  opponentRack: [],
  bag: [],
  playerScore: 0,
  opponentScore: 0,
  playerTurn: true,
  status: 'idle',
  mode: 'ai',
  difficulty: 'normal',
  betAmount: 0,
  placedTiles: [],
  moveHistory: [],
  timeLeft: 1200,
  opponentName: 'IA',
  lastAiWord: '',
  consecutivePasses: 0,

  initGame: (mode, bet, difficulty = 'normal') => {
    const bag = createBag();
    const playerRack = bag.splice(0, 7);
    const opponentRack = bag.splice(0, 7);
    set({
      board: Array(15).fill(null).map(() => Array(15).fill('')),
      playerRack,
      opponentRack,
      bag,
      playerScore: 0,
      opponentScore: 0,
      playerTurn: true,
      status: 'playing',
      mode,
      difficulty,
      betAmount: bet,
      placedTiles: [],
      moveHistory: [],
      timeLeft: 1200,
      opponentName: mode === 'ai' ? `IA (${difficulty})` : 'Adversaire',
      lastAiWord: '',
      consecutivePasses: 0,
    });
  },

  setDifficulty: (difficulty) => set({ difficulty }),
  setStatus: (status) => set({ status }),
  setBet: (betAmount) => set({ betAmount }),

  refillRack: (forPlayer: boolean) => {
    const { bag } = get();
    const rack = forPlayer ? [...get().playerRack] : [...get().opponentRack];
    const needed = 7 - rack.length;
    if (needed <= 0 || bag.length === 0) return;
    const drawn = bag.splice(0, Math.min(needed, bag.length));
    if (forPlayer) {
      set({ playerRack: [...rack, ...drawn], bag });
    } else {
      set({ opponentRack: [...rack, ...drawn], bag });
    }
  },

  placeTile: (letter, row, col) => {
    const { board, playerRack, placedTiles } = get();
    const newBoard = board.map(r => [...r]);
    newBoard[row][col] = letter;
    const newRack = [...playerRack];
    const idx = newRack.indexOf(letter);
    if (idx !== -1) newRack.splice(idx, 1);
    set({
      board: newBoard,
      playerRack: newRack,
      placedTiles: [...placedTiles, { letter, row, col, points: LETTER_VALUES[letter] || 0 }],
    });
  },

  removePlacedTile: (row, col) => {
    const { board, playerRack, placedTiles } = get();
    const tile = placedTiles.find(t => t.row === row && t.col === col);
    if (!tile) return;
    const newBoard = board.map(r => [...r]);
    newBoard[row][col] = '';
    set({
      board: newBoard,
      playerRack: [...playerRack, tile.letter],
      placedTiles: placedTiles.filter(t => !(t.row === row && t.col === col)),
    });
  },

  confirmWord: () => {
    const { placedTiles, playerScore, bag } = get();
    let score = 0;
    let wordMultiplier = 1;
    placedTiles.forEach(t => {
      let letterScore = t.points;
      const bonus = getBonusType(t.row, t.col);
      if (bonus === 'DL') letterScore *= 2;
      if (bonus === 'TL') letterScore *= 3;
      if (bonus === 'DW') wordMultiplier *= 2;
      if (bonus === 'TW') wordMultiplier *= 3;
      score += letterScore;
    });
    score *= wordMultiplier;
    if (placedTiles.length === 7) score += 50; // Scrabble bonus

    const drawn = bag.splice(0, Math.min(placedTiles.length, bag.length));
    set(s => ({
      playerScore: playerScore + score,
      placedTiles: [],
      playerRack: [...s.playerRack, ...drawn],
      bag,
      playerTurn: false,
      consecutivePasses: 0,
      moveHistory: [...s.moveHistory, `Vous: +${score} pts`],
    }));
    return score;
  },

  skipTurn: () => {
    // When passing, exchange all rack tiles for new ones
    const { bag, playerRack } = get();
    const newBag = [...bag, ...playerRack];
    // Shuffle
    for (let i = newBag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newBag[i], newBag[j]] = [newBag[j], newBag[i]];
    }
    const newRack = newBag.splice(0, Math.min(7, newBag.length));
    set(s => ({
      playerRack: newRack,
      bag: newBag,
      playerTurn: false,
      consecutivePasses: s.consecutivePasses + 1,
      moveHistory: [...s.moveHistory, 'Vous: tour passé (lettres échangées)'],
    }));
  },

  exchangeTile: (index) => {
    const { playerRack, bag, playerScore } = get();
    if (bag.length === 0) return;
    const newRack = [...playerRack];
    const removed = newRack.splice(index, 1)[0];
    const newBag = [...bag];
    newBag.push(removed);
    // Shuffle bag
    for (let i = newBag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newBag[i], newBag[j]] = [newBag[j], newBag[i]];
    }
    const drawn = newBag.splice(0, 1);
    set({
      playerRack: [...newRack, ...drawn],
      bag: newBag,
      playerScore: Math.max(0, playerScore - 1),
      playerTurn: false,
      moveHistory: [...get().moveHistory, 'Vous: échange lettre (-1pt)'],
    });
  },

  exchangeAllTiles: () => {
    const { bag, playerRack } = get();
    if (bag.length === 0) return;
    const newBag = [...bag, ...playerRack];
    for (let i = newBag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newBag[i], newBag[j]] = [newBag[j], newBag[i]];
    }
    const newRack = newBag.splice(0, Math.min(7, newBag.length));
    set({
      playerRack: newRack,
      bag: newBag,
    });
  },

  aiPlay: () => {
    const state = get();
    const { board, opponentRack, bag, difficulty, opponentScore } = state;

    // Determine max word length based on difficulty
    const maxLen = difficulty === 'simple' ? 3 : difficulty === 'normal' ? 4 : difficulty === 'difficile' ? 5 : difficulty === 'dur' ? 6 : 7;
    const minLen = difficulty === 'simple' ? 2 : 2;

    // Find a word the AI can spell with its rack
    let bestWord = '';
    let bestScore = 0;

    const rackLetters = [...opponentRack];

    for (let len = maxLen; len >= minLen; len--) {
      const candidates = AI_WORDS[len] || [];
      for (const word of candidates) {
        const tempRack = [...rackLetters];
        let canSpell = true;
        for (const ch of word) {
          const idx = tempRack.indexOf(ch);
          if (idx !== -1) {
            tempRack.splice(idx, 1);
          } else {
            // Check for blank tile
            const blankIdx = tempRack.indexOf('?');
            if (blankIdx !== -1) {
              tempRack.splice(blankIdx, 1);
            } else {
              canSpell = false;
              break;
            }
          }
        }
        if (canSpell) {
          let wordScore = 0;
          for (const ch of word) wordScore += (LETTER_VALUES[ch] || 0);
          if (wordScore > bestScore) {
            bestScore = wordScore;
            bestWord = word;
          }
        }
      }
      if (bestWord) break;
    }

    // If AI can't find a word, pick a short fallback
    if (!bestWord) {
      bestWord = '';
      bestScore = 0;
    }

    // Find a valid position on the board to place the word
    const placedOnBoard: { letter: string; row: number; col: number }[] = [];

    if (bestWord) {
      // Strategy: try to place near existing tiles, or at center if board is empty
      let startRow = -1;
      let startCol = -1;
      const horizontal = Math.random() > 0.5;

      // Check if board is empty
      const boardEmpty = board.every(row => row.every(cell => cell === ''));

      if (boardEmpty) {
        // Place through center
        startRow = 7;
        startCol = Math.max(0, 7 - Math.floor(bestWord.length / 2));
      } else {
        // Find a cell adjacent to existing tiles
        const attempts: [number, number][] = [];
        for (let r = 0; r < 15; r++) {
          for (let c = 0; c < 15; c++) {
            if (board[r][c]) {
              // Check neighboring empty cells
              const neighbors: [number, number][] = [[r-1,c],[r+1,c],[r,c-1],[r,c+1]];
              for (const [nr, nc] of neighbors) {
                if (nr >= 0 && nr < 15 && nc >= 0 && nc < 15 && !board[nr][nc]) {
                  attempts.push([nr, nc]);
                }
              }
            }
          }
        }
        if (attempts.length > 0) {
          const pick = attempts[Math.floor(Math.random() * attempts.length)];
          startRow = pick[0];
          startCol = pick[1];
        } else {
          startRow = Math.floor(Math.random() * 10);
          startCol = Math.floor(Math.random() * 10);
        }
      }

      // Place the word, ensuring it fits
      const newBoard = board.map(r => [...r]);
      const usedFromRack: number[] = [];
      const newOpponentRack = [...opponentRack];
      let wordMultiplier = 1;
      let totalLetterScore = 0;

      for (let i = 0; i < bestWord.length; i++) {
        const r = horizontal ? startRow : Math.min(14, startRow + i);
        const c = horizontal ? Math.min(14, startCol + i) : startCol;

        if (r < 15 && c < 15 && !newBoard[r][c]) {
          const letter = bestWord[i];
          newBoard[r][c] = letter;
          placedOnBoard.push({ letter, row: r, col: c });

          // Remove from opponent rack
          const rackIdx = newOpponentRack.indexOf(letter);
          if (rackIdx !== -1) {
            newOpponentRack.splice(rackIdx, 1);
            usedFromRack.push(rackIdx);
          } else {
            const blankIdx = newOpponentRack.indexOf('?');
            if (blankIdx !== -1) newOpponentRack.splice(blankIdx, 1);
          }

          // Calculate score with bonuses
          let ls = LETTER_VALUES[letter] || 0;
          const bonus = getBonusType(r, c);
          if (bonus === 'DL') ls *= 2;
          if (bonus === 'TL') ls *= 3;
          if (bonus === 'DW') wordMultiplier *= 2;
          if (bonus === 'TW') wordMultiplier *= 3;
          totalLetterScore += ls;
        }
      }

      bestScore = totalLetterScore * wordMultiplier;
      if (placedOnBoard.length === 7) bestScore += 50; // Scrabble bonus!

      // Refill opponent rack from bag
      const newBag = [...bag];
      const drawn = newBag.splice(0, Math.min(placedOnBoard.length, newBag.length));

      set({
        board: newBoard,
        opponentRack: [...newOpponentRack, ...drawn],
        bag: newBag,
        opponentScore: opponentScore + bestScore,
        playerTurn: true,
        lastAiWord: bestWord,
        consecutivePasses: 0,
        moveHistory: [...state.moveHistory, `IA: "${bestWord}" +${bestScore} pts`],
      });
    } else {
      // AI passes — exchange its tiles
      const newBag = [...bag, ...opponentRack];
      for (let i = newBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [newBag[i], newBag[j]] = [newBag[j], newBag[i]];
      }
      const newRack = newBag.splice(0, Math.min(7, newBag.length));
      set(s => ({
        opponentRack: newRack,
        bag: newBag,
        playerTurn: true,
        lastAiWord: '',
        consecutivePasses: s.consecutivePasses + 1,
        moveHistory: [...s.moveHistory, 'IA: passe (lettres échangées)'],
      }));
    }

    return { word: bestWord, score: bestScore, tiles: placedOnBoard };
  },

  abandonGame: () => set({ status: 'abandoned' }),
  resetGame: () => set({
    board: Array(15).fill(null).map(() => Array(15).fill('')),
    playerRack: [],
    opponentRack: [],
    bag: [],
    playerScore: 0,
    opponentScore: 0,
    playerTurn: true,
    status: 'idle',
    placedTiles: [],
    moveHistory: [],
    lastAiWord: '',
    consecutivePasses: 0,
  }),
}));

export function getBonusType(row: number, col: number): string {
  const twPositions = [[0,0],[0,7],[0,14],[7,0],[7,14],[14,0],[14,7],[14,14]];
  if (twPositions.some(([r,c]) => r === row && c === col)) return 'TW';

  const dwPositions = [[1,1],[2,2],[3,3],[4,4],[1,13],[2,12],[3,11],[4,10],
    [13,1],[12,2],[11,3],[10,4],[13,13],[12,12],[11,11],[10,10],[7,7]];
  if (dwPositions.some(([r,c]) => r === row && c === col)) return 'DW';

  const tlPositions = [[1,5],[1,9],[5,1],[5,5],[5,9],[5,13],
    [9,1],[9,5],[9,9],[9,13],[13,5],[13,9]];
  if (tlPositions.some(([r,c]) => r === row && c === col)) return 'TL';

  const dlPositions = [[0,3],[0,11],[2,6],[2,8],[3,0],[3,7],[3,14],
    [6,2],[6,6],[6,8],[6,12],[7,3],[7,11],
    [8,2],[8,6],[8,8],[8,12],[11,0],[11,7],[11,14],
    [12,6],[12,8],[14,3],[14,11]];
  if (dlPositions.some(([r,c]) => r === row && c === col)) return 'DL';

  return '';
}
