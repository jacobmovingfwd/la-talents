// Forced movement helpers: pulls toward a point, with the knockback ruler pre-placed. [beta]

// Destination for pulling `mover` up to `spaces` toward `anchor`, stopping when adjacent or blocked by another token.
// Square grids only; returns null on gridless or hex maps (the player then drags the pull by hand).
export function pullDestination(mover, anchor, spaces) {
    const grid = canvas.grid;
    if (!grid || grid.isHexagonal || grid.type === 0) return null;
    const gs = grid.size;
    const rect = (doc, x, y) => ({ x, y, w: (doc.width ?? 1) * gs, h: (doc.height ?? 1) * gs });
    const gap = (a, b) => Math.max(
        Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), 0),
        Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h), 0)) / gs;
    const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const md = mover.document, ad = anchor.document;
    const target = rect(ad, ad.x, ad.y);
    const others = canvas.tokens.placeables
        .filter(t => t.id !== mover.id && !t.document.hidden)
        .map(t => rect(t.document, t.document.x, t.document.y));
    let x = md.x, y = md.y;
    for (let i = 0; i < spaces; i++) {
        const cur = rect(md, x, y);
        if (gap(cur, target) <= 0) break;
        const cx = cur.x + cur.w / 2, cy = cur.y + cur.h / 2;
        const tx = target.x + target.w / 2, ty = target.y + target.h / 2;
        const nx = x + Math.sign(Math.round((tx - cx) / gs)) * gs;
        const ny = y + Math.sign(Math.round((ty - cy) / gs)) * gs;
        const next = rect(md, nx, ny);
        if (others.some(o => overlaps(next, o))) break;
        x = nx; y = ny;
    }
    return (x === md.x && y === md.y) ? null : { x, y };
}

// Pull with the knockback ruler, the destination pre-picked (Confirm accepts it, or drag elsewhere).
export async function pullToward(api, mover, anchor, spaces, opts = {}) {
    const dest = pullDestination(mover, anchor, spaces);
    return api.knockBackToken([mover], spaces, {
        triggeringToken: opts.source ?? anchor,
        actionName: opts.actionName ?? 'Pull',
        item: opts.item,
        title: opts.title ?? 'PULL',
        description: opts.description ?? `Pull ${mover.name} up to ${spaces} spaces toward ${anchor.name}.`,
        ...(dest ? { presets: { [mover.id]: dest } } : {})
    });
}
