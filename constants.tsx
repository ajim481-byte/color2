
import { Color, BlockType } from './types';

export const GRID_SIZE = 7;
export const MAX_HEARTS = 5;
export const HEART_REFILL_TIME = 30 * 60 * 1000;

export const COLOR_CLASSES: Record<Color, string> = {
  [Color.RED]: 'bg-red-500 shadow-[inset_-4px_-4px_0px_rgba(0,0,0,0.2)]',
  [Color.BLUE]: 'bg-blue-500 shadow-[inset_-4px_-4px_0px_rgba(0,0,0,0.2)]',
  [Color.YELLOW]: 'bg-yellow-400 shadow-[inset_-4px_-4px_0px_rgba(0,0,0,0.2)]',
  [Color.GREEN]: 'bg-green-500 shadow-[inset_-4px_-4px_0px_rgba(0,0,0,0.2)]',
  [Color.PURPLE]: 'bg-purple-500 shadow-[inset_-4px_-4px_0px_rgba(0,0,0,0.2)]',
  [Color.RAINBOW]: 'bg-gradient-to-br from-red-400 via-yellow-300 to-purple-600 animate-pulse',
  [Color.NONE]: 'bg-amber-800' // Wood style
};

export const COLOR_EMOJI: Record<string, string> = {
  [Color.RED]: '🍎',
  [Color.BLUE]: '💧',
  [Color.YELLOW]: '☀️',
  [Color.GREEN]: '🌳',
  [Color.PURPLE]: '🔮',
  [Color.RAINBOW]: '🌈',
  [BlockType.WOOD]: '🪵',
  [BlockType.ICE]: '❄️',
  [BlockType.LINE_BOMB_H]: '↔️',
  [BlockType.LINE_BOMB_V]: '↕️'
};

export const STAGE_CONFIGS: Record<number, { colors: Color[], moves: number, obstacles: {type: BlockType, count: number}[] }> = {
  1: { colors: [Color.RED, Color.BLUE, Color.YELLOW], moves: 15, obstacles: [] },
  2: { colors: [Color.RED, Color.BLUE, Color.YELLOW, Color.GREEN], moves: 20, obstacles: [] },
  3: { colors: [Color.RED, Color.BLUE, Color.YELLOW, Color.GREEN, Color.PURPLE], moves: 25, obstacles: [] },
  5: { colors: [Color.RED, Color.BLUE, Color.YELLOW, Color.GREEN], moves: 18, obstacles: [{type: BlockType.WOOD, count: 4}] },
  10: { colors: [Color.RED, Color.BLUE, Color.YELLOW, Color.GREEN, Color.PURPLE], moves: 15, obstacles: [{type: BlockType.ICE, count: 6}] },
};
