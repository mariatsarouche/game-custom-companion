import { describe, expect, it } from 'vitest';
import { flameId } from './ghostStates';
import { toInlineSvg } from './inlineSvg';

const MINIMAL = '<svg viewBox="0 0 10 10"><g/></svg>';

describe('toInlineSvg elements', () => {
  it('toInlineSvg returns null when there is no svg root or the root has no viewBox', () => {
    const cases: Record<string, string> = {
      'plain text': 'hello',
      'no root': '<g/>',
      empty: '',
      'lookalike svgx': '<svgx viewBox="0 0 1 1"></svgx>',
      'lookalike svg-x': '<svg-x viewBox="0 0 1 1"></svg-x>',
      'width and height but no viewBox': '<svg width="10" height="10"><g/></svg>',
      'lower case viewbox': '<svg viewbox="0 0 1 1"><g/></svg>',
      'viewBox only on a child': '<svg><g viewBox="0 0 1 1"/></svg>',
      'data-viewBox does not count': '<svg data-viewBox="0 0 1 1"><g/></svg>',
    };
    for (const [label, raw] of Object.entries(cases)) {
      expect(toInlineSvg(raw), label).toBeNull();
    }
  });

  it('toInlineSvg returns null for a script, foreignObject or image element in any case and form', () => {
    const cases: Record<string, string> = {
      script: '<script>x</script>',
      'script with attribute': '<script type="x">x</script>',
      'script self-closing': '<script/>',
      'upper case SCRIPT': '<SCRIPT>x</SCRIPT>',
      foreignObject: '<foreignObject><p/></foreignObject>',
      'foreignObject with attribute': '<foreignObject x="1"><p/></foreignObject>',
      'lower case foreignobject': '<foreignobject/>',
      image: '<image href="#a"/>',
      'upper case IMAGE': '<IMAGE href="#a"/>',
      'image self-closing': '<image/>',
      'image open': '<image>',
      'image with newline': '<image\nx="1"/>',
    };
    for (const [label, body] of Object.entries(cases)) {
      expect(toInlineSvg(`<svg viewBox="0 0 10 10">${body}</svg>`), label).toBeNull();
    }
  });

  it('toInlineSvg accepts a minimal svg and names that only start with a forbidden element', () => {
    const minimal = toInlineSvg(MINIMAL);
    expect(minimal, 'minimal svg').not.toBeNull();
    expect(minimal?.startsWith('<svg'), 'starts with <svg').toBe(true);
    const cases: Record<string, string> = {
      scripture: '<scripture/>',
      scripts: '<scripts>x</scripts>',
      foreignObjects: '<foreignObjects/>',
      imagery: '<imagery>x</imagery>',
      'image-like with a dash': '<image-x/>',
      'commented-out script': '<!-- <script>x</script> -->',
      'commented-out image': '<!-- <image href="http://x"/> -->',
    };
    for (const [label, body] of Object.entries(cases)) {
      expect(toInlineSvg(`<svg viewBox="0 0 10 10">${body}</svg>`), label).not.toBeNull();
    }
  });
});

describe('toInlineSvg attributes', () => {
  const wrap = (body: string): string => `<svg viewBox="0 0 10 10">${body}</svg>`;

  it('toInlineSvg returns null for an on-event attribute in any separator form', () => {
    const cases: Record<string, string> = {
      'onload on the root': '<svg viewBox="0 0 10 10" onload="x"></svg>',
      'onclick with spaces around =': wrap('<g onclick = "x"/>'),
      'tab before the name': wrap('<g\tonclick="x"/>'),
      'newline before the name': wrap('<g\nonclick="x"/>'),
      'upper case ONLOAD': wrap('<g ONLOAD="x"/>'),
      'slash before the name': wrap('<g/onload=x>'),
      'double quote before the name': wrap('<g a="b"onclick="x"/>'),
      'single quote before the name': wrap("<g a='b'onclick='x'/>"),
      'unquoted value': wrap('<g onmouseover=x/>'),
    };
    for (const [label, raw] of Object.entries(cases)) {
      expect(toInlineSvg(raw), label).toBeNull();
    }
  });

  it('toInlineSvg does not reject data-on-x, font-size, transform-origin or the text onion', () => {
    const cases: Record<string, string> = {
      'data-on-x': wrap('<g data-on-x="1"/>'),
      'font-size': wrap('<text font-size="12">a</text>'),
      'transform-origin': wrap('<g transform-origin="center"/>'),
      'text onion': wrap('<text>onion</text>'),
      'text onion after a space': wrap('<text> onion</text>'),
      'name that ends in on-letters, condition': wrap('<g condition="x"/>'),
      'commented-out onload': wrap('<!-- onload="x" --><g/>'),
    };
    for (const [label, raw] of Object.entries(cases)) {
      expect(toInlineSvg(raw), label).not.toBeNull();
    }
    // Known safe false positive: this text looks like an on-event attribute.
    expect(toInlineSvg(wrap('<text> one = 2</text>')), 'text " one = 2"').toBeNull();
  });

  it('toInlineSvg rejects an external href or xlink:href and allows a value that starts with #', () => {
    const external = ['http://x', 'https://x', '//x', 'data:image/png;base64,x', 'javascript:x', 'foo.svg', 'http://x/#a', 'foo.svg#a', ''];
    for (const value of external) {
      for (const attr of ['href', 'xlink:href']) {
        expect(toInlineSvg(wrap(`<use ${attr}="${value}"/>`)), `${attr}="${value}"`).toBeNull();
        expect(toInlineSvg(wrap(`<use ${attr}='${value}'/>`)), `${attr}='${value}'`).toBeNull();
        expect(toInlineSvg(wrap(`<use ${attr} = "${value}"/>`)), `${attr} = "${value}"`).toBeNull();
      }
    }
    expect(toInlineSvg(wrap('<use HREF="http://x"/>')), 'upper case HREF').toBeNull();
    expect(toInlineSvg(wrap('<use href=http://x />')), 'unquoted value').toBeNull();
    expect(toInlineSvg(wrap('<use href=" http://x"/>')), 'leading space').toBeNull();
    expect(toInlineSvg(wrap('<use href="#a"/>')), 'href #a').not.toBeNull();
    expect(toInlineSvg(wrap('<use xlink:href="#a"/>')), 'xlink:href #a').not.toBeNull();
    expect(toInlineSvg(wrap('<use href=\'#a\'/>')), "href '#a'").not.toBeNull();
    expect(toInlineSvg(wrap('<use href=" #a"/>')), 'href with leading space then #').not.toBeNull();
    expect(toInlineSvg(wrap('<use href="#a" xlink:href="http://x"/>')), 'one good, one bad').toBeNull();
    expect(toInlineSvg(wrap('<use data-href="http://x"/>')), 'data-href does not count').not.toBeNull();
  });
});

describe('toInlineSvg rewrites', () => {
  const wrap = (body: string): string => `<svg viewBox="0 0 10 10">${body}</svg>`;
  const ROOT_ATTRS = ' viewBox="0 0 10 10" aria-hidden="true" focusable="false"';

  it('toInlineSvg strips the xml prolog and all comments, and leaves fills and url references alone', () => {
    const raw =
      '\n  <?xml version="1.0" encoding="UTF-8" standalone="no"?>\n' +
      '<!-- Created with Inkscape (http://www.inkscape.org/) -->\n' +
      '<svg viewBox="0 0 10 10"><!-- multi\n line\n comment --><rect fill="#000000" style="fill:#f4f1ea"/>' +
      '<!-- second --><path fill="url(#gone)"/></svg>';
    expect(toInlineSvg(raw)).toBe(
      `\n  \n\n<svg${ROOT_ATTRS}><rect fill="#000000" style="fill:#f4f1ea"/><path fill="url(#gone)"/></svg>`,
    );
    // A commented-out script is removed before the checks, so it does not reject the file.
    expect(toInlineSvg(wrap('<!-- <script>x</script> --><g/>')), 'commented-out script').not.toBeNull();
    // A prolog that does not start at index 0 is still stripped.
    expect(toInlineSvg('x<?xml version="1.0"?><svg viewBox="0 0 1 1"></svg>'), 'prolog after text').toBe(
      'x<svg viewBox="0 0 1 1" aria-hidden="true" focusable="false"></svg>',
    );
  });

  it('toInlineSvg changes the root only: no width or height, aria-hidden true, focusable false, optional viewBox', () => {
    const raw =
      '<svg width="200" height="260" viewBox="0 0 200 260" stroke-width="1" font-size="2" aria-hidden="false" focusable="true" xmlns="http://www.w3.org/2000/svg">' +
      '<rect width="10" height="5" stroke-width="2" font-size="3"/><svg viewBox="0 0 1 1" width="4"/></svg>';
    const kept = toInlineSvg(raw);
    expect(kept, 'no options').toBe(
      '<svg viewBox="0 0 200 260" stroke-width="1" font-size="2" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
        '<rect width="10" height="5" stroke-width="2" font-size="3"/><svg viewBox="0 0 1 1" width="4"/></svg>',
    );
    expect(toInlineSvg(raw, { viewBox: '15 80 180 120' }), 'with viewBox').toBe(
      '<svg viewBox="15 80 180 120" stroke-width="1" font-size="2" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
        '<rect width="10" height="5" stroke-width="2" font-size="3"/><svg viewBox="0 0 1 1" width="4"/></svg>',
    );
    expect(toInlineSvg(raw, {}), 'empty options').toBe(kept);
    expect(toInlineSvg(raw, { viewBox: undefined }), 'undefined viewBox').toBe(kept);
    expect(toInlineSvg('<svg viewBox="0 0 1 1" />'), 'self-closing root').toBe(
      '<svg viewBox="0 0 1 1" aria-hidden="true" focusable="false" />',
    );
  });

  it('toInlineSvg turns the listed ids into classes and removes every other id', () => {
    const listed = ['eye-left', 'eye-right', 'ghost-body', flameId(0), flameId(1), flameId(2)];
    for (const id of listed) {
      expect(toInlineSvg(wrap(`<g id="${id}"/>`)), id).toBe(`<svg${ROOT_ATTRS}><g class="${id}"/></svg>`);
      expect(toInlineSvg(wrap(`<g id='${id}'/>`)), `single-quoted ${id}`).toBe(`<svg${ROOT_ATTRS}><g class="${id}"/></svg>`);
    }
    expect(toInlineSvg(wrap('<g id="eye-left" class="a b"/>')), 'appends to an existing class').toBe(
      `<svg${ROOT_ATTRS}><g class="a b eye-left"/></svg>`,
    );
    expect(toInlineSvg(wrap('<g class="a" id="ghost-body"/>')), 'class before id').toBe(
      `<svg${ROOT_ATTRS}><g class="a ghost-body"/></svg>`,
    );
    // The real ids from ghost.svg and near misses are removed, and no class is created.
    for (const id of ['svg5', 'defs2', 'layer1', 'path187', 'path189', 'path6740', 'eye-leftover', 'ghost-body2', 'myflame-0', 'eye-left-2', 'flame-', 'flame-x', 'Eye-Left']) {
      expect(toInlineSvg(wrap(`<g id="${id}"/>`)), id).toBe(`<svg${ROOT_ATTRS}><g/></svg>`);
    }
    expect(toInlineSvg('<svg id="svg5" viewBox="0 0 1 1"></svg>'), 'root id removed').toBe(
      '<svg viewBox="0 0 1 1" aria-hidden="true" focusable="false"></svg>',
    );
    expect(toInlineSvg(wrap('<g data-id="x" aria-id="y"/>')), 'data-id and similar names are not ids').toBe(
      `<svg${ROOT_ATTRS}><g data-id="x" aria-id="y"/></svg>`,
    );
    expect(toInlineSvg(wrap('<g data-id="eye-left"/>')), 'data-id with a listed value is kept and gets no class').toBe(
      `<svg${ROOT_ATTRS}><g data-id="eye-left"/></svg>`,
    );
    expect(toInlineSvg(wrap('<use href="#a"/><g id="a"/>')), 'a #id reference is left dangling by design').toBe(
      `<svg${ROOT_ATTRS}><use href="#a"/><g/></svg>`,
    );
  });
});

