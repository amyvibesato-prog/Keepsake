import { screen } from 'electron';
import fs from 'fs';
import path from 'path';

export interface WindowState {
  x?: number;
  y?: number;
  width: number;
  height: number;
  isMaximized: boolean;
}

const DEFAULT_STATE: WindowState = {
  width: 1320,
  height: 860,
  isMaximized: false,
};

function isVisibleOnAnyDisplay(x: number, y: number, width: number, height: number): boolean {
  const displays = screen.getAllDisplays();
  return displays.some((display) => {
    const area = display.workArea;
    const overlapX = Math.max(0, Math.min(x + width, area.x + area.width) - Math.max(x, area.x));
    const overlapY = Math.max(0, Math.min(y + height, area.y + area.height) - Math.max(y, area.y));
    return overlapX >= 100 && overlapY >= 80;
  });
}

export function loadWindowState(userDataDir: string): WindowState {
  const filePath = path.join(userDataDir, 'window-state.json');
  try {
    if (!fs.existsSync(filePath)) return { ...DEFAULT_STATE };
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Partial<WindowState>;
    const width = typeof raw.width === 'number' && raw.width >= 800 ? raw.width : DEFAULT_STATE.width;
    const height = typeof raw.height === 'number' && raw.height >= 600 ? raw.height : DEFAULT_STATE.height;
    const isMaximized = Boolean(raw.isMaximized);

    if (typeof raw.x === 'number' && typeof raw.y === 'number') {
      if (isVisibleOnAnyDisplay(raw.x, raw.y, width, height)) {
        return { x: raw.x, y: raw.y, width, height, isMaximized };
      }
    }
    return { width, height, isMaximized };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveWindowState(userDataDir: string, state: WindowState): void {
  const filePath = path.join(userDataDir, 'window-state.json');
  try {
    fs.mkdirSync(userDataDir, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(state, null, 2), 'utf-8');
  } catch {
    // Ignore write errors
  }
}
