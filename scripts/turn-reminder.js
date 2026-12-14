// Turn reminder: catches a player mech acting in combat before its turn was activated.
//
// Lancer combat has no fixed turn order, so the tracker never starts a turn by itself and Foundry
// lets anyone act at any time. This watches for a player-owned mech's first action (a token move,
// or any chat card it posts: attacks, rolls, system and action activations) while its combatant
// still has activations left and is not the active combatant.
//
// Modes (world setting, "Turn reminder"):
//  - off:  nothing happens.
//  - warn (default): whisper a reminder to the acting player and the GM.
//  - auto: if nobody's turn is active, activate the mech's turn for them, and whisper that it was done.
//          If another combatant's turn is active, the action is most likely a reaction, so it only warns.
//
// Everything runs on the active GM's client, so it needs no socket and no extra permissions.
// It does not depend on Lancer Automations. Full Gamemasters' own actions are ignored (they move
// tokens for everyone); Assistant GMs who own a mech are treated like players.

const MODULE_ID = 'la-talents';
const SETTING = 'turnReminder';
const FLAG = 'turnReminder';

// One reminder per combatant per round and turn state, so a multi-step move or a roll followed by
// a damage card does not repeat it.
const warned = new Set();
const activating = new Set();

export function registerTurnReminderSettings() {
    game.settings.register(MODULE_ID, SETTING, {
        name: 'Turn reminder',
        hint: 'When a player mech acts in combat before its turn is activated: Warn whispers a reminder to the player and the GM. '
            + 'Auto-activate starts the turn for them when no one else\'s turn is active, and only warns otherwise. '
            + 'Auto-activate can still fire on a reaction taken between turns; deactivate the turn in the tracker if that happens.',
        scope: 'world',
        config: true,
        type: String,
        choices: {
            off: 'Off',
            warn: 'Warn the player and GM',
            auto: 'Auto-activate the turn'
        },
        default: 'warn'
    });
}

export function registerTurnReminder() {
    Hooks.on('updateToken', (tokenDoc, changes, options, userId) => {
        if (!('x' in changes) && !('y' in changes)) return;
        check(tokenDoc.actor, tokenDoc, game.users.get(userId), 'moved');
    });

    Hooks.on('createChatMessage', (message) => {
        if (message.getFlag(MODULE_ID, FLAG)) return;
        const speaker = message.speaker ?? {};
        const actor = ChatMessage.getSpeakerActor(speaker);
        const tokenDoc = speaker.token ? game.scenes.get(speaker.scene)?.tokens?.get(speaker.token) ?? null : null;
        check(actor, tokenDoc, message.author, 'acted');
    });

    // A new round or a new combat resets the remembered reminders.
    Hooks.on('updateCombat', (combat, changes) => {
        if ('round' in changes) clearFor(combat.id);
    });
    Hooks.on('deleteCombat', (combat) => clearFor(combat.id));
}

function clearFor(combatId) {
    for (const key of [...warned]) if (key.startsWith(`${combatId}:`)) warned.delete(key);
}

function findCombatant(combat, actor, tokenDoc) {
    if (tokenDoc) {
        const byToken = combat.combatants.find(c => c.tokenId === tokenDoc.id);
        if (byToken) return byToken;
    }
    // Linked mechs: any combatant for this actor. Unlinked tokens need the token match above.
    if (!actor?.isToken) return combat.combatants.find(c => c.actorId === actor.id) ?? null;
    return combat.combatants.find(c => c.tokenId === actor.token?.id) ?? null;
}

function check(actor, tokenDoc, user, verb) {
    if (!game.user.isActiveGM) return;
    const mode = game.settings.get(MODULE_ID, SETTING);
    if (mode === 'off') return;

    const combat = game.combat;
    if (!combat?.started) return;
    if (!actor || actor.type !== 'mech' || !actor.hasPlayerOwner) return;
    if (!user || user.role >= CONST.USER_ROLES.GAMEMASTER) return;
    if (!actor.testUserPermission(user, 'OWNER')) return;

    const combatant = findCombatant(combat, actor, tokenDoc);
    if (!combatant || combatant.isDefeated) return;
    if (combat.combatant?.id === combatant.id) return; // Their turn is already active.

    const acts = combatant.activations ?? combatant.system?.activations;
    if (!acts || (Number(acts.value) || 0) <= 0) return; // Already went this round: a reaction or free action.

    const key = `${combat.id}:${combatant.id}:${combat.round}:${combat.turn ?? 'none'}`;
    if (warned.has(key)) return;
    warned.add(key);

    const name = combatant.name ?? actor.name;
    const otherActive = combat.combatant ?? null;

    if (mode === 'auto' && !otherActive) {
        activate(combat, combatant, user, name, verb);
        return;
    }

    const why = otherActive
        ? `It's <b>${otherActive.name}</b>'s turn. Ignore this if it was a reaction.`
        : 'No turn is active right now.';
    whisper(user, `<p><b>${name}</b> ${verb} without starting its turn. ${why}</p>`
        + '<p>If this is your turn, click <b>Activate</b> next to your mech in the Combat Tracker.</p>');
}

async function activate(combat, combatant, user, name, verb) {
    if (activating.has(combatant.id)) return;
    activating.add(combatant.id);
    try {
        await combat.activateCombatant(combatant.id);
        whisper(user, `<p><b>${name}</b> ${verb} without starting its turn, so its turn was activated automatically.</p>`
            + '<p>If that was a reaction, the GM can deactivate the turn in the Combat Tracker.</p>');
    } catch (err) {
        console.error('la-talents | Turn reminder could not activate', name, err);
        whisper(user, `<p><b>${name}</b> ${verb} without starting its turn, and it could not be activated automatically. `
            + 'Click <b>Activate</b> in the Combat Tracker.</p>');
    } finally {
        activating.delete(combatant.id);
    }
}

function whisper(user, content) {
    const gms = game.users.filter(u => u.role >= CONST.USER_ROLES.GAMEMASTER).map(u => u.id);
    return ChatMessage.create({
        content: `<div class="la-talents-turn-reminder"><h3>Turn reminder</h3>${content}</div>`,
        speaker: { alias: 'Turn reminder' },
        whisper: [...new Set([user.id, ...gms])],
        flags: { [MODULE_ID]: { [FLAG]: true } }
    });
}
