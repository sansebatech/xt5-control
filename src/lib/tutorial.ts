export const TUTORIAL_DONE_KEY = 'xt5.tutorialDone.v1';

export function loadTutorialDone(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(TUTORIAL_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markTutorialDone(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(TUTORIAL_DONE_KEY, '1');
  } catch {
    // ignorar
  }
}

export function resetTutorialDone(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(TUTORIAL_DONE_KEY);
  } catch {
    // ignorar
  }
}
