// For a test of a client module that draws: in Node the name 'three' means vendor/three.module.js, as the page's import map says.
// import './lib/three.js' first, then load the module with `await import(...)`.
import { register } from 'node:module';

const three = new URL('../../vendor/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(three)}, shortCircuit: true } : next(s, c));`));
