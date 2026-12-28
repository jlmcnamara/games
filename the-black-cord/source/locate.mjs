// This folder works in two places: as a working copy beside the arcade checkout (build/ next to games/),
// and as the-black-cord/source inside the arcade repository itself.
import {existsSync,realpathSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
export const slug='the-black-cord';
export const here=realpathSync(fileURLToPath(new URL('.',import.meta.url)));
export const arcade=[process.env.ARCADE_ROOT,'../..','../games'].filter(Boolean).map(p=>resolve(here,p))
  .find(p=>existsSync(p+'/games.json')&&existsSync(p+'/tools/webgl-guard.js'));
if(!arcade)throw Error('No arcade checkout found. Put this folder beside games/, or set ARCADE_ROOT.');
export const gameFile=arcade+'/'+slug+'/index.html';
export const gameUrl=pathToFileURL(gameFile).href;
export const home=arcade+'/'+slug+'/source';
export const inRepository=here===resolve(home);
