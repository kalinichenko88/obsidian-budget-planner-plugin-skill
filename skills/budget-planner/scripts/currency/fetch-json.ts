import type { FetchJson } from '../models/fetch-json.ts';

export const fetchJson: FetchJson = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });

  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }

  const data: unknown = await response.json();

  return data;
};
