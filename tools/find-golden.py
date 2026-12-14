#!/usr/bin/env python3
"""find-golden.py: search a nest or fill of the Platonic Solids page for golden lines, planes and chains.

For each model (tools/nestmodels.py builds the corners of every layer exactly, keyed as on the page) it prints:
  lines   every line through three or more points (corners, and where two edges cross) that holds a golden cut:
          a point between two others with long ÷ short = Φ, Φ², … Φ⁶. Lines are grouped into copies under the model's
          turns (each kind printed once, with its number of copies). Each cut is marked: "shown" if it lies on a line the
          Golden tab already draws (data golden, any copy, or the nest grown or shrunk by Φ³ steps), "nest" if its points are
          corners of the golden nest (steps 1–9 with the star tetrahedron) but no shown line holds them, else new. Kinds whose
          cuts are all shown are only counted (--copies lists them).
  planes  planes holding the corners of two or more layers, at least --min-plane points, one of each kind, most points first.
  chains  edges and sphere radii (through the corners, touching the edges, touching the faces) of the model's solids
          that grow by Φ from one to the next, and any other pair of them in a Φ-power ratio.
Exact: lengths and cuts are tested exactly in Q(√5) (SymPy for Kepler's nest); the search itself runs in floating point.

Usage: python3 tools/find-golden.py [model[:option] ...|all] [--no-crossings] [--min-plane N] [--planes K] [--copies] [--json out.json]
       models: golden (nest, star, cycles), two-paths, duals (dodeca, cube, tetra), five-cubes, five-tetrahedra (five, ten),
       golden-rectangles (icosa, dodeca), kepler, fill-cubes (3, 4), fill-tetra (2, 3), fill-dodeca (ring), fill-icosa (ring).
       "all" runs every option of every model. With no model it runs "all".
"""
import sys, os, math, itertools, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sympy as sp
import nestmodels as nm
from nestmodels import Q5, vsub, vadd, vmul, vdot, vcross, key, mv, GROUPS, model_turns

_VAL = {'--min-plane', '--planes', '--json'}
ARGS = [a for i, a in enumerate(sys.argv[1:]) if not a.startswith('--') and sys.argv[i] not in _VAL]
OPT = lambda name, dflt: (sys.argv[sys.argv.index(name) + 1] if name in sys.argv else dflt)
FLAGS = set(a for a in sys.argv[1:] if a.startswith('--'))
MIN_PLANE, N_PLANES, MAXPOW = int(OPT('--min-plane', 8)), int(OPT('--planes', 8)), 6
PHIF = (1 + 5 ** 0.5) / 2
D = nm.load()

def fsub(a, b): return tuple(x - y for x, y in zip(a, b))
def fdot(a, b): return sum(x * y for x, y in zip(a, b))
def fcross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def fnorm(a): return math.sqrt(fdot(a, a))
def canon_dir(u):
    for c in u:
        if abs(c) > 1e-9: return u if c > 0 else tuple(-x for x in u)
    return u

# ---------- exact helpers (Q5 or SymPy) ----------
def is_q5(x): return isinstance(x[0], Q5)
def d2(p, q):
    if is_q5(p): v = vsub(p, q); return vdot(v, v)
    return sp.radsimp(sp.expand(sum((a - b) ** 2 for a, b in zip(p, q))))
def ratio_is(a2, b2, n):   # |a| ÷ |b| = Φⁿ, from the squares
    if isinstance(a2, Q5): return a2 == b2 * nm.pw(2 * n)
    return sp.simplify(a2 - b2 * nm.PHI_S ** (2 * n)) == 0
def exact_collinear(a, b, c):
    if is_q5(a): return all(x == 0 for x in vcross(vsub(b, a), vsub(c, a)))
    return all(sp.simplify(x) == 0 for x in vcross(tuple(p - q for p, q in zip(b, a)), tuple(p - q for p, q in zip(c, a))))
def ptext(x):
    if is_q5(x): return '(' + ', '.join(nm.text(c) for c in x) + ')'
    return '(' + ', '.join(str(sp.nsimplify(c)) for c in x) + ')'
def ltext(q2):
    if isinstance(q2, Q5): return nm.len_text(q2)
    return str(sp.nsimplify(sp.sqrt(q2)))
def powtext(n): return 'Φ' + ('' if n == 1 else str(n).translate(nm.SUPW))

# ---------- the golden nest's cuts, and those the Golden tab shows, for "new or a copy" ----------
_GOLD, _SHOWN = None, None
def golden_points():
    global _GOLD
    if _GOLD is None:
        _GOLD = set()
        for L in nm.model(D, 'golden', 'star'):
            for p in L.f: _GOLD.add(key(p, 5))
    return _GOLD
def shown_lines():
    """The lines the Golden tab draws now (its line aspects and the rules of its planes), every copy under Ih, as sets of points."""
    global _SHOWN
    if _SHOWN is None:
        _SHOWN = []
        for a in D['golden']['aspects']:
            if a['kind'] not in ('line', 'plane'): continue
            P = [tuple(float(sp.N(nm.ex(t), 30)) for t in q) for _, q in a['points']]
            groups = [list(range(len(P)))] if a['kind'] == 'line' else a['rules']
            for g in groups:
                for m in GROUPS['Ih']: _SHOWN.append({key(mv(m, P[i]), 5) for i in g})
    return _SHOWN
def novelty(fpts):
    """'shown' if the cut's three points (or the nest grown or shrunk by Φ³ steps) lie on a line the Golden tab shows,
    'nest' if they are corners of the golden nest, else 'new'."""
    G, best = golden_points(), 'new'
    for m in range(-3, 4):
        s = PHIF ** (-3 * m); ks = {key(tuple(c * s for c in p), 5) for p in fpts}
        if any(ks <= l for l in shown_lines()): return 'shown'
        if ks <= G: best = 'nest'
    return best

# ---------- one model ----------
def run(name, opt, out=print, planes=None):
    planes = '--no-planes' not in FLAGS if planes is None else planes
    L = nm.model(D, name, opt)
    pos = {}   # key → {f, x, tags}
    for Ly in L:
        for p, f in zip(Ly.pts, Ly.f):
            k = key(f)
            if k not in pos: pos[k] = {'f': f, 'x': p, 'tags': []}
            if Ly.key not in pos[k]['tags']: pos[k]['tags'].append(Ly.key)
    n_corners = len(pos)
    # where two edges of different solids cross, inside both
    n_cross = 0
    if '--no-crossings' not in FLAGS and all(Ly.exact is True for Ly in L):
        segs = []
        for Ly in L:
            for pi, P in enumerate(Ly.parts):
                for a, b in [(P[i], P[j]) for i, j in nm.edges_of(P)]: segs.append((Ly.key, pi, a, b, nm.fpt(a), nm.fpt(b)))
        for s1, s2 in itertools.combinations(segs, 2):
            if (s1[0], s1[1]) == (s2[0], s2[1]): continue
            A, B, C, Dd = s1[4], s1[5], s2[4], s2[5]
            u, w = fsub(B, A), fsub(Dd, C); n = fcross(u, w); nn = fdot(n, n)
            if nn < 1e-12 or abs(fdot(fsub(C, A), n)) > 1e-9 * math.sqrt(nn): continue
            t = fdot(fcross(fsub(C, A), w), n) / nn; v = fdot(fcross(fsub(C, A), u), n) / nn
            if not (1e-9 < t < 1 - 1e-9 and 1e-9 < v < 1 - 1e-9): continue
            ue, we = vsub(s1[3], s1[2]), vsub(s2[3], s2[2]); ne = vcross(ue, we)
            te = vdot(vcross(vsub(s2[2], s1[2]), we), ne) / vdot(ne, ne)
            X = vadd(s1[2], vmul(ue, te)); fx_ = nm.fpt(X); k = key(fx_)
            tag = '×'.join(sorted({s1[0], s2[0]})) if s1[0] != s2[0] else s1[0] + '×' + s1[0]
            if k in pos: continue   # a corner, or a crossing found already
            pos[k] = {'f': fx_, 'x': X, 'tags': [tag]}; n_cross += 1
    keys = list(pos); F = [pos[k]['f'] for k in keys]; X = [pos[k]['x'] for k in keys]; T = [pos[k]['tags'] for k in keys]
    idx = {k: i for i, k in enumerate(keys)}
    # the model's turns: those of Ih that keep every layer
    G = model_turns(L)
    gname = next((g for g in ('Ih', 'I', 'Th', 'T') if len(G) == len(GROUPS[g]) and all(any(nm._near(m, q) for q in GROUPS[g]) for m in G)), str(len(G)) + ' turns')
    out(f"\n== {name}:{opt} · " + ', '.join(f'{Ly.key} {len(Ly.pts)}' for Ly in L) + f" · {n_corners} corners, {n_cross} edge crossings · turns: {gname} ({len(G)})")
    # lines
    lines = {}
    for i, j in itertools.combinations(range(len(F)), 2):
        u = fsub(F[j], F[i]); u = canon_dir(tuple(c / fnorm(u) for c in u)); foot = fsub(F[i], tuple(c * fdot(F[i], u) for c in u))
        lines.setdefault(key(u, 5) + key(foot, 5), set()).update((i, j))
    found = []   # (cuts, members sorted)
    for mem in lines.values():
        if len(mem) < 3: continue
        mem = sorted(mem); u = fsub(F[mem[-1]], F[mem[0]])
        mem.sort(key=lambda i: fdot(F[i], u))
        cuts = []
        for a, b, c in itertools.combinations(range(len(mem)), 3):
            p, q, r = (mem[t] for t in (a, b, c))
            x, y = fnorm(fsub(F[q], F[p])), fnorm(fsub(F[r], F[q]))
            lo, sh, frm, to = (x, y, p, r) if x >= y else (y, x, r, p)
            for n in range(1, MAXPOW + 1):
                if abs(lo / sh - PHIF ** n) < 1e-9:
                    if exact_collinear(X[frm], X[q], X[to]) and ratio_is(d2(X[frm], X[q]), d2(X[q], X[to]), n): cuts.append((frm, q, to, n))
        if cuts: found.append((cuts, mem))
    # group into kinds (copies under the turns)
    kinds = {}
    for cuts, mem in found:
        imgs = set()
        for m in G: imgs.add(frozenset(key(mv(m, F[i])) for i in mem))
        canon = min(tuple(sorted(s)) for s in imgs)
        if canon not in kinds:
            nv = [novelty([F[c[0]], F[c[1]], F[c[2]]]) for c in cuts]
            kinds[canon] = {'cuts': cuts, 'mem': mem, 'count': len(imgs), 'nov': nv, 'new': any(v != 'shown' for v in nv), 'pts': [F[i] for i in mem]}
        else:   # keep the copy most to the top right (largest y, then x, then z of its middle)
            k0 = kinds[canon]; mid = lambda mm: tuple(sum(F[i][t] for i in mm) / len(mm) for t in (1, 0, 2))
            if mid(mem) > mid(k0['mem']): k0.update(cuts=cuts, mem=mem, pts=[F[i] for i in mem])
    new = [k for k in kinds.values() if k['new']]; old = [k for k in kinds.values() if not k['new']]
    out(f"lines with golden cuts: {len(kinds)} kinds ({sum(k['count'] for k in kinds.values())} lines); {len(new)} with cuts the Golden tab does not show yet, {len(old)} shown")
    found_out = []
    for k in sorted(new, key=lambda k: (-len(k['mem']), -k['count'])) + (sorted(old, key=lambda k: -len(k['mem'])) if '--copies' in FLAGS else []):
        mem = k['mem']; pl = {i: t for t, i in enumerate(mem)}
        pieces = [ltext(d2(X[mem[t]], X[mem[t + 1]])) for t in range(len(mem) - 1)]
        tag = 'shown' if not k['new'] else ('NEW  ' if 'new' in k['nov'] else 'nest ')
        out('  ' + tag + f" ×{k['count']}: " + ' · '.join('/'.join(T[i]) + ' ' + ptext(X[i]) for i in mem))
        out('       pieces ' + ' · '.join(pieces) + ' · cuts ' + ', '.join(f'{pl[a]}→{pl[b]}→{pl[c]} {powtext(n)}' + ('' if v == 'new' else ' (' + v + ')') for (a, b, c, n), v in zip(k['cuts'], k['nov'])))
        found_out.append({'points': [[T[i][0], [nm.text(c) if is_q5(X[i]) else str(c) for c in X[i]]] for i in mem], 'tags': [T[i] for i in mem], 'pieces': pieces,
                    'cuts': [{'from': pl[a], 'at': pl[b], 'to': pl[c], 'ratio': powtext(n)} for a, b, c, n in k['cuts']], 'count': k['count'], 'new': k['new'], 'novelty': k['nov']})
    # planes: through a point of each kind and two others
    reps, seen = [], set()
    for i in range(len(F)):
        if key(F[i]) in seen: continue
        reps.append(i); seen.update(key(mv(m, F[i])) for m in G)
    planes = {}
    if planes:
        corner_ix = [i for i in range(len(F)) if not any('×' in t for t in T[i])]
        for i in [r for r in reps if r in corner_ix]:
            for j, k_ in itertools.combinations([c for c in corner_ix if c != i], 2):
                n = fcross(fsub(F[j], F[i]), fsub(F[k_], F[i])); nn = fnorm(n)
                if nn < 1e-9: continue
                n = canon_dir(tuple(c / nn for c in n))
                planes.setdefault(key(n, 5) + (round(fdot(n, F[i]), 5) + 0.0,), [abs(fdot(n, F[i])), set()])[1].update((i, j, k_))
    pk = {}
    for off, mem in planes.values():
        layers = {t for i in mem for t in T[i]}
        if len(mem) < MIN_PLANE or len(layers) < 2: continue
        imgs = {frozenset(key(mv(m, F[i])) for i in mem) for m in G}
        canon = min(tuple(sorted(s)) for s in imgs)
        if canon in pk: continue
        pk[canon] = {'mem': sorted(mem), 'count': len(imgs), 'off': off, 'layers': sorted(layers)}
    if pk:
        out(f"planes with {MIN_PLANE}+ corners of 2+ layers: {len(pk)} kinds; the {min(N_PLANES, len(pk))} fullest:")
        for p in sorted(pk.values(), key=lambda p: (-len(p['mem']), p['off']))[:N_PLANES]:
            per = {}
            for i in p['mem']:
                for t in T[i]: per[t] = per.get(t, 0) + 1
            ms = set(p['mem']); inside = sum(len(k['cuts']) for k in kinds.values() if set(k['mem']) <= ms)
            out(f"  ×{p['count']}: {len(p['mem'])} corners, " + ', '.join(f'{v} {t}' for t, v in per.items()) + f" · {p['off']:.4f} from the center · golden cuts on its lines (one copy each kind): {inside}")
    # chains: edges and the three spheres of each centered solid
    vals = []
    for Ly in L:
        if len(Ly.parts) != 1 or len(Ly.pts) < 4: continue
        P = Ly.pts; c = [sum(f[t] for f in Ly.f) / len(P) for t in range(3)]
        if fnorm(c) > 1e-9 or max(fnorm(f) for f in Ly.f) - min(fnorm(f) for f in Ly.f) > 1e-9: continue   # one centered solid, corners on one sphere
        E = nm.edges_of(P) if Ly.exact is True else None
        if Ly.exact is True:
            e2 = d2(P[E[0][0]], P[E[0][1]]); R2 = vdot(P[0], P[0]); m = vmul(vadd(P[E[0][0]], P[E[0][1]]), Q5(1, 0) / 2); rho2 = vdot(m, m)
            f = nm.faces_of(P)[0]; r2 = f[2] * f[2] / vdot(f[1], f[1])
            vals += [(Ly.key, 'edge', e2), (Ly.key, 'R', R2), (Ly.key, 'ρ', rho2), (Ly.key, 'r', r2)]
        else:
            fl = Ly.f; ds = sorted(fnorm(fsub(a, b)) for a, b in itertools.combinations(fl, 2)); emin = ds[0]
            i0, j0 = next((i, j) for i, j in itertools.combinations(range(len(P)), 2) if abs(fnorm(fsub(fl[i], fl[j])) - emin) < 1e-9)
            e2 = d2(P[i0], P[j0]); R2 = d2(P[0], (0, 0, 0)); rho2 = sp.radsimp(sum(((a + b) / 2) ** 2 for a, b in zip(P[i0], P[j0])))
            vals += [(Ly.key, 'edge', e2), (Ly.key, 'R', R2), (Ly.key, 'ρ', rho2)]
    fv = [(a, b, float(v) if isinstance(v, Q5) else float(sp.N(v, 30)), v) for a, b, v in vals]
    pairs = []
    for x, y in itertools.permutations(fv, 2):
        if x[0] == y[0] or y[2] <= x[2] * (1 + 1e-9): continue
        for n in range(1, MAXPOW + 1):
            if abs(math.sqrt(y[2] / x[2]) - PHIF ** n) < 1e-9 and ratio_is(y[3], x[3], n): pairs.append((x, y, n))
    if pairs:
        step = {}
        for x, y, n in pairs:
            if n == 1: step.setdefault((x[0], x[1]), []).append(y)
        chains = []
        def walk(ch):
            nxt = step.get((ch[-1][0], ch[-1][1]), [])
            if not nxt: chains.append(ch)
            for y in nxt: walk(ch + [y])
        starts = {(y[0], y[1]) for v in step.values() for y in v}
        for x in fv:
            if (x[0], x[1]) in step and (x[0], x[1]) not in starts: walk([x])
        chains = [c for c in chains if len(c) >= 3]
        out(f"chains (each Φ times the last, 3 or more): {len(chains)}")
        for c in chains: out('  ' + ' → '.join(f'{a} {b} {ltext(v)}' for a, b, _, v in c))
        out('pairs in a Φ-power ratio: ' + '; '.join(f'{y[0]} {y[1]} ÷ {x[0]} {x[1]} = {powtext(n)}' for x, y, n in pairs))
    return {'model': name, 'option': opt, 'turns': gname, 'lines': found_out, 'kinds': list(kinds.values())}

def main():
    todo = []
    for a in (ARGS or ['all']):
        if a == 'all': todo += [(n, o) for n, (opts, _) in nm.MODELS.items() for o in opts]
        else:
            n, _, o = a.partition(':'); todo += [(n, o or nm.MODELS[n][1])]
    res = []
    for n, o in todo:
        if n in ('fill-cubes', 'fill-tetra'):
            print(f"\n== {n}:{o} · corners on a grid: every squared length is a whole number (in its own unit), so no two lengths are in a Φ-power ratio (Φ² is not a fraction). The search below confirms it for this size.")
        res.append(run(n, o))
    if '--json' in FLAGS: json.dump(res, open(OPT('--json', 'golden-found.json'), 'w'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    main()
