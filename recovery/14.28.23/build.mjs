import {build} from 'esbuild';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
await build({absWorkingDir:process.cwd(),entryPoints:['src/ui.mjs'],outfile:'app/ui.js',bundle:true,minify:true,format:'iife',platform:'browser'});
await build({absWorkingDir:process.cwd(),entryPoints:['src/worker-readable.mjs'],outfile:'app/worker.js',bundle:true,minify:true,format:'esm',platform:'browser',external:['node:*']});
fs.copyFileSync(fileURLToPath(import.meta.resolve('manifold-3d')).replace(/[^/]+$/,'manifold.wasm'),'app/manifold.wasm');





await build({absWorkingDir:process.cwd(),entryPoints:['src/roller-worker.mjs'],outfile:'app/roller-worker.js',bundle:true,minify:true,format:'esm',platform:'browser'});
await build({absWorkingDir:process.cwd(),entryPoints:['src/keychains/worker.mjs'],outfile:'app/keychain-worker.js',bundle:true,minify:true,format:'esm',platform:'browser',external:['node:*']});
fs.mkdirSync('app/licenses',{recursive:true});
fs.copyFileSync('src/keychains/Fraunces-LICENSE.txt','app/licenses/Fraunces.txt');
console.log('RV Cutter CAD 14.28.29 rebuilt.');
