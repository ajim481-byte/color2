
import React, { useState, useEffect, useCallback } from 'react';
import { Color, BlockType, Block, Position, Mission, GameState } from './types';
import { GRID_SIZE, MAX_HEARTS, HEART_REFILL_TIME, COLOR_CLASSES, COLOR_EMOJI, STAGE_CONFIGS } from './constants';
import { getFairyTip } from './services/geminiService';

const App: React.FC = () => {
  const [grid, setGrid] = useState<(Block | null)[][]>([]);
  const [gameState, setGameState] = useState<GameState>({
    score: 0, moves: 15, hearts: MAX_HEARTS, lastHeartTime: Date.now(),
    stage: 1, isGameOver: false, isStageClear: false, missions: []
  });
  const [selected, setSelected] = useState<Position | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [fairyTip, setFairyTip] = useState<string>("보석을 3개 이상 맞춰보세요! ✨");
  const [shake, setShake] = useState(false);

  const createBlock = (color: Color, type: BlockType = BlockType.NORMAL): Block => ({
    id: Math.random().toString(36).substr(2, 9),
    color, type, durability: type === BlockType.WOOD ? 2 : 1
  });

  const generateInitialGrid = useCallback((stage: number) => {
    const config = STAGE_CONFIGS[stage] || STAGE_CONFIGS[3];
    const newGrid: (Block | null)[][] = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      newGrid[r] = [];
      for (let c = 0; c < GRID_SIZE; c++) {
        let color: Color;
        do {
          color = config.colors[Math.floor(Math.random() * config.colors.length)];
        } while (
          (r >= 2 && newGrid[r-1][c]?.color === color && newGrid[r-2][c]?.color === color) ||
          (c >= 2 && newGrid[r][c-1]?.color === color && newGrid[r][c-2]?.color === color)
        );
        newGrid[r][c] = createBlock(color);
      }
    }
    // Place obstacles
    config.obstacles.forEach(obs => {
      for (let i = 0; i < obs.count; i++) {
        const r = Math.floor(Math.random() * (GRID_SIZE - 2)) + 1;
        const c = Math.floor(Math.random() * (GRID_SIZE - 2)) + 1;
        newGrid[r][c] = createBlock(obs.type === BlockType.WOOD ? Color.NONE : Color.BLUE, obs.type);
      }
    });
    return newGrid;
  }, []);

  const initStage = useCallback((stage: number) => {
    const config = STAGE_CONFIGS[stage] || STAGE_CONFIGS[3];
    const missions: Mission[] = [{
      id: 'm1', description: `${COLOR_EMOJI[config.colors[0]]} ${config.colors[0]} 15개 제거`,
      targetCount: 15, currentCount: 0, type: 'color', targetValue: config.colors[0], completed: false
    }];
    setGrid(generateInitialGrid(stage));
    setGameState(prev => ({ ...prev, score: 0, moves: config.moves, stage, isGameOver: false, isStageClear: false, missions }));
    setFairyTip(`스테이지 ${stage}! 행운을 빌어요! 🧚`);
  }, [generateInitialGrid]);

  useEffect(() => { initStage(1); }, [initStage]);

  const checkMatches = (currentGrid: (Block | null)[][]) => {
    const matchedCoords = new Set<string>();
    const specialCreations: {r: number, c: number, type: BlockType, color: Color}[] = [];

    // Horizontal
    for (let r = 0; r < GRID_SIZE; r++) {
      let count = 1;
      for (let c = 1; c < GRID_SIZE; c++) {
        if (currentGrid[r][c] && currentGrid[r][c-1] && currentGrid[r][c].color !== Color.NONE &&
            currentGrid[r][c].color === currentGrid[r][c-1].color) {
          count++;
        } else {
          if (count >= 3) {
            for (let i = 1; i <= count; i++) matchedCoords.add(`${r},${c-i}`);
            if (count === 4) specialCreations.push({r, c: c-2, type: BlockType.LINE_BOMB_H, color: currentGrid[r][c-1]!.color});
            if (count >= 5) specialCreations.push({r, c: c-3, type: BlockType.RAINBOW, color: Color.RAINBOW});
          }
          count = 1;
        }
      }
      if (count >= 3) {
        for (let i = 1; i <= count; i++) matchedCoords.add(`${r},${GRID_SIZE-i}`);
        if (count === 4) specialCreations.push({r, c: GRID_SIZE-2, type: BlockType.LINE_BOMB_H, color: currentGrid[r][GRID_SIZE-1]!.color});
      }
    }

    // Vertical
    for (let c = 0; c < GRID_SIZE; c++) {
      let count = 1;
      for (let r = 1; r < GRID_SIZE; r++) {
        if (currentGrid[r][c] && currentGrid[r-1][c] && currentGrid[r][c].color !== Color.NONE &&
            currentGrid[r][c].color === currentGrid[r-1][c].color) {
          count++;
        } else {
          if (count >= 3) {
            for (let i = 1; i <= count; i++) matchedCoords.add(`${r-i},${c}`);
            if (count === 4) specialCreations.push({r: r-2, c, type: BlockType.LINE_BOMB_V, color: currentGrid[r-1][c]!.color});
          }
          count = 1;
        }
      }
      if (count >= 3) {
        for (let i = 1; i <= count; i++) matchedCoords.add(`${GRID_SIZE-i},${c}`);
        if (count === 4) specialCreations.push({r: GRID_SIZE-2, c, type: BlockType.LINE_BOMB_V, color: currentGrid[GRID_SIZE-1][c]!.color});
      }
    }

    return { coords: Array.from(matchedCoords).map(s => { const [r,c] = s.split(',').map(Number); return {r,c}; }), specialCreations };
  };

  const processMatches = async (initialGrid: (Block | null)[][]) => {
    setIsProcessing(true);
    let currentGrid = initialGrid.map(row => [...row]);
    let hasChanged = true;
    let combo = 0;

    while (hasChanged) {
      const { coords, specialCreations } = checkMatches(currentGrid);
      if (coords.length === 0) { hasChanged = false; break; }

      combo++;
      if (combo > 2) { setShake(true); setTimeout(() => setShake(false), 200); }

      const colorCounts: Record<string, number> = {};
      coords.forEach(({r, c}) => {
        const b = currentGrid[r][c];
        if (b) {
          colorCounts[b.color] = (colorCounts[b.color] || 0) + 1;
          // Handle Obstacles around
          const neighbors = [{r:r+1, c},{r:r-1, c},{r, c:c+1},{r, c:c-1}];
          neighbors.forEach(n => {
            if (n.r>=0 && n.r<GRID_SIZE && n.c>=0 && n.c<GRID_SIZE) {
              const nb = currentGrid[n.r][n.c];
              if (nb && (nb.type === BlockType.WOOD || nb.type === BlockType.ICE)) {
                nb.durability--;
                if (nb.durability <= 0) currentGrid[n.r][n.c] = null;
              }
            }
          });
          currentGrid[r][c] = null;
        }
      });

      // Place Specials
      specialCreations.forEach(spec => {
        currentGrid[spec.r][spec.c] = createBlock(spec.color, spec.type);
      });

      setGameState(prev => ({
        ...prev, score: prev.score + (coords.length * 10 * combo),
        missions: prev.missions.map(m => {
          if (m.type === 'color' && colorCounts[m.targetValue as Color]) {
            const nextCount = Math.min(m.targetCount, m.currentCount + colorCounts[m.targetValue as Color]);
            return { ...m, currentCount: nextCount, completed: nextCount >= m.targetCount };
          }
          return m;
        })
      }));

      setGrid([...currentGrid.map(r => [...r])]);
      await new Promise(res => setTimeout(res, 350));

      // Gravity
      for (let c = 0; c < GRID_SIZE; c++) {
        let empty = GRID_SIZE - 1;
        for (let r = GRID_SIZE - 1; r >= 0; r--) {
          if (currentGrid[r][c] !== null && currentGrid[r][c]?.type !== BlockType.ICE) {
            const temp = currentGrid[r][c];
            currentGrid[r][c] = null;
            currentGrid[empty][c] = temp;
            empty--;
          } else if (currentGrid[r][c]?.type === BlockType.ICE) {
            empty = r - 1;
          }
        }
        const colors = STAGE_CONFIGS[gameState.stage]?.colors || [Color.RED, Color.BLUE, Color.YELLOW];
        for (let r = empty; r >= 0; r--) {
          if (currentGrid[r][c] === null) {
            currentGrid[r][c] = createBlock(colors[Math.floor(Math.random() * colors.length)]);
          }
        }
      }
      setGrid([...currentGrid.map(r => [...r])]);
      await new Promise(res => setTimeout(res, 300));
    }

    setIsProcessing(false);
    return combo > 0;
  };

  const handleBlockClick = async (r: number, c: number) => {
    if (isProcessing || gameState.isGameOver || gameState.isStageClear || gameState.hearts <= 0) return;
    const block = grid[r][c];
    if (!block || block.type === BlockType.ICE) return;

    if (!selected) {
      setSelected({ r, c });
    } else {
      const dr = Math.abs(selected.r - r), dc = Math.abs(selected.c - c);
      if ((dr === 1 && dc === 0) || (dr === 0 && dc === 1)) {
        const nextGrid = grid.map(row => [...row]);
        const temp = nextGrid[r][c];
        nextGrid[r][c] = nextGrid[selected.r][selected.c];
        nextGrid[selected.r][selected.c] = temp;

        // Visual swap
        setGrid(nextGrid);
        await new Promise(res => setTimeout(res, 200));

        const matched = await processMatches(nextGrid);
        if (matched) {
          setGameState(prev => ({ ...prev, moves: prev.moves - 1 }));
          if (Math.random() > 0.7) getFairyTip(gameState.score, gameState.moves).then(setFairyTip);
        } else {
          // Swap back
          setGrid(grid.map(row => [...row]));
          setFairyTip("매치가 없어요! 다른 보석을 찾아보세요. 🧚");
        }
      }
      setSelected(null);
    }
  };

  useEffect(() => {
    if (gameState.isStageClear || gameState.isGameOver) return;
    const clear = gameState.missions.every(m => m.completed);
    if (clear && gameState.missions.length > 0) {
      setGameState(prev => ({ ...prev, isStageClear: true }));
    } else if (gameState.moves <= 0 && !isProcessing) {
      setGameState(prev => ({ ...prev, isGameOver: true, hearts: Math.max(0, prev.hearts - 1) }));
    }
  }, [gameState.missions, gameState.moves, isProcessing]);

  return (
    <div className={`flex flex-col items-center justify-center min-h-screen p-4 bg-sky-50 transition-transform ${shake ? 'shaking' : ''}`}>
      <div className="w-full max-w-md bg-white rounded-[2rem] shadow-2xl p-6 border-4 border-indigo-100 mb-4">
        <div className="flex justify-between items-center mb-4">
          <div className="bg-red-50 px-3 py-1 rounded-full border border-red-200">
            <span className="text-xl">❤️ {gameState.hearts}</span>
          </div>
          <div className="text-center">
            <div className="text-xs text-indigo-400 font-bold tracking-widest uppercase">Stage {gameState.stage}</div>
            <div className="text-3xl font-black text-indigo-700">SCORE {gameState.score}</div>
          </div>
          <div className="bg-yellow-50 px-3 py-1 rounded-full border border-yellow-200 text-center min-w-[70px]">
            <div className="text-[10px] text-yellow-700 font-bold">MOVES</div>
            <div className="text-xl font-bold text-yellow-600">{gameState.moves}</div>
          </div>
        </div>

        <div className="bg-indigo-50 p-3 rounded-2xl mb-4 text-sm text-indigo-800 flex items-center space-x-3 shadow-inner">
          <span className="text-2xl jelly-bounce">🧚</span>
          <p className="font-medium">{fairyTip}</p>
        </div>

        <div className="flex gap-2">
          {gameState.missions.map(m => (
            <div key={m.id} className={`flex-1 px-3 py-2 rounded-xl border-2 transition-all ${m.completed ? 'bg-green-50 border-green-400' : 'bg-white border-gray-100'}`}>
              <div className="text-[10px] font-bold text-gray-400">{m.description.split(' ')[0]} 수집</div>
              <div className="flex justify-between items-center">
                <span className="text-lg">{m.completed ? '✅' : '🎯'}</span>
                <span className={`text-lg font-bold ${m.completed ? 'text-green-600' : 'text-gray-700'}`}>{m.currentCount}/{m.targetCount}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="relative bg-white/80 p-3 rounded-[2.5rem] shadow-2xl border-[10px] border-indigo-200 backdrop-blur-sm">
        <div className="grid grid-cols-7 gap-1.5">
          {grid.map((row, r) => row.map((block, c) => (
            <div key={block?.id || `${r}-${c}`} onClick={() => handleBlockClick(r, c)}
              className={`w-11 h-11 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center cursor-pointer transition-all duration-300 transform 
                ${selected?.r === r && selected?.c === c ? 'scale-110 ring-4 ring-yellow-400 z-10 shadow-lg' : 'hover:scale-105'}
                ${block ? COLOR_CLASSES[block.color] : 'bg-gray-200/50'} relative group`}>
              {block && (
                <>
                  <span className="text-2xl sm:text-3xl select-none jelly-bounce gem-shine z-1">
                    {COLOR_EMOJI[block.type === BlockType.NORMAL ? block.color : block.type]}
                  </span>
                  {block.type === BlockType.WOOD && block.durability > 1 && <span className="absolute inset-0 bg-black/20 rounded-2xl flex items-center justify-center font-bold text-white text-xs">2</span>}
                  {block.type === BlockType.ICE && <div className="absolute inset-0 border-4 border-white/50 rounded-2xl animate-pulse" />}
                </>
              )}
            </div>
          )))}
        </div>

        {(gameState.isGameOver || gameState.isStageClear) && (
          <div className="absolute inset-0 bg-indigo-900/80 rounded-[2rem] flex flex-col items-center justify-center text-white p-8 animate-fadeIn z-50 text-center">
            <div className="text-6xl mb-4">{gameState.isStageClear ? '🎉' : '🌙'}</div>
            <h2 className="text-4xl font-black mb-2 uppercase tracking-tighter">{gameState.isStageClear ? 'Magic Clear!' : 'Game Over'}</h2>
            <p className="mb-8 font-medium text-indigo-100">{gameState.isStageClear ? '숲의 마법이 당신을 축복합니다.' : '다시 도전하면 할 수 있을 거예요.'}</p>
            <button onClick={gameState.isStageClear ? () => initStage(gameState.stage+1) : () => initStage(gameState.stage)}
              className="bg-yellow-400 hover:bg-yellow-300 text-yellow-900 px-10 py-4 rounded-full font-black text-xl transition-all shadow-xl active:scale-95">
              {gameState.isStageClear ? 'Next Adventure' : 'Retry (❤️ -1)'}
            </button>
          </div>
        )}
      </div>

      <div className="mt-8 flex gap-4 text-[10px] font-bold text-indigo-400 uppercase tracking-widest">
        <div className="flex items-center gap-1"><span>↔️</span> 4 Match = Line Bomb</div>
        <div className="flex items-center gap-1"><span>🌈</span> 5 Match = Magic Gem</div>
      </div>
    </div>
  );
};

export default App;
