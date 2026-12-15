// Reaction builders for the common shapes of license automations. [beta]
// Each builder returns one reaction for registerDefaultItemReactions. Their evaluate() functions are written out
// in full (they are serialized by lancer-automations); the options only feed activationCode, which runs live.
//
//   useSystem / useFrame / useWeapon: the item was activated. `action` (a RegExp) narrows it to one of the item's
//     actions by name; a frame's core power often has no action name, so pass `core: true` to also accept that.
//   weaponHit: the weapon hit (or crit, with `crit: true`); `run` gets the tokens hit. Runs after the attack resolves.
//   techHit: a tech attack or invade with this item hit (`invade: true` for an invade option); `action` narrows it by
//     action name; `run` gets the tokens hit. Runs after the attack resolves.
//   sceneReset: clears actor flags when combat ends (scene-long effects).
// `run` receives { a, data, token, item, hits?, action } and may be async.

import { card } from '../common.js';
import { hitTokens } from './actors.js';

const wantsAction = (data, action, core) => {
    const n = String(data?.actionName ?? '');
    if (!action) return true;
    if (!n) return !!core;
    return action.test(n);
};

const base = (comments, triggers, extra = {}) => ({
    comments, triggers,
    triggerSelf: true, triggerOther: false,
    outOfCombat: true, autoActivate: true, awaitActivationCompletion: true,
    activationType: 'code', activationMode: 'instead',
    ...extra
});

export function useSystem({ comments, action, run }) {
    return {
        ...base(comments, ['onActivation']),
        evaluate: function (triggerType, data, reactorToken, item, name, a) {
            const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
            if (!inst || item.system?.destroyed || item.system?.disabled) return false;
            return data.item?.id === item.id;
        },
        activationCode: async function (triggerType, data, reactorToken, item, name, a) {
            if (!wantsAction(data, action, false)) return;
            await run({ a, data, token: reactorToken, item, action: String(data.actionName ?? '') });
        }
    };
}

export function useFrame({ comments, action, core = false, run }) {
    return {
        ...base(comments, ['onActivation']),
        evaluate: function (triggerType, data, reactorToken, item, name, a) {
            if (reactorToken.actor?.system?.loadout?.frame?.value?.id !== item.id) return false;
            return data.item?.id === item.id;
        },
        activationCode: async function (triggerType, data, reactorToken, item, name, a) {
            if (!wantsAction(data, action, core)) return;
            await run({ a, data, token: reactorToken, item, action: String(data.actionName ?? '') });
        }
    };
}

export function useWeapon({ comments, action, run }) {
    return {
        ...base(comments, ['onActivation']),
        evaluate: function (triggerType, data, reactorToken, item, name, a) {
            return !item.system?.destroyed && data.item?.id === item.id;
        },
        activationCode: async function (triggerType, data, reactorToken, item, name, a) {
            if (!wantsAction(data, action, false)) return;
            await run({ a, data, token: reactorToken, item, action: String(data.actionName ?? '') });
        }
    };
}

export function weaponHit({ comments, crit = false, run }) {
    return {
        ...base(comments, ['onHit'], { awaitActivationCompletion: false }),
        evaluate: crit
            ? function (triggerType, data, reactorToken, item, name, a) {
                return data.weapon?.id === item.id && (data.targets ?? []).some(h => h?.crit);
            }
            : function (triggerType, data, reactorToken, item, name, a) {
                return data.weapon?.id === item.id && (data.targets ?? []).length > 0;
            },
        activationCode: async function (triggerType, data, reactorToken, item, name, a) {
            const hits = hitTokens(data, crit);
            if (!hits.length) return;
            const go = () => run({ a, data, token: reactorToken, item, hits });
            if (!a.afterFlow(data, go)) await go();
        }
    };
}

export function techHit({ comments, invade = false, action, run }) {
    return {
        ...base(comments, [invade ? 'onInvadeHit' : 'onTechHit'], { awaitActivationCompletion: false }),
        evaluate: function (triggerType, data, reactorToken, item, name, a) {
            return !!data.techItem && data.techItem.id === item.id && (data.targets ?? []).length > 0;
        },
        activationCode: async function (triggerType, data, reactorToken, item, name, a) {
            if (!wantsAction(data, action, false)) return;
            const hits = hitTokens(data);
            if (!hits.length) return;
            const go = () => run({ a, data, token: reactorToken, item, hits, action: String(data.actionName ?? '') });
            if (!a.afterFlow(data, go)) await go();
        }
    };
}

export function sceneReset(comments, keys) {
    return {
        ...base(comments, ['onCombatEnd'], { awaitActivationCompletion: false }),
        evaluate: function (triggerType, data, reactorToken, item, name, a) {
            return true;
        },
        activationCode: async function (triggerType, data, reactorToken, item, name, a) {
            const set = {};
            for (const k of keys) if (a.getActorFlags(reactorToken.actor, k) !== undefined && a.getActorFlags(reactorToken.actor, k) !== null) set[k] = true;
            if (Object.keys(set).length) await a.removeActorFlags(reactorToken.actor, set);
        }
    };
}

// Save or gain conditions until the end of each target's next turn (or `duration`: 'indefinite' / 'encounter').
//   statuses: Lancer status ids ('impaired', 'prone', 'slow', 'jammed', 'shredded', 'immobilized', 'stunned', 'lockon'...)
export async function saveOrStatus(a, source, targets, { stat, statuses = [], title, duration = 'nextTurn', onFail, onPass, difficulty }) {
    if (!targets?.length) return [];
    return a.executeSaveVsEffect(targets, {
        stat, title, origin: source, ...(difficulty ? { difficulty } : {}),
        onFail: async (t, res) => {
            if (statuses.length) {
                const dur = duration === 'nextTurn' ? a.untilEndOfTurn(t)
                    : duration === 'encounter' ? { label: 'encounter' } : undefined;
                await a.applyEffectsToTokens({ tokens: [t], effectNames: statuses, note: title, ...(dur ? { duration: dur } : {}) });
            }
            if (onFail) await onFail(t, res);
        },
        onPass: async (t, res) => { if (onPass) await onPass(t, res); }
    });
}

// Apply conditions until the end of each target's next turn.
export async function statusNextTurn(a, targets, statuses, note) {
    for (const t of targets ?? [])
        await a.applyEffectsToTokens({ tokens: [t], effectNames: statuses, note, duration: a.untilEndOfTurn(t) });
}

// A plain reminder card for the rule text the code leaves to the table.
export const remind = (token, title, body, icon = 'info-circle') => card(token.actor, title, body, icon);
