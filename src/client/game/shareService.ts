import type { Difficulty } from './circuitTypes';

export interface ShareParams {
  sector: string;
  dateKey: string;
  difficulty: Difficulty;
  movesUsed: number;
  moveLimit: number;
  solutionMoves?: number | undefined;
  poweredReceivers: number;
  totalReceivers: number;
  currentStreak?: number | undefined;
}

/**
 * Formats a clean, spoiler-free system diagnostic report for sharing.
 */
export function generateShareText(params: ShareParams): string {
  const cleanSector = params.sector.replace(/^SECTOR\s*\/\/\s*/i, '');

  let efficiencySuffix = '';
  if (params.solutionMoves && params.solutionMoves > 0) {
    if (params.movesUsed <= params.solutionMoves) {
      efficiencySuffix = ' (OPTIMAL)';
    } else {
      const diff = params.movesUsed - params.solutionMoves;
      efficiencySuffix = ` (+${diff})`;
    }
  }

  const streakLine =
    params.currentStreak && params.currentStreak > 1
      ? `STREAK: ${params.currentStreak} DAYS\n`
      : '';

  return (
    `PATCHWORK // DAILY REPAIR\n\n` +
    `SECTOR: ${cleanSector}\n` +
    `DATE: ${params.dateKey}\n` +
    `DIFFICULTY: ${params.difficulty}\n` +
    `MOVES: ${params.movesUsed}${efficiencySuffix}\n` +
    `RECEIVERS: ${params.poweredReceivers}/${params.totalReceivers}\n` +
    streakLine +
    `STATUS: SIGNAL RESTORED\n\n` +
    `Restore the signal. One connection at a time.`
  );
}

/**
 * Safely copies text to clipboard with legacy fallback for restrictive iframes.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to textarea fallback
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-9999px';
      textArea.style.top = '0';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      const successful = document.execCommand('copy');
      document.body.removeChild(textArea);
      return successful;
    } catch {
      return false;
    }
  }

  return false;
}

export interface ShareResultOutcome {
  success: boolean;
  method: 'share' | 'clipboard' | 'none';
  error?: string;
}

/**
 * Attempts native Web Share API first; falls back cleanly to clipboard copy.
 */
export async function shareOrCopyResult(params: ShareParams): Promise<ShareResultOutcome> {
  const text = generateShareText(params);

  // 1. Try Native Web Share
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: 'PATCHWORK Daily Repair',
        text,
      });
      return { success: true, method: 'share' };
    } catch (err) {
      // If user cancelled, don't fallback to clipboard
      if (err instanceof Error && err.name === 'AbortError') {
        return { success: false, method: 'none', error: 'Share cancelled' };
      }
      // Other error -> attempt clipboard fallback
    }
  }

  // 2. Clipboard Fallback
  const copied = await copyToClipboard(text);
  if (copied) {
    return { success: true, method: 'clipboard' };
  }

  return { success: false, method: 'none', error: 'Sharing unavailable' };
}
