import { config } from 'zod';

// The desktop entry imports this module FIRST, before anything that builds a zod schema.
// zod 4 checks once whether eval works by running `new Function('')` when it builds its first object
// schema, and later compiles fast parsers with `new Function`. The desktop page's content security
// policy (script-src 'self', no 'unsafe-eval') blocks that, and Chromium reports the blocked probe in
// the Issues panel even though zod catches the error. `jitless` turns off the probe and the compiled
// fast paths; parsing gives the same results. The CSP stays strict. The web build does not import this.
config({ jitless: true });
