
export enum Color {
  RED = 'RED',
  BLUE = 'BLUE',
  YELLOW = 'YELLOW',
  GREEN = 'GREEN',
  PURPLE = 'PURPLE',
  RAINBOW = 'RAINBOW',
  NONE = 'NONE' // For obstacles
}

export enum BlockType {
  NORMAL = 'NORMAL',
  LINE_BOMB_H = 'LINE_BOMB_H',
  LINE_BOMB_V = 'LINE_BOMB_V',
  RAINBOW = 'RAINBOW',
  WOOD = 'WOOD', // Obstacle: takes 2 hits
  ICE = 'ICE'    // Obstacle: blocks movement, takes 1 hit
}

export interface Block {
  id: string;
  color: Color;
  type: BlockType;
  durability: number;
}

export interface Position {
  r: number;
  c: number;
}

export interface Mission {
  id: string;
  description: string;
  targetCount: number;
  currentCount: number;
  type: 'color' | 'combo' | 'special';
  targetValue?: Color | BlockType;
  completed: boolean;
}

export interface GameState {
  score: number;
  moves: number;
  hearts: number;
  lastHeartTime: number;
  stage: number;
  isGameOver: boolean;
  isStageClear: boolean;
  missions: Mission[];
}
