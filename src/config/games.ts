import gamesData from './games.json';
import type { GameConfig } from '../types';

export const GAMES: GameConfig[] = gamesData as GameConfig[];

export function getGameById(id: string): GameConfig | undefined {
  return GAMES.find((game) => game.id === id);
}

export function getCategoryLabel(game: GameConfig, category: string): string {
  return game.categories?.[category] ?? category;
}
