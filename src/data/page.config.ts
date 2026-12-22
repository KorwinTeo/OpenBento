import type { PageConfig } from '../sdk';
import rawConfig from './page.data.json';

/**
 * Typed page configuration backed by `src/data/page.data.json`.
 * In local dev mode, changes saved from the Edit Dock write directly back to that JSON file.
 */
export const pageConfig = rawConfig as unknown as PageConfig;
