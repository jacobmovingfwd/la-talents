// Copying heat and conditions between two linked tokens (Metahook, Symbiosis). [beta]

import { statusOn } from './actors.js';

const ECHO = 'gobEcho';

// Mirroring between two tokens. Each copy leaves an "echo" on the reacting actor so the copy's own event is skipped.
export async function pushEcho(a, actor, entry) {
    const list = [...(a.getActorFlags(actor, ECHO) ?? []), entry];
    await a.addActorFlags(actor, { [ECHO]: list.slice(-10) });
}
export async function consumeEcho(a, actor, tokenId, kind, key) {
    const list = [...(a.getActorFlags(actor, ECHO) ?? [])];
    const i = list.findIndex(e => e.tokenId === tokenId && e.kind === kind && e.key === key);
    if (i < 0) return false;
    list.splice(i, 1);
    await a.addActorFlags(actor, { [ECHO]: list });
    return true;
}
export async function copyHeat(a, reactorToken, to, amount, label) {
    if (!(amount > 0)) return;
    await pushEcho(a, reactorToken.actor, { tokenId: to.id, kind: 'heat', key: amount });
    if (to.actor?.isOwner) await to.actor.update({ 'system.heat.value': (Number(to.actor.system?.heat?.value) || 0) + amount });
    else await a.executeDamageRoll(reactorToken, [to], amount, 'Heat', label);
}
export async function copyStatus(a, reactorToken, to, statusId, label) {
    if (statusOn(to.actor, statusId)) return;
    await pushEcho(a, reactorToken.actor, { tokenId: to.id, kind: 'status', key: statusId });
    await a.applyEffectsToTokens({ tokens: [to], effectNames: [statusId], note: label });
}
