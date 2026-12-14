// Passive system automations, kept as constant bonuses on the mech while the system is installed and working. [beta]
//  Scanner Swarm (HORUS): +1 Accuracy on tech attacks against adjacent characters.
//  (Personalizations is not here: core Lancer already applies its +2 HP.)
//  Bulwark Mods (IPS-N): ignore difficult terrain.
// License systems (Reactor Stabilizer, External Batteries) are synced from licenses/.

import { syncSystemBonuses } from './common.js';

// Self-contained on purpose: serialized by lancer-automations.
const TABLE = [
    {
        lid: 'ms_scanner_swarm',
        bonuses: [{
            id: 'sys-scanner-swarm',
            name: 'Scanner Swarm',
            type: 'accuracy',
            val: 1,
            rollTypes: ['tech'],
            applyToCondition: (target, state, reactorToken) => {
                const api = game.modules.get('lancer-automations')?.api;
                const d = api?.getTokenDistance(reactorToken, target);
                return typeof d === 'number' && d <= 1;
            }
        }]
    },
    {
        lid: 'ms_bulwark_mods',
        bonuses: [{ id: 'sys-bulwark-mods', name: 'Bulwark Mods', type: 'immunity', subtype: 'terrain' }]
    }
];

// Bonuses an earlier version added that core Lancer already handles; removed from any mech that still carries them.
const RETIRED_IDS = ['sys-personalizations'];

export async function syncSystemPassives(api, mech) {
    const have = api.getConstantBonuses(mech);
    for (const id of RETIRED_IDS) {
        if (have.some(b => b.id === id)) await api.removeConstantBonus(mech, id);
    }
    return syncSystemBonuses(api, mech, TABLE);
}
