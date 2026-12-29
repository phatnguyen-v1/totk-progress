"""Hints for the popups: how a chest is hidden, which quest opens a shrine, the cave something is in. Used by
build_mapdata; everything comes from the placement data and the logic files that go with it.

Only keys and names from the game go into map_data.json; the wording is in web/i18n (hint.<key>).
"""
import re

# Links from another actor into the chest that say what it's stuck in (by link name)
CHEST_LINKS = {'FrozenInIce': 'ice', 'StuckInSludge': 'sludge', 'BuriedInSandPile': 'sand',
               'BuriedInCrackObject': 'crack', 'ActorHold': 'construct'}
LINKS = {*CHEST_LINKS, 'ModelBind', 'StackInfo'}   # the ones chest_hint looks at
# PlacementMotion_MotionType: 1 fixed in place (mostly Zonai devices), 2 buried (rusty weapons, iron chests; only
# actors whose PlacementMotionParam has BuryMotionType FullBuried)
BURIED = 2
# Placement files of caves and wells: Cave_Eldin_0020_GroupSet_000_Static, Well_0054_...; the first part is the location
CAVE_FILE = re.compile(r'/Cave/((?:Cave|Well)_(?:[A-Za-z]+_)?\d{4})?(Cave_)?')


def flat(a, b):
    return ((a[0] - b[0]) ** 2 + (a[2] - b[2]) ** 2) ** 0.5


def chest_hint(actor, pos, dynamic=None, links=(), group=()):
    """Key of the hint for a chest, or None. `links`: [(link name, actor, position)] of what links to it; `group`:
    [(actor, position)] of what shares an AiGroup (the logic that unlocks an enemy camp's chest) with it."""
    for name, src, at in links:
        if name in CHEST_LINKS:
            return CHEST_LINKS[name]
        if name == 'ModelBind' and src.startswith('Vine_End'):
            return 'vine'
        if name == 'StackInfo' and flat(at, pos) < 1.5:   # stacked on it, not leaning next to it
            return 'cage' if src.startswith('Obj_Cage') else 'covered'
    if any(a == 'WallCrack' and flat(at, pos) < 2 and abs(at[1] - pos[1]) < 4 for a, at in group):
        return 'crack'
    # chests of an enemy camp: locked until its AiGroup reports everyone in it defeated
    if '_Enemy' in actor and any(a.startswith('Enemy_') for a, _ in group):
        return 'cart' if 'Enemy_Carrier' in actor else 'yiga' if 'Assassin' in actor else 'enemies'
    if (dynamic or {}).get('PlacementMotion_MotionType') == BURIED:
        return 'buried'
    return None


def cave_name(path, names):
    """Name of the cave or well a placement file belongs to: '' when it is one without a name, None when it isn't."""
    m = CAVE_FILE.search(path)
    if not m:
        return None
    if m[1]:
        return names.get(m[1], '')
    return '' if m[2] else None


def shrine_quests(shrines, words, pins, events):
    """{shrine: quest id}: the shrine quest that opens it. `shrines`: {shrine: position}; `words`: {shrine: [set of
    names in a logic file its entrance or its crystal belongs to]}; `pins`: {quest id: [its steps' destinations]};
    `events`: {quest id: [where its events start]}.

    The logic names the quest (CarryToShrine05, CarryToShrine05_Crystal_Finish); the id itself counts more than a flag
    that starts with it, as one file can use another quest's flag. The few quests without that: the nearest shrine
    still left, only when a pin is within 60 m of it or an event within 40 m."""
    out = {}
    for shrine, files in words.items():
        found = set().union(*files)
        for test in (lambda q: q in found, lambda q: any(w.startswith(q + '_') for w in found)):
            hits = [q for q in pins if test(q)]
            if hits:
                if len(hits) == 1:
                    out[shrine] = hits[0]
                break
    for q in pins:
        if q in out.values():
            continue
        near = min(((flat(p, t), s) for spots, reach in ((pins[q], 60), (events.get(q, ()), 40)) for p in spots
                    for s, t in shrines.items() if s not in out and flat(p, t) < reach), default=None)
        if near:
            out[near[1]] = q
    return out
