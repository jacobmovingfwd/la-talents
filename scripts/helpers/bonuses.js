// Keeping constant bonuses in step with what a mech has installed. [beta]
// Bonus `condition` / `applyToCondition` functions are serialized: keep them self-contained.

import { frameLid, hasSystem } from './actors.js';

async function syncTable(api, mech, table, should) {
    const have = api.getConstantBonuses(mech);
    for (const row of table) {
        const on = should(row);
        for (const data of row.bonuses) {
            const has = have.some(b => b.id === data.id);
            if (on && !has) await api.addConstantBonus(mech, data);
            else if (!on && has) await api.removeConstantBonus(mech, data.id);
        }
    }
}

// table: [{ lid, bonuses: [bonusData] }], on while the system is installed and working. Each bonus needs a stable `id`.
export const syncSystemBonuses = (api, mech, table) => syncTable(api, mech, table, (r) => hasSystem(mech, r.lid));

// table: [{ frame: 'mf_x', bonuses: [bonusData] }], on while the mech is that frame.
export const syncFrameBonuses = (api, mech, table) => {
    const lid = frameLid(mech);
    return syncTable(api, mech, table, (r) => lid === r.frame);
};

// table: [{ lid, bonuses }], on while the mech has a working item (weapon, mod or system) with that LID.
export const syncItemBonuses = (api, mech, table) => syncTable(api, mech, table, (r) =>
    (mech?.items ?? []).some(i => i.system?.lid === r.lid && !i.system?.destroyed && !i.system?.disabled));

// Bonuses an earlier version added that core Lancer already handles; removed from any mech that still carries them.
const RETIRED_IDS = ['sys-personalizations'];

export async function removeRetiredBonuses(api, mech) {
    const have = api.getConstantBonuses(mech);
    for (const id of RETIRED_IDS) if (have.some(b => b.id === id)) await api.removeConstantBonus(mech, id);
}
