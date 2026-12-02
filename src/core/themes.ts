import { z } from 'zod';
import type { Tier } from './types';

export type PoolName = 'tier1' | 'tier2' | 'tier0' | 'welcomeBack'; // only tier1 and tier2 required

export interface TierLook {
  background: string | null;
  accent: string;
  sound: string | null;
}

export interface CharacterPack {
  id: string;
  name: string;
  setting: string;
  tone: string;
  accessory: string | null;
  room: string | null;
  pattern: string | null;
  /** The card rim colour (#rrggbb). Absent: the tier-0 accent is used. */
  rim?: string;
  /** Resolved URL of the static page backdrop (.webp). Absent: no backdrop layer. */
  backdrop?: string;
  /** Two in-page notes, no placeholders: the first open of the day and the first session after a full break. */
  welcome?: { firstOpen: string; afterBreak: string };
  tiers: Record<Tier, TierLook>; // asset fields are resolved URLs
  lines: Partial<Record<PoolName, readonly string[]>>;
}

export interface ModifierPack {
  id: string;
  name: string;
  ceiling: 1 | 2;
}

export interface Presentation {
  tier: Tier;
  background: string | null;
  accent: string;
  sound: string | null;
  accessory: string | null;
  room: string | null;
  pattern: string | null;
}

export type PackWarningCode = 'INVALID_PACK' | 'DUPLICATE_PACK' | 'MISSING_ASSET';

export interface PackWarning {
  type: 'Warning';
  code: PackWarningCode;
  message: string;
}

export const DEFAULT_CHARACTER_ID = 'coven';
export const DEFAULT_MODIFIER_ID = 'intense';

const idSchema = z.string().regex(/^[a-z0-9-]+$/);

/** An asset path is relative to the pack folder: no leading slash, no "." or ".." segment. */
function isSafeAssetPath(path: string): boolean {
  if (path.startsWith('/')) return false;
  return !path.split('/').some((segment) => segment === '.' || segment === '..');
}

const assetPath = (extensions: RegExp) => z.string().regex(extensions).refine(isSafeAssetPath);

const accentSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const soundSchema = assetPath(/\.(mp3|ogg)$/);
const backgroundSchema = assetPath(/\.(svg|webp|png)$/);
const accessorySchema = assetPath(/\.svg$/);
const roomSchema = assetPath(/\.(svg|webp|png)$/);
const patternSchema = assetPath(/\.svg$/);
const rimSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const backdropSchema = assetPath(/\.webp$/);
const nonBlankSchema = z.string().refine((value) => value.trim().length > 0);

// Tier 0 may omit its sound; tiers 1 and 2 must have one.
const optionalSoundTierSchema = z.object({
  accent: accentSchema,
  sound: soundSchema.optional(),
  background: backgroundSchema.optional(),
});
const requiredSoundTierSchema = z.object({
  accent: accentSchema,
  sound: soundSchema,
  background: backgroundSchema.optional(),
});

const MAX_LINE_LENGTH = 90;
const MIN_POOL_SIZE = 5;
const ALLOWED_PLACEHOLDERS: readonly string[] = ['{game}', '{minutes}'];

/** First brace problem in a line, or null. Names the whole {...} group if there is one, else the stray brace. */
function findBadBrace(line: string): string | null {
  const groups = line.match(/\{[^{}]*\}/g) ?? [];
  for (const group of groups) {
    if (!ALLOWED_PLACEHOLDERS.includes(group)) return group;
  }
  const stray = line.replace(/\{[^{}]*\}/g, '').match(/[{}]/);
  return stray === null ? null : stray[0];
}

const lineSchema = z.string().superRefine((line, ctx) => {
  if (line.trim().length === 0) {
    ctx.addIssue({ code: 'custom', message: 'empty line' });
    return;
  }
  if (line.length > MAX_LINE_LENGTH) {
    ctx.addIssue({ code: 'custom', message: `longer than ${MAX_LINE_LENGTH} characters` });
    return;
  }
  const bad = findBadBrace(line);
  if (bad !== null) ctx.addIssue({ code: 'custom', message: `unknown placeholder "${bad}"` });
});

/** A welcome note: one non-blank line, at most 90 characters, no braces at all (no placeholders). */
const welcomeLineSchema = z.string().superRefine((line, ctx) => {
  if (line.trim().length === 0) ctx.addIssue({ code: 'custom', message: 'empty line' });
  else if (line.length > MAX_LINE_LENGTH) ctx.addIssue({ code: 'custom', message: `longer than ${MAX_LINE_LENGTH} characters` });
  else if (/[{}]/.test(line)) ctx.addIssue({ code: 'custom', message: 'placeholders are not allowed in a welcome note' });
});
const welcomeSchema = z.object({ firstOpen: welcomeLineSchema, afterBreak: welcomeLineSchema });

const poolSchema = z.array(lineSchema).min(MIN_POOL_SIZE);

export const characterPackSchema = z.object({
  id: idSchema,
  name: nonBlankSchema,
  setting: z.string().regex(/^[a-z0-9-]+$/),
  tone: nonBlankSchema,
  accessory: accessorySchema.optional(),
  room: roomSchema.optional(),
  pattern: patternSchema.optional(),
  rim: rimSchema.optional(),
  backdrop: backdropSchema.optional(),
  welcome: welcomeSchema.optional(),
  tiers: z.object({
    '0': optionalSoundTierSchema,
    '1': requiredSoundTierSchema,
    '2': requiredSoundTierSchema,
  }),
  lines: z.object({
    tier1: poolSchema,
    tier2: poolSchema,
    tier0: poolSchema.optional(),
    welcomeBack: poolSchema.optional(),
  }),
});

export const modifierPackSchema = z.object({
  id: idSchema,
  name: z.string(),
  ceiling: z.union([z.literal(1), z.literal(2)]),
});

export interface RawPack {
  dir: string; // like 'character/coven' or 'modifier/mild'
  data: unknown;
}

type ParsedCharacter = z.infer<typeof characterPackSchema>;
type ParsedTier = ParsedCharacter['tiers']['0'];

/** Replaces the asset paths of a parsed character by URLs. Reports the first asset key missing from the map. */
function buildCharacter(
  dir: string,
  parsed: ParsedCharacter,
  assets: ReadonlyMap<string, string>,
): { pack: CharacterPack } | { missing: string } {
  let missing: string | null = null;
  const url = (path: string | undefined): string | null => {
    if (path === undefined) return null;
    const key = `${dir}/${path}`;
    const found = assets.get(key);
    if (found === undefined) {
      missing ??= key;
      return null;
    }
    return found;
  };
  const look = (tier: ParsedTier): TierLook => ({
    background: url(tier.background),
    accent: tier.accent,
    sound: url(tier.sound),
  });
  const backdropUrl = url(parsed.backdrop);
  const backdropEntry = backdropUrl === null ? {} : { backdrop: backdropUrl };
  const pack: CharacterPack = {
    id: parsed.id,
    name: parsed.name,
    setting: parsed.setting,
    tone: parsed.tone,
    accessory: url(parsed.accessory),
    room: url(parsed.room),
    pattern: url(parsed.pattern),
    ...(parsed.rim === undefined ? {} : { rim: parsed.rim }),
    ...backdropEntry,
    ...(parsed.welcome === undefined ? {} : { welcome: parsed.welcome }),
    tiers: { 0: look(parsed.tiers['0']), 1: look(parsed.tiers['1']), 2: look(parsed.tiers['2']) },
    lines: {
      tier1: parsed.lines.tier1,
      tier2: parsed.lines.tier2,
      ...(parsed.lines.tier0 === undefined ? {} : { tier0: parsed.lines.tier0 }),
      ...(parsed.lines.welcomeBack === undefined ? {} : { welcomeBack: parsed.lines.welcomeBack }),
    },
  };
  return missing === null ? { pack } : { missing };
}

/** Path of a zod issue in the message style lines.tier1[3]. */
function formatPath(path: readonly PropertyKey[]): string {
  let out = '';
  for (const part of path) {
    if (typeof part === 'number') out += `[${part}]`;
    else out += out === '' ? String(part) : `.${String(part)}`;
  }
  return out;
}

function invalidPack(label: string, path: string, reason: string): PackWarning {
  return { type: 'Warning', code: 'INVALID_PACK', message: `${label}: ${path}: ${reason}` };
}

/** The pack id if the data has a non-empty string id, else the dir. */
function packLabel(dir: string, data: unknown): string {
  if (typeof data === 'object' && data !== null && 'id' in data) {
    const id = (data as { id: unknown }).id;
    if (typeof id === 'string' && id !== '') return id;
  }
  return dir;
}

/**
 * Turns raw pack files into packs. kind from the first dir segment, dir rules, schema parse
 * (INVALID_PACK), repeated id (DUPLICATE_PACK, first kept), then asset paths to URLs. A pack
 * with an asset missing from the map is skipped with MISSING_ASSET. Bad packs never stop the rest.
 */
export function loadPacks(
  raw: readonly RawPack[],
  assets: ReadonlyMap<string, string>,
): { characters: CharacterPack[]; modifiers: ModifierPack[]; warnings: PackWarning[] } {
  const characters: CharacterPack[] = [];
  const modifiers: ModifierPack[] = [];
  const warnings: PackWarning[] = [];
  const loadedIds = new Set<string>(); // ids are unique across both kinds
  for (const { dir, data } of raw) {
    const segments = dir.split('/');
    const kind = segments[0];
    const label = packLabel(dir, data);
    if (kind !== 'character' && kind !== 'modifier') {
      warnings.push(invalidPack(label, 'dir', `"${dir}" must start with character/ or modifier/`));
      continue;
    }
    const parsed = kind === 'character' ? characterPackSchema.safeParse(data) : modifierPackSchema.safeParse(data);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      warnings.push(invalidPack(label, formatPath(issue.path), issue.message));
      continue;
    }
    if (segments[segments.length - 1] !== parsed.data.id) {
      warnings.push(invalidPack(label, 'dir', `"${dir}" must end with the id "${parsed.data.id}"`));
      continue;
    }
    if (kind === 'modifier' && segments.length !== 2) {
      warnings.push(invalidPack(label, 'dir', `"${dir}" must be modifier/<id>`));
      continue;
    }
    const idKey = parsed.data.id;
    if (loadedIds.has(idKey)) {
      warnings.push({
        type: 'Warning',
        code: 'DUPLICATE_PACK',
        message: `${parsed.data.id}: duplicate id in "${dir}", the first pack is kept`,
      });
      continue;
    }
    if (kind === 'modifier') {
      modifiers.push(modifierPackSchema.parse(data));
    } else {
      const built = buildCharacter(dir, characterPackSchema.parse(data), assets);
      if ('missing' in built) {
        warnings.push({
          type: 'Warning',
          code: 'MISSING_ASSET',
          message: `${parsed.data.id}: missing asset "${built.missing}"`,
        });
        continue;
      }
      characters.push(built.pack);
    }
    loadedIds.add(idKey);
  }
  return { characters, modifiers, warnings };
}

function firstNamed<T extends { id: string }>(ids: readonly string[], packs: readonly T[]): T | undefined {
  for (const id of ids) {
    const found = packs.find((pack) => pack.id === id);
    if (found !== undefined) return found;
  }
  return undefined;
}

/**
 * Picks the active character and modifier from saved pack ids. The first id naming a pack of
 * each kind wins. A missing kind falls back to its default pack; null if that default is not loaded.
 */
export function resolveActive(
  ids: readonly string[],
  characters: readonly CharacterPack[],
  modifiers: readonly ModifierPack[],
): { character: CharacterPack | null; modifier: ModifierPack | null } {
  const character =
    firstNamed(ids, characters) ?? characters.find((pack) => pack.id === DEFAULT_CHARACTER_ID) ?? null;
  const modifier = firstNamed(ids, modifiers) ?? modifiers.find((pack) => pack.id === DEFAULT_MODIFIER_ID) ?? null;
  return { character, modifier };
}

/** The tier shown and heard: the engine tier, capped by the modifier ceiling. No modifier means ceiling 2. */
export function effectiveTier(tier: Tier, modifier: ModifierPack | null): Tier {
  const ceiling = modifier === null ? 2 : modifier.ceiling;
  return Math.min(tier, ceiling) as Tier;
}

/** What to show and play for an engine tier: the look of the effective tier plus the pack's extras. */
export function presentationFor(character: CharacterPack, modifier: ModifierPack, tier: Tier): Presentation {
  const shown = effectiveTier(tier, modifier);
  const look = character.tiers[shown];
  return {
    tier: shown,
    background: look.background,
    accent: look.accent,
    sound: look.sound,
    accessory: character.accessory,
    room: character.room,
    pattern: character.pattern,
  };
}
