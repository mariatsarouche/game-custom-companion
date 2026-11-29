import { describe, expect, it } from 'vitest';
import lib from './parseProcesses.cjs';

const { baseName, parseProcesses, parseFake } = lib;

const nul = (...args) => args.join('\0') + '\0';

describe('baseName', () => {
  it('takes the last segment of / and \\ paths', () => {
    expect(baseName('/usr/bin/foo')).toBe('foo');
    expect(baseName('C:\\Games\\Foo\\foo.exe')).toBe('foo.exe');
    expect(baseName('a/b\\c')).toBe('c');
    expect(baseName('plain')).toBe('plain');
    expect(baseName('/trailing/')).toBe('');
    expect(baseName('  spaced  ')).toBe('spaced');
  });
});

describe('parseProcesses', () => {
  it('returns [] for empty and invalid input', () => {
    expect(parseProcesses([])).toEqual([]);
    expect(parseProcesses(undefined)).toEqual([]);
    expect(parseProcesses(null)).toEqual([]);
    expect(parseProcesses('x')).toEqual([]);
    expect(parseProcesses([null, 3, 'x', undefined])).toEqual([]);
    expect(parseProcesses([{}])).toEqual([]);
    expect(parseProcesses([{ comm: 5, cmdline: 7 }])).toEqual([]);
  });

  it('uses comm alone, trimmed (trailing newline from /proc)', () => {
    expect(parseProcesses([{ comm: 'bash\n', cmdline: '' }])).toEqual(['bash']);
    expect(parseProcesses([{ comm: '  game  ', cmdline: '' }])).toEqual(['game']);
  });

  it('adds the base name of the first cmdline argument', () => {
    expect(parseProcesses([{ comm: 'foo', cmdline: nul('/opt/Game/bin/foo-bin', '--flag') }])).toEqual([
      'foo',
      'foo-bin',
    ]);
  });

  it('does not add non-first arguments that do not end in .exe', () => {
    const names = parseProcesses([{ comm: 'x', cmdline: nul('/bin/x', '--config=/etc/a.conf', 'other') }]);
    expect(names).toEqual(['x']);
  });

  it('adds .exe arguments (Wine, Steam), with Windows and Unix paths, any case', () => {
    const entries = [
      { comm: 'wine64-preloader', cmdline: nul('/usr/bin/wine64', 'C:\\Games\\Foo\\Foo.exe', '-windowed') },
      { comm: 'proton', cmdline: nul('/steam/proton', 'run', '/games/Bar/BAR.EXE') },
      { comm: 'x', cmdline: nul('/bin/x', 'Baz.Exe') },
    ];
    expect(parseProcesses(entries)).toEqual([
      'wine64-preloader',
      'wine64',
      'Foo.exe',
      'proton',
      'BAR.EXE',
      'x',
      'Baz.Exe',
    ]);
  });

  it('ignores arguments that only contain .exe in the middle', () => {
    const names = parseProcesses([{ comm: 'x', cmdline: nul('/bin/x', '/data/foo.exe.bak', 'a.exefile', '.exe/dir') }]);
    expect(names).toEqual(['x']);
  });

  it('ignores arguments that end in exe without a dot', () => {
    const names = parseProcesses([{ comm: 'x', cmdline: nul('/bin/x', '/opt/game/runexe', 'foo-exe', 'EXE', 'a_exe') }]);
    expect(names).toEqual(['x']);
  });

  it('keeps a long game name that comm cut to 15 characters', () => {
    const full = '/games/LongGameNameThatIsCut/LongGameNameThatIsCut.exe';
    const names = parseProcesses([{ comm: 'LongGameNameTha', cmdline: nul('wine', full) }]);
    expect(names).toContain('LongGameNameTha');
    expect(names).toContain('LongGameNameThatIsCut.exe');
  });

  it('adds a first argument that is itself an .exe only once', () => {
    expect(parseProcesses([{ comm: 'Foo.exe', cmdline: nul('C:\\Foo.exe') }])).toEqual(['Foo.exe']);
  });

  it('deduplicates across processes, keeping first-seen order', () => {
    const entries = [
      { comm: 'b', cmdline: nul('/x/b') },
      { comm: 'a', cmdline: nul('/x/a') },
      { comm: 'b', cmdline: nul('/y/b') },
    ];
    expect(parseProcesses(entries)).toEqual(['b', 'a']);
  });

  it('is case sensitive for dedupe (matching ignores case later, in the page)', () => {
    expect(parseProcesses([{ comm: 'Foo', cmdline: '' }, { comm: 'foo', cmdline: '' }])).toEqual(['Foo', 'foo']);
  });

  it('drops empty names: empty cmdline, leading and double NUL, trailing slash', () => {
    expect(parseProcesses([{ comm: '', cmdline: '' }])).toEqual([]);
    expect(parseProcesses([{ comm: '\n', cmdline: '\0\0' }])).toEqual([]);
    expect(parseProcesses([{ comm: '', cmdline: '\0/bin/foo\0\0' }])).toEqual(['foo']);
    expect(parseProcesses([{ comm: '', cmdline: nul('/bin/dir/') }])).toEqual([]);
  });

  it('handles odd characters: spaces, unicode, parentheses', () => {
    const names = parseProcesses([
      { comm: 'Tëst (Game)', cmdline: nul('/opt/My Game/Tëst Game', 'C:\\Spiele\\Größe Spiel.exe') },
    ]);
    expect(names).toEqual(['Tëst (Game)', 'Tëst Game', 'Größe Spiel.exe']);
  });

  it('skips a process with a missing cmdline field', () => {
    expect(parseProcesses([{ comm: 'only-comm' }])).toEqual(['only-comm']);
  });
});

describe('parseFake', () => {
  it('returns [] for empty and non-string input', () => {
    expect(parseFake('')).toEqual([]);
    expect(parseFake(undefined)).toEqual([]);
    expect(parseFake(null)).toEqual([]);
    expect(parseFake(12)).toEqual([]);
  });

  it('reads one name per line, trimmed', () => {
    expect(parseFake('a.exe\n  b  \n\tc\t\n')).toEqual(['a.exe', 'b', 'c']);
  });

  it('drops blank lines and # comment lines', () => {
    expect(parseFake('# comment\n\n   \na\n  # indented comment\nb\n')).toEqual(['a', 'b']);
  });

  it('keeps a # inside a name', () => {
    expect(parseFake('a#b\n')).toEqual(['a#b']);
  });

  it('handles CRLF line endings', () => {
    expect(parseFake('a\r\nb\r\n')).toEqual(['a', 'b']);
  });

  it('keeps case and deduplicates identical lines', () => {
    expect(parseFake('Foo.EXE\nfoo.exe\nFoo.EXE\n')).toEqual(['Foo.EXE', 'foo.exe']);
  });
});
