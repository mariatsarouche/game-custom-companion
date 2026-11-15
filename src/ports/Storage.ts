/**
 * Persistence port. The interface lives in src/core/types.ts so that core
 * code can use it; this file re-exports it for adapters and composition roots.
 */
export type { Storage } from '../core/types';
