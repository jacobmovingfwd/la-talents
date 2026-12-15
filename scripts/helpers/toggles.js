// On/off systems kept as a flag on the mech, and the Slowed they often bring. [beta]

export const FLAG = (lid) => `toggle_${lid}`;

export const isOn = (a, actor, lid) => !!a.getActorFlags(actor, FLAG(lid));

// Flip the toggle: runs `off` if it was on, `on` if it was off.
export async function toggle(a, token, lid, on, off) {
    const key = FLAG(lid);
    const active = !!a.getActorFlags(token.actor, key);
    if (active) {
        await off();
        await a.removeActorFlags(token.actor, { [key]: true });
    } else {
        await on();
        await a.addActorFlags(token.actor, { [key]: true });
    }
}

export const slowEffect = (a, token, note) => a.applyEffectsToTokens({ tokens: [token], effectNames: ['slow'], note, notify: false });
export const clearEffect = (a, token, note) => a.removeEffectsByNameFromTokens({ tokens: [token], effectNames: ['slow'], note });
