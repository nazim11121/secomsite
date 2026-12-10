import { createRequire } from 'node:module';
// lib.js uses node:sqlite, which the bundler can't resolve. Load it at runtime with plain Node require instead of bundling it.
export const lib = () => createRequire(process.cwd() + '/')('./lib.js');
