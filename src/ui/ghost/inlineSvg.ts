/**
 * Prepares repository SVG text for inlining in the page. It works on text with string and regex
 * operations only (no DOMParser), so it runs in Vitest without jsdom. Only SVG text that lives in
 * the repository (the base ghost and the bundled packs) should be passed in. This is a guard
 * against mistakes, not a sanitiser for untrusted input.
 */
export interface InlineSvgOptions {
  viewBox?: string;
}

// Only these ids survive, as classes. The same ghost can appear several times on a page, so no id stays.
const LISTED_ID = /^(?:eye-left|eye-right|ghost-body|flame-[0-9]+)$/;
// An opening tag: its name, and the attribute text up to the closing ">" (quotes may hold ">").
const TAG = /<([A-Za-z][A-Za-z0-9:_.-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/g;
const PROLOG = /<\?xml[\s\S]*?\?>/gi;
const COMMENT = /<!--[\s\S]*?-->/g;
// <svg followed by anything that is not a name character, then the rest of the tag (quotes may hold ">").
const ROOT_TAG = /<svg(?![A-Za-z0-9_:.-])(?:"[^"]*"|'[^']*'|[^>"'])*>/i;
// A name that only starts with script, foreignObject or image (scripture, imagery) is a different element.
const FORBIDDEN_ELEMENT = /<(?:script|foreignObject|image)(?![A-Za-z0-9_:.-])/i;
const VIEWBOX_ATTR = /\sviewBox\s*=/;
// An on-event attribute name (onload, onclick) after whitespace, "/" or a closing quote, as the HTML
// parser accepts. data-on-x, font-size and transform-origin do not match. Text such as " one = 2"
// does match, which is a safe false positive.
const ON_EVENT = /[\s/"']on[a-z]+\s*=/i;
// href and xlink:href with a quoted or unquoted value. data-href does not match (a "-" precedes href).
const HREF = /[\s/"'](?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi;

function stripPrologAndComments(raw: string): string {
  return raw.replace(PROLOG, '').replace(COMMENT, '');
}

interface Attribute {
  name: string;
  raw: string;
  value: string | null;
}

function unquote(value: string): string {
  const first = value[0];
  return (first === '"' || first === "'") && value.endsWith(first) && value.length >= 2 ? value.slice(1, -1) : value;
}

function parseAttributes(source: string): Attribute[] {
  const out: Attribute[] = [];
  for (const match of source.matchAll(ATTRIBUTE)) {
    out.push({ name: match[1] ?? '', raw: match[0], value: match[2] === undefined ? null : unquote(match[2]) });
  }
  return out;
}

function attribute(name: string, value: string): Attribute {
  return { name, raw: `${name}="${value}"`, value };
}

/** Rewrites one opening tag: root attributes, then ids to classes. */
function rewriteTag(name: string, source: string, isRoot: boolean, options: InlineSvgOptions): string {
  const selfClosing = /\/\s*$/.test(source);
  const spaced = /\s\/\s*$/.test(source);
  let attrs = parseAttributes(selfClosing ? source.replace(/\/\s*$/, '') : source);
  if (isRoot) {
    const drop = new Set(['width', 'height', 'aria-hidden', 'focusable']);
    attrs = attrs
      .filter((a) => !drop.has(a.name.toLowerCase()))
      .map((a) => (a.name === 'viewBox' && options.viewBox !== undefined ? attribute('viewBox', options.viewBox) : a));
    attrs.push(attribute('aria-hidden', 'true'), attribute('focusable', 'false'));
  }
  const ids = attrs.filter((a) => a.name === 'id');
  if (ids.length > 0) {
    attrs = attrs.filter((a) => a.name !== 'id');
    const id = ids[0]?.value ?? '';
    if (LISTED_ID.test(id)) {
      const at = attrs.findIndex((a) => a.name === 'class');
      const existing = attrs[at];
      if (existing === undefined) attrs.push(attribute('class', id));
      else attrs[at] = attribute('class', `${existing.value ?? ''} ${id}`.trim());
    }
  }
  const tail = selfClosing ? (spaced ? ' /' : '/') : '';
  return `<${name}${attrs.map((a) => ` ${a.raw}`).join('')}${tail}>`;
}

/** True when any href or xlink:href value does not start with "#" (an internal reference). */
function hasExternalHref(text: string): boolean {
  for (const match of text.matchAll(HREF)) {
    const value = (match[1] ?? match[2] ?? match[3] ?? '').trim();
    if (!value.startsWith('#')) return true;
  }
  return false;
}

/** Returns the SVG text ready to inline, or null when it is not an acceptable svg. */
export function toInlineSvg(raw: string, options: InlineSvgOptions = {}): string | null {
  const text = stripPrologAndComments(raw);
  const root = ROOT_TAG.exec(text);
  if (root === null) return null;
  if (!VIEWBOX_ATTR.test(root[0])) return null;
  if (FORBIDDEN_ELEMENT.test(text)) return null;
  if (ON_EVENT.test(text)) return null;
  if (hasExternalHref(text)) return null;
  let rootSeen = false;
  return text.replace(TAG, (_whole, name: string, source: string) => {
    const isRoot = !rootSeen && name.toLowerCase() === 'svg';
    if (isRoot) rootSeen = true;
    return rewriteTag(name, source, isRoot, options);
  });
}
