import { describe, expect, it } from 'vitest';
import { loadPacks } from '../core/themes';
import { collectPacks } from './collectPacks';

const MAX_LINE = 90;
const MIN_POOL = 5;
const ALLOWED = ['{game}', '{minutes}'];

function loadAll() {
  const collected = collectPacks();
  return loadPacks(collected.raw, collected.assets);
}

function allLines() {
  const out: { pack: string; pool: string; line: string }[] = [];
  for (const character of loadAll().characters) {
    for (const [pool, lines] of Object.entries(character.lines)) {
      for (const line of lines ?? []) out.push({ pack: character.id, pool, line });
    }
  }
  return out;
}

describe('all packs in src/packs', () => {
  it('load with zero warnings, and coven is among them (so the checks below are not vacuous)', () => {
    const loaded = loadAll();
    expect(loaded.warnings).toStrictEqual([]);
    expect(loaded.characters.map((c) => c.id)).toContain('coven');
  });

  it('every pool of every character has at least 5 lines', () => {
    const characters = loadAll().characters;
    expect(characters.length).toBeGreaterThan(0);
    expect(characters.map((c) => c.id)).toContain('coven');
    for (const character of characters) {
      const pools = Object.entries(character.lines);
      expect(pools.map(([name]) => name)).toEqual(expect.arrayContaining(['tier1', 'tier2']));
      for (const [pool, lines] of pools) {
        expect(lines?.length ?? 0, `${character.id}.${pool}`).toBeGreaterThanOrEqual(MIN_POOL);
      }
    }
  });

  it('coven has exactly 10 lines in tier1 and in tier2', () => {
    const coven = loadAll().characters.find((c) => c.id === 'coven');
    expect(coven?.lines.tier1?.length).toBe(10);
    expect(coven?.lines.tier2?.length).toBe(10);
  });

  it('every line is at most 90 characters', () => {
    const lines = allLines();
    expect(lines.length).toBeGreaterThan(0);
    for (const { pack, pool, line } of lines) {
      expect(line.length, `${pack}.${pool}: ${line}`).toBeLessThanOrEqual(MAX_LINE);
    }
  });

  it('the only placeholders are {game} and {minutes}, and no stray braces remain', () => {
    const lines = allLines();
    expect(lines.length).toBeGreaterThan(0);
    for (const { pack, pool, line } of lines) {
      const groups = line.match(/\{[^{}]*\}/g) ?? [];
      for (const group of groups) expect(ALLOWED, `${pack}.${pool}: ${line}`).toContain(group);
      expect(line.replace(/\{[^{}]*\}/g, ''), `${pack}.${pool}: ${line}`).not.toMatch(/[{}]/);
    }
  });
});

describe('pack looks', () => {
  it('coven has a gold rim and a backdrop that resolved to a URL', () => {
    const coven = loadAll().characters.find((c) => c.id === 'coven');
    expect(coven?.rim).toBe('#d4af37');
    expect(coven?.backdrop).toMatch(/backdrop.*\.webp$/);
  });
});
