// Every license file, in rulebook order by manufacturer. Each exports register<Frame>(api) and, if it keeps constant
// bonuses in step with the mech, sync<Frame>Mech(api, mech). Add a new license file here and main.js picks it up.

import * as blackbeard from './blackbeard.js';
import * as drake from './drake.js';
import * as lancaster from './lancaster.js';
import * as nelson from './nelson.js';
import * as raleigh from './raleigh.js';
import * as tortuga from './tortuga.js';
import * as vlad from './vlad.js';
import * as blackWitch from './black-witch.js';
import * as deathsHead from './deaths-head.js';
import * as duskWing from './dusk-wing.js';
import * as metalmark from './metalmark.js';
import * as monarch from './monarch.js';
import * as mourningCloak from './mourning-cloak.js';
import * as swallowtail from './swallowtail.js';
import * as balor from './balor.js';
import * as goblin from './goblin.js';
import * as gorgon from './gorgon.js';
import * as hydra from './hydra.js';
import * as manticore from './manticore.js';
import * as minotaur from './minotaur.js';
import * as pegasus from './pegasus.js';
import * as barbarossa from './barbarossa.js';
import * as genghis from './genghis.js';
import * as iskander from './iskander.js';
import * as napoleon from './napoleon.js';
import * as saladin from './saladin.js';
import * as sherman from './sherman.js';
import * as tokugawa from './tokugawa.js';

const MODULES = [
    blackbeard, drake, lancaster, nelson, raleigh, tortuga, vlad,
    blackWitch, deathsHead, duskWing, metalmark, monarch, mourningCloak, swallowtail,
    balor, goblin, gorgon, hydra, manticore, minotaur, pegasus,
    barbarossa, genghis, iskander, napoleon, saladin, sherman, tokugawa
];

const pick = (prefix) => MODULES.flatMap(m => Object.entries(m)
    .filter(([k, v]) => k.startsWith(prefix) && typeof v === 'function')
    .map(([k, v]) => [k, v]));

export function registerLicenses(api) {
    for (const [name, register] of pick('register')) {
        try { register(api); }
        catch (err) { console.error(`la-talents | ${name} failed`, err); }
    }
}

export const licenseSyncs = () => pick('sync').map(([, fn]) => fn);
