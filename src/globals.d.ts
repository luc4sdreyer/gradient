// Globals the page defines or receives. Shared by the page and the Playwright checks.
import type * as Core from './core.ts';
import type { State } from './core.ts';

declare global {
  interface Window {
    /** playtest and test handle: the rules and the live state */
    gradient: { core: typeof Core; state: State };
    /** hooks provided when the page runs as a claude.ai artifact */
    claude?: {
      hot?: {
        data?: unknown;
        ready?: (start: (data: unknown) => void) => void;
        snapshot?: (get: () => unknown) => void;
      };
    };
  }
}
