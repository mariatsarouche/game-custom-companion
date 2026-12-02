import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { addGame, removeGame, restoreGame } from './library';
import type { Game } from './types';

/**
 * Soft delete over random operation lists (R1.3, R1.6, R1.7). A small pool of executables and app ids
 * makes matches with removed and active games frequent. Hostile edits (blank names, id and removedAt
 * smuggled in) are generated too.
 */
type Op =
  | { kind: 'add'; name: string; executable: string; steamAppId: number | null }
  | { kind: 'remove'; pick: number }
  | { kind: 'restore'; pick: number; edits: unknown };

const exeArb = fc.constantFrom('a.exe', 'A.EXE', ' a.exe ', 'b.exe', 'c.exe');
const addNameArb = fc.oneof({ weight: 6, arbitrary: fc.constantFrom('One', 'Two') }, { weight: 1, arbitrary: fc.constant('') });
const nameArb = fc.constantFrom('One', 'Two', ' Three ', '', '   ');
const editsArb: fc.Arbitrary<unknown> = fc.oneof(
  fc.constant(undefined),
  fc.constant({}),
  fc.record({ name: nameArb }, { requiredKeys: [] }),
  fc.record({ executable: fc.oneof(exeArb, fc.constant('')) }, { requiredKeys: [] }),
  fc.constant({ id: 'evil', removedAt: 5, name: 'Kept' }),
  fc.constant('not an object'),
);
const opArb: fc.Arbitrary<Op> = fc.oneof(
  {
    weight: 5,
    arbitrary: fc.record({
    kind: fc.constant('add' as const),
    name: addNameArb,
    executable: exeArb,
    steamAppId: fc.constantFrom(null, null, 1, 2),
    }),
  },
  { weight: 4, arbitrary: fc.record({ kind: fc.constant('remove' as const), pick: fc.nat(10) }) },
  { weight: 3, arbitrary: fc.record({ kind: fc.constant('restore' as const), pick: fc.nat(10), edits: editsArb }) },
);

describe('soft-delete property: add, remove and restore', () => {
  it('ids are unique and never reused or lost; rejects change nothing; MATCHES_REMOVED consumes no id', () => {
    fc.assert(
      fc.property(fc.array(opArb, { maxLength: 40 }), (ops) => {
        let library: Game[] = [];
        let issued = 0;
        const ids = () => `g${++issued}`;
        const everSeen = new Set<string>();
        let at = 0;
        for (const op of ops) {
          const before = structuredClone(library);
          const issuedBefore = issued;
          if (op.kind === 'add') {
            const input =
              op.steamAppId === null
                ? { source: 'manual', name: op.name, executable: op.executable }
                : { source: 'steam', name: op.name, steamAppId: op.steamAppId, executable: op.executable };
            const r = addGame(library, input, ids);
            if (r.ok) {
              library = r.library;
              expect(issued).toBe(issuedBefore + 1);
              expect(r.library.filter((g) => g.id === r.game.id)).toHaveLength(1);
              expect(r.game.removedAt).toBeUndefined();
            } else {
              expect(library).toEqual(before);
              if (r.matchesRemoved !== undefined) {
                expect(issued).toBe(issuedBefore);
                const removed = library.find((g) => g.id === r.matchesRemoved?.id);
                expect(removed?.removedAt).toBeDefined();
                // No active game may match, or it would have been a normal add.
                const key = op.executable.trim().toLowerCase();
                const activeMatch = library.some(
                  (g) =>
                    g.removedAt === undefined &&
                    ((g.executable ?? '').trim().toLowerCase() === key ||
                      (op.steamAppId !== null && g.steamAppId === op.steamAppId)),
                );
                expect(activeMatch).toBe(false);
              }
            }
          } else if (op.kind === 'remove') {
            const target = library[op.pick % Math.max(1, library.length)];
            if (target === undefined) continue;
            const r = removeGame(library, target.id, ++at);
            if (r.ok) library = r.library;
            else expect(library).toEqual(before);
          } else {
            const target = library[op.pick % Math.max(1, library.length)];
            if (target === undefined) continue;
            const r = restoreGame(library, target.id, op.edits);
            expect(issued).toBe(issuedBefore);
            if (r.ok) {
              expect(target.removedAt).toBeDefined();
              expect(r.game.id).toBe(target.id);
              expect(r.game.removedAt).toBeUndefined();
              expect(r.library.map((g) => g.id)).toEqual(before.map((g) => g.id));
              for (const other of r.library) {
                if (other.id !== target.id) expect(other).toEqual(before.find((g) => g.id === other.id));
              }
              library = r.library;
            } else {
              expect(library).toEqual(before);
              expect(library.find((g) => g.id === target.id)).toEqual(target);
            }
          }
          const all = library.map((g) => g.id);
          expect(new Set(all).size).toBe(all.length);
          for (const id of everSeen) expect(all).toContain(id);
          for (const id of all) everSeen.add(id);
          expect(all.length).toBeLessThanOrEqual(issued);
        }
      }),
    );
  });

  it('a removed game with valid edits is always restorable, to the same id and slot', () => {
    fc.assert(
      fc.property(nameArb.filter((n) => n.trim() !== ''), exeArb, (name, executable) => {
        const library: Game[] = [
          { id: 'x', name: 'X', source: 'manual', executable: 'x.exe' },
          { id: 'y', name: 'Y', source: 'manual', executable: 'y.exe', removedAt: 3 },
        ];
        const r = restoreGame(library, 'y', { name, executable, id: 'x', removedAt: 1 });
        expect(r.ok).toBe(true);
        if (r.ok) {
          expect(r.library.map((g) => g.id)).toEqual(['x', 'y']);
          expect(r.game).toEqual({ id: 'y', name: name.trim(), source: 'manual', executable: executable.trim() });
        }
      }),
    );
  });
});
