import type { FetchJson } from './fetch-json.ts';
import type { Settings } from './settings.ts';

export type CommandContext = { root: string; settings: Settings; today: Date; fetchJson: FetchJson };
