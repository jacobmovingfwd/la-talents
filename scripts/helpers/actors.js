// Shared lookups on mechs: frame, installed systems, items, statuses. [beta]
// Reminder: reaction `evaluate` functions and bonus `condition` / `applyToCondition` functions are serialized by
// lancer-automations and must be self-contained, so they cannot call anything in helpers/; `activationCode` can.
//
// The installed-and-working check that evaluate() bodies repeat by hand (they can't import):
//   const inst = (reactorToken.actor?.system?.loadout?.systems ?? []).some(s => (s?.value?.id ?? s?.id ?? s) === item.id);
//   if (!inst || item.system?.destroyed || item.system?.disabled) return false;
// The frame check: reactorToken.actor?.system?.loadout?.frame?.value?.id === item.id

// The mech's frame item and its LID.
export const frameOf = (actor) => actor?.system?.loadout?.frame?.value ?? null;
export const frameLid = (actor) => String(frameOf(actor)?.system?.lid ?? '');

// A mech's own item by LID (integrated weapons, systems, weapons).
export const itemByLid = (actor, lid) => actor?.items?.find(i => i.system?.lid === lid) ?? null;

// Installed mech systems (the loadout), as items.
export const systemsOf = (actor) => (actor?.system?.loadout?.systems ?? [])
    .map(s => s?.value ?? s)
    .filter(s => s && typeof s === 'object');

export const systemWorks = (s) => !!s && !s.system?.destroyed && !s.system?.disabled;

export const hasSystem = (actor, lid) => systemsOf(actor).some(s => s.system?.lid === lid && systemWorks(s));

export const statusOn = (actor, id) => !!actor?.statuses?.has?.(id) || !!actor?.system?.statuses?.[id];

export const sensorsOf = (actor) => Number(actor?.system?.sensor_range) || 10;

export const gritOf = (actor) => Number(actor?.system?.grit ?? actor?.system?.pilot?.value?.system?.grit) || 0;

// Tokens hit by the attack in an onHit payload ({ target, crit } entries), optionally crits only.
export const hitTokens = (data, critOnly = false) => (data?.targets ?? [])
    .filter(h => !critOnly || h?.crit)
    .map(h => h?.target ?? h)
    .filter(t => t?.actor);

// Characters (not deployables) within `dist` of `from`, excluding `from`.
export const charactersNear = (a, from, dist) => canvas.tokens.placeables.filter(t => t.id !== from.id && t.actor
    && t.actor.type !== 'deployable' && !t.document.hidden && a.getTokenDistance(from, t) <= dist);
