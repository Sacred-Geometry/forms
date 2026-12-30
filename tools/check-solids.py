#!/usr/bin/env python3
"""check-solids.py: checks for the Platonic Solids page. It reads every claim from data/platonic-solids.json.

What it reads (all as exact text, parsed by ex(): Φ, φ, √, ², ³, fractions):
  steps, coordinates, counts, spheres, sphereFactors, sharedSpheres, cycle, shortcutSpike  the golden nest (dodecahedron edge = 1)
  dihedral, tetrahedronInIcosahedron, cubeStacks, starTetrahedra, nineSquare, dodecahedra  the later claims
  duals, fiveCubes, fiveTetrahedra, goldenRectangles                           the extra nests
  golden                                                                       the Golden tab: lines, planes, edges and spheres of the nest

It builds the solids from the exact corner generators in the data and checks every claim against those corners:
edge lengths, where each solid touches the next (golden cuts, midpoints, shared corners), the three spheres of each solid,
the dihedral angles, the tetrahedron on an icosahedron face, cubes into a cube, tetrahedra into star tetrahedra
(lattice enumeration), dodecahedra round a dodecahedron, each dual pair (edges cross at their midpoints at right angles),
the five cubes (and their five tetrahedra) in the dodecahedron, and the three golden rectangles in the icosahedron.

Honest wording: the values are exact SymPy expressions (radicals), compared after evaluating to 30 digits at 1e-25;
the lattice counts are integer enumeration; the dodecahedra part is plain floating point to 1e-9.

Each section below runs on its own: a wrong claim that stops a section with an error prints one FAIL line for it and the
other sections still run (I7). Sections that need a name from a failed one fail the same way.

Run: python3 tools/check-solids.py [--json out.json] [--data path] [--time]   (exits 1 on any failed check)
"""
import sys, json, itertools, os, re, time
import sympy as sp

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = sys.argv[sys.argv.index('--data') + 1] if '--data' in sys.argv else os.path.join(HERE, '..', 'data', 'platonic-solids.json')
D = json.load(open(DATA, encoding='utf-8'))

PHI = (1 + sp.sqrt(5)) / 2          # capital Phi = 1.618...
phi = PHI - 1                       # small phi = 1/Phi = 0.618...
S5 = sp.sqrt(5)
fails = []
_clock = [time.time()]

SUP = {'⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9'}
def ex(text, **names):
    """Exact text from the data → SymPy: Φ φ √n √( ) ² ³ …, implicit products (2√5, Φ², aΦ/2), the letter a as an edge length."""
    s = str(text).strip().replace('−', '-').replace('×', '*').replace('·', '*')
    s = re.sub('[' + ''.join(SUP) + ']+', lambda m: '**' + ''.join(SUP[c] for c in m.group()), s)
    s = re.sub(r'√(\d+)', r'sqrt(\1)', s).replace('√(', 'sqrt(')
    s = s.replace('Φ', 'PHI ').replace('φ', 'phi ')
    toks = re.findall(r'\*\*|sqrt|PHI|phi|[A-Za-z]|\d+\.?\d*|[()+\-*/]', s)
    out = []
    for t in toks:
        if out:
            p = out[-1]
            if (p[0].isalnum() and p != 'sqrt' or p == ')') and (t[0].isalnum() or t == '('):
                out.append('*')
        out.append(t)
    return sp.sympify(''.join(out), locals={'PHI': PHI, 'phi': phi, **names})

def check(name, cond):
    dt = time.time() - _clock[0]; _clock[0] = time.time()
    print(('ok   ' if cond else 'FAIL ') + name + (f'   [{dt:.1f}s]' if '--time' in sys.argv else ''))
    if not cond: fails.append(name)

def mn(x):  # 30-digit value
    return sp.N(x, 30)

def near(a, b, tol=1e-25):
    return abs(mn(a - b)) < tol

def d(p, q):
    return sp.sqrt(sum((a - b) ** 2 for a, b in zip(p, q)))

def nv(v):
    return tuple(mn(x) for x in v)

def cyc(v):
    x, y, z = v
    return [(x, y, z), (z, x, y), (y, z, x)]

def signs(v):
    out = []
    for s in itertools.product([1, -1], repeat=3):
        out.append(tuple(a * b for a, b in zip(s, v)))
    return out

def uniq(pts):
    out, keys = [], set()
    for p in pts:
        k = tuple(round(float(mn(c)), 12) + 0.0 for c in p)
        if k not in keys:
            keys.add(k); out.append(tuple(sp.simplify(c) for c in p))
    return out

def edges(V, e):
    E = []
    for i, j in itertools.combinations(range(len(V)), 2):
        if near(d(V[i], V[j]), e):
            E.append((i, j))
    return E

def same_points(A, B, tol=1e-20):
    """Two lists of points hold the same points (each of A matches exactly one of B)."""
    if len(A) != len(B): return False
    used = set()
    for p in A:
        hit = [i for i, q in enumerate(B) if i not in used and all(abs(mn(a - b)) < tol for a, b in zip(p, q))]
        if len(hit) != 1: return False
        used.add(hit[0])
    return True

def unit(v):
    n = sp.sqrt(sum(x * x for x in v)); return tuple(x / n for x in v)

def dot(a, b): return sum(x * y for x, y in zip(a, b))
def cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def sub(a, b): return tuple(x - y for x, y in zip(a, b))

def faces_of(V):
    """The faces of a convex solid: each is {'idx': corner indices, 'n': outward unit normal, 'off': distance of its plane from the center}.
    Faces are found in floating point (the corners are well apart), their normals recomputed to 30 digits."""
    P = [[float(mn(c)) for c in p] for p in V]
    seen = set()
    for i, j, k in itertools.combinations(range(len(V)), 3):
        u = [P[j][t] - P[i][t] for t in range(3)]; w = [P[k][t] - P[i][t] for t in range(3)]
        n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
        L = sum(x * x for x in n) ** 0.5
        if L < 1e-9: continue
        n = [x / L for x in n]; off = sum(n[t] * P[i][t] for t in range(3))
        side = [sum(n[t] * p[t] for t in range(3)) - off for p in P]
        if any(s > 1e-9 for s in side) and any(s < -1e-9 for s in side): continue
        seen.add(tuple(m for m, s in enumerate(side) if abs(s) < 1e-9))
    out = []
    for on in sorted(seen):
        a, b, c = (nv(V[m]) for m in on[:3])
        n = unit(cross(sub(b, a), sub(c, a)))
        if dot(n, a) < 0: n = tuple(-x for x in n)
        out.append({'idx': on, 'n': n, 'off': dot(n, a)})
    return out

def _run_sections():
    """Run the checks between the markers one section (a '# ----' heading) at a time, so an error is a FAIL line, not a stop."""
    src = open(os.path.abspath(__file__), encoding='utf-8').read()
    head, rest = src.split('# ===== checks start =====\n', 1)
    body = rest.split('# ===== checks end =====\n', 1)[0]
    line = head.count('\n') + 1
    for part in re.split(r'(?m)^(?=# ----)', body):
        title = part.splitlines()[0].strip('# -').strip() if part.strip() else ''
        try:
            exec(compile('\n' * line + part, os.path.abspath(__file__), 'exec'), globals())
        except Exception as e:
            print(f'FAIL {title}: stopped by {type(e).__name__}: {e}')
            fails.append(title)
        line += part.count('\n')

def _finish():
    if '--json' in sys.argv and 'spheres' in globals():
        out = sys.argv[sys.argv.index('--json') + 1]
        json.dump({'spheres': [{'solid': l, 'touches': w, 'exact': str(r), 'value': float(mn(r))} for l, w, r in spheres], 'pairs': pairs}, open(out, 'w'), indent=1, ensure_ascii=False)
    print('\n' + ('all checks passed' if not fails else f'{len(fails)} FAILED'))
    sys.exit(1 if fails else 0)

if __name__ == '__main__':
    _run_sections()
    _finish()

# ===== checks start =====
# ---------- the data ----------
STEP = {s['n']: s for s in D['steps']}
E = {'icosahedron': ex(STEP[1]['edge']), 'octahedron': ex(STEP[2]['edge']), 'tetrahedron': ex(STEP[3]['edge']),
     'cube': ex(STEP[4]['edge']), 'dodecahedron': ex(STEP[5]['edge'])}
SMALL_TET = ex(STEP[3]['ways']['eight small'])      # the eight small tetrahedra on the octahedron's faces
SPIKE_SMALL, ICO2, SPIKE_GREAT, DODE3 = ex(STEP[6]['spike']), ex(STEP[7]['edge']), ex(STEP[8]['spike']), ex(STEP[9]['edge'])
check('data: the unit is the dodecahedron edge of step 5 (= 1), the nest has 9 steps, and the tetrahedron\'s one/star ways give the same edge',
      E['dodecahedron'] == 1 and len(D['steps']) == 9 and near(ex(STEP[3]['ways']['one']), E['tetrahedron']) and near(ex(STEP[3]['ways']['star']), E['tetrahedron']))

# ---------- the five solids, dodecahedron edge = 1, built from the corner generators in the data ----------
def corners(spec):
    base = tuple(ex(t) for t in spec['base'])
    gen = cyc(base) if spec['cyclic'] else [base]
    return uniq([p for g in gen for p in signs(g)])
C = D['coordinates']
cube = corners(C['cube'])
dode = uniq(cube + corners(C['dodecahedronExtra']))
octa = corners(C['octahedron'])
icosa = corners(C['icosahedron'])
tetA = [p for p in cube if mn(p[0] * p[1] * p[2]) > 0]          # one tetrahedron: alternate corners of the cube
tetB = [p for p in cube if mn(p[0] * p[1] * p[2]) < 0]          # its mirror: the star tetrahedron's second
solids = {'dodecahedron': dode, 'cube': cube, 'octahedron': octa, 'icosahedron': icosa, 'tetrahedron': tetA}
nC, nE = D['counts']['corners'], D['counts']['edges']
check('corners from the data: ' + ', '.join(f'{nC[k]} {k}' for k in solids) + ' (tetrahedron + mirror = 4 + 4)',
      all(len(solids[k]) == nC[k] for k in solids) and len(tetB) == nC['tetrahedron'] and all(p in dode for p in cube))

EDGES = {}
for k, V in solids.items():
    EDGES[k] = edges(V, E[k])
    check(f'{k}: edge {sp.nsimplify(E[k])} ~ {mn(E[k]):.6f}, {nE[k]} edges', len(EDGES[k]) == nE[k])
check('tetrahedron B (star) also has 6 edges of Phi*sqrt2', len(edges(tetB, E['tetrahedron'])) == 6)

# ---------- how each solid sits in the next ----------
# icosahedron corners cut the octahedron's edges in the golden ratio
oe = EDGES['octahedron']
cuts = 0
for i, j in oe:
    P, Q = nv(octa[i]), nv(octa[j])
    for v in icosa:
        v = nv(v)
        c = max(range(3), key=lambda c: abs(Q[c] - P[c]))
        t = (v[c] - P[c]) / (Q[c] - P[c])
        if all(abs(P[k] + t * (Q[k] - P[k]) - v[k]) < 1e-25 for k in range(3)) and 0 < t < 1:
            long, short = (t, 1 - t) if t > 0.5 else (1 - t, t)
            if abs(long / short - PHI) < 1e-25: cuts += 1
check('each icosahedron corner cuts an octahedron edge in the golden ratio (12 of 12 edges)', cuts == nE['octahedron'] == nC['icosahedron'])
mids = [tuple((tetA[i][c] + tetA[j][c]) / 2 for c in range(3)) for i, j in EDGES['tetrahedron']]
check('octahedron corners = the tetrahedron\'s edge midpoints', same_points(mids, octa))
check('octahedron corners = the cube\'s face centers', same_points([tuple(f['n'][k] * f['off'] for k in range(3)) for f in faces_of(cube)], octa))
check('tetrahedron corners are 4 of the cube\'s 8; its edges are the cube\'s face diagonals', all(p in cube for p in tetA) and near(E['tetrahedron'], E['cube'] * sp.sqrt(2)))
check('cube corners are 8 of the dodecahedron\'s 20; the cube\'s edges are the pentagons\' diagonals (Phi)', all(p in dode for p in cube) and near(E['cube'], PHI))
check('star tetrahedron: the two tetrahedra meet in the octahedron, hull = cube', near(E['tetrahedron'] / 2, E['octahedron']))
ofaces = faces_of(octa)
apex_ok = len(ofaces) == 8
for f in ofaces:
    t = tuple(f['n'][k] * (f['off'] + SMALL_TET * sp.sqrt(sp.Rational(2, 3))) for k in range(3))   # a regular tetrahedron's height on the face
    apex_ok = apex_ok and any(all(abs(mn(t[k] - q[k])) < 1e-25 for k in range(3)) for q in cube)
check('8 small tetrahedra (edge Phi/sqrt2) on the octahedron\'s faces reach the cube\'s 8 corners: the star tetrahedron', apex_ok and near(SMALL_TET, E['octahedron']))

# ---------- stellations (numeric at 30 digits from the exact corners) ----------
# small stellated dodecahedron: pentagonal pyramids on the 12 faces of the dodecahedron (edge 1), lateral edges Phi
tips12 = []
check_lat = True
for f in faces_of(dode):
    face = [nv(dode[m]) for m in f['idx']]
    c = tuple(sum(p[k] for p in face) / 5 for k in range(3))
    rc = d(c, face[0])
    tip = tuple(c[k] + sp.sqrt(SPIKE_SMALL ** 2 - rc ** 2) * f['n'][k] for k in range(3))
    tips12.append(nv(tip))
    check_lat = check_lat and all(abs(mn(d(tips12[-1], p) - SPIKE_SMALL)) < 1e-25 for p in face)
check('small stellated dodecahedron: every spike edge = Phi', check_lat and len(tips12) == 12)
ico2_e = min(mn(d(tips12[0], q)) for q in tips12[1:])
check('its 12 tips form an icosahedron of edge Phi^2 ~ 2.618', abs(ico2_e - mn(ICO2)) < 1e-25 and len(edges(tips12, ICO2)) == 30)
scale3 = ICO2 / E['icosahedron']
check('that icosahedron = the inner icosahedron x Phi^3 (same turn)', near(scale3, PHI ** 3) and all(any(abs(mn(d(t, tuple(scale3 * x for x in v)))) < 1e-25 for v in icosa) for t in tips12))
check('each spike face is a golden triangle: sides Phi on base 1 give a 36 deg apex (cos = Phi/2)', near((2 * SPIKE_SMALL ** 2 - E['dodecahedron'] ** 2) / (2 * SPIKE_SMALL ** 2), PHI / 2))

# great stellated dodecahedron: triangular pyramids on the 20 faces of the icosahedron Phi^2, lateral edges Phi^3
ico2 = tips12
E2 = set(edges(ico2, ICO2))
faces = [t for t in itertools.combinations(range(12), 3) if all(((x, y) in E2) for x, y in itertools.combinations(t, 2))]
check('icosahedron Phi^2 has 20 faces', len(faces) == 20)
tips20, ok = [], True
for f in faces:
    P = [ico2[i] for i in f]
    c = tuple(sum(p[k] for p in P) / 3 for k in range(3))
    u = unit(c)
    rc = d(c, P[0])
    t = nv(tuple(c[k] + sp.sqrt(SPIKE_GREAT ** 2 - rc ** 2) * u[k] for k in range(3)))
    tips20.append(t)
    ok = ok and all(abs(mn(d(t, p) - SPIKE_GREAT)) < 1e-25 for p in P)
check('great stellated dodecahedron: every spike edge = Phi^3 ~ 4.236', ok)
scale9 = DODE3 / E['dodecahedron']
check('its 20 tips form a dodecahedron of edge Phi^3 = the first dodecahedron x Phi^3', near(scale9, PHI ** 3) and all(any(abs(mn(d(t, tuple(scale9 * x for x in v)))) < 1e-25 for v in dode) for t in tips20))

# the short way round: the great stellation of the inner icosahedron lands on the dodecahedron's corners
SH = ex(D['shortcutSpike'])
ok = True
for f in faces_of(icosa):
    P = [nv(icosa[m]) for m in f['idx']]
    c = tuple(sum(p[k] for p in P) / 3 for k in range(3))
    rc = d(c, P[0])
    t = tuple(c[k] + sp.sqrt(SH ** 2 - rc ** 2) * f['n'][k] for k in range(3))
    ok = ok and any(abs(mn(d(t, v))) < 1e-25 for v in dode)
check(f'great stellation of the inner icosahedron (spikes {SH}) has its 20 tips on the dodecahedron\'s corners', ok)
cy = D['cycle']
check('the cycle: the dodecahedron of step 9 is the one of step 5 times ' + cy['length'] + ' (and ' + cy['note'] + '); areas ×' + cy['area'] + ', volumes ×' + cy['volume'],
      near(scale9, ex(cy['length'])) and near(scale9 ** 2, ex(cy['area'])) and near(scale9 ** 3, ex(cy['volume'])) and near(ex(cy['note'].split('=')[0]), ex(cy['note'].split('=')[1])))

# ---------- spheres: through the corners (R), touching the edges (rho), touching the faces (r) ----------
F = {k: tuple(ex(t, a=1) for t in D['spheres'][k]) for k in solids}
seq = [('icosahedron', 'icosahedron', E['icosahedron']), ('octahedron', 'octahedron', E['octahedron']), ('tetrahedron', 'tetrahedron', E['tetrahedron']),
       ('cube', 'cube', E['cube']), ('dodecahedron', 'dodecahedron', E['dodecahedron']), ('icosahedron', 'icosahedron Φ²', ICO2), ('dodecahedron', 'dodecahedron Φ³', DODE3)]
spheres = []
for kind, label, e in seq:
    for which, f in zip(('corners', 'edges', 'faces'), F[kind]):
        spheres.append((label, which, sp.radsimp(sp.simplify(e * f))))
ok_R = ok_rho = ok_r = True
for k, V in solids.items():
    ok_R = ok_R and all(near(d((0, 0, 0), p), E[k] * F[k][0]) for p in V)
    ok_rho = ok_rho and all(near(sp.sqrt(sum(((V[i][c] + V[j][c]) / 2) ** 2 for c in range(3))), E[k] * F[k][1]) for i, j in EDGES[k])
    fk = faces_of(V)
    ok_r = ok_r and all(near(f['off'], E[k] * F[k][2]) for f in fk)
check('sphere through the corners matches the coordinates for all five', ok_R)
check('sphere touching the edges (at their midpoints) matches the coordinates for all five', ok_rho)
check('sphere touching the faces matches the coordinates for all five', ok_r)
KAPPA = sp.sqrt(PHI * S5)
SF = D['sphereFactors']
def factor(v):
    p, q, r, s5, k = v
    return PHI ** p * sp.sqrt(2) ** q * sp.sqrt(3) ** r * S5 ** s5 * KAPPA ** k
check('sphereFactors: each exact factor [p, q, r, s, k] equals its formula text in spheres, for all five solids (the page computes the spheres from these)',
      all(len(SF[k]) == 3 and all(near(factor(v), f) for v, f in zip(SF[k], F[k])) for k in solids))
check('sphereFactors: κ = √(Φ√5) = √(2 + Φ), and κ² = Φ√5 so k is 0 or 1 in every factor', near(KAPPA ** 2, 2 + PHI) and all(v[4] in (0, 1) for k in solids for v in SF[k]))

def golden_power(x):
    for k in range(-9, 10):
        if abs(mn(x - PHI ** k)) < 1e-25:
            return k
    return None

pairs = []
for (l1, w1, r1), (l2, w2, r2) in itertools.combinations(spheres, 2):
    k = golden_power(r2 / r1) if mn(r2) >= mn(r1) else golden_power(r1 / r2)
    if k is not None:
        pairs.append({'a': f'{l1} · {w1}', 'b': f'{l2} · {w2}', 'power': k, 'ra': str(r1), 'rb': str(r2)})
print('\nspheres (radius, dodecahedron edge = 1):')
for l, w, r in spheres:
    print(f'  {l:18s} {w:8s} {str(r):40s} {mn(r):.6f}')
print(f'\n{len(pairs)} sphere pairs whose radii are equal or a whole power of Phi apart:')
for p in pairs:
    print(f"  {p['a']:30s} {p['b']:30s} Phi^{p['power']}")
print()

radius_of = {(l, w): r for l, w, r in spheres}
def sphere_named(name):
    solid, which = name.rsplit(' ', 1)
    return radius_of[(solid, which)]
ok_sh = True
for g in D['sharedSpheres']:
    R = ex(g['radius'])
    ok_sh = ok_sh and all(near(sphere_named(s), R) for s in g['spheres'])
    for fac, other in g.get('times', {}).items():
        ok_sh = ok_sh and near(R * ex(fac), sphere_named(other))
check('shared spheres from the data: ' + '; '.join(g['radius'] for g in D['sharedSpheres']) + ' each match the radii above (and the "times" lines)', ok_sh)
zero_pairs = {frozenset((p['a'], p['b'])) for p in pairs if p['power'] == 0}
key_of = lambda name: ' · '.join(name.rsplit(' ', 1))
check('every pair of spheres inside a shared-sphere group is among the equal-radius pairs found above',
      all(frozenset((key_of(a), key_of(b))) in zero_pairs for g in D['sharedSpheres'] for a, b in itertools.combinations(g['spheres'], 2)))

# ---------- dihedral angles: exact cosines from the data, checked against the faces of the coordinates ----------
dih = {k: ex(D['dihedral'][k]['cos']) for k in solids}
deg = lambda c: sp.N(sp.acos(c) * 180 / sp.pi, 20)
ok_dc = True
for k, V in solids.items():
    fk = faces_of(V)
    adj = [(a, b) for a, b in itertools.combinations(fk, 2) if len(set(a['idx']) & set(b['idx'])) == 2]
    ok_dc = ok_dc and len(adj) == nE[k] and all(near(-dot(a['n'], b['n']), dih[k]) for a, b in adj)
check('dihedral cosines of the data (1/3, 0, −1/3, −1/√5, −√5/3) equal the angle between every pair of neighboring faces of each solid', ok_dc)
check('dihedral angles ' + ', '.join(f"{k} {D['dihedral'][k]['deg']}°" for k in ('tetrahedron', 'cube', 'octahedron', 'dodecahedron', 'icosahedron')) + ' (to 3 places)',
      all(abs(float(deg(dih[k])) - D['dihedral'][k]['deg']) < 5e-4 for k in solids))
check('tetrahedron + octahedron dihedral angles add to exactly 180° (cosines are opposite), so two of each fill 360° around an edge',
      near(dih['tetrahedron'] + dih['octahedron'], 0) and abs(mn(sp.acos(dih['tetrahedron']) + sp.acos(dih['octahedron']) - sp.pi)) < 1e-25
      and abs(mn(2 * sp.acos(dih['tetrahedron']) + 2 * sp.acos(dih['octahedron']) - 2 * sp.pi)) < 1e-25)
gap = D['dihedral']['threeDodecahedraGap']
check(f'dodecahedron: three round an edge leave 360° − 3·116.565° = {gap}°; four would need more than 360°, so 3 do not close up flat',
      abs(float(360 - 3 * deg(dih['dodecahedron'])) - gap) < 1e-3 and 4 * deg(dih['dodecahedron']) > 360)
c120 = D['dihedral']['cell120']
# the spherical dodecahedra of the radial projection of {5,3,3} onto S^3 have dihedral 2π/3 (three round an edge);
# the Euclidean 4D polytope's own hyperdihedral angle is a different number (144°) and is not tested here
check(f"120-cell projected on S^3: three spherical dodecahedra at an edge have dihedral {c120['sphericalDihedral']}° (360°/3); flat they have 116.565° ({c120['sphericalAngleDifference']}° short)",
      abs(float(c120['sphericalDihedral'] - deg(dih['dodecahedron'])) - c120['sphericalAngleDifference']) < 5e-4 and c120['sphericalDihedral'] == 360 / 3)

# ---------- the tetrahedron in the icosahedron ----------
TI = D['tetrahedronInIcosahedron']
# One tetrahedron on an icosahedron face (edge a = 1): where does its tip land?
h_tet = sp.sqrt(sp.Rational(2, 3))                       # height of a regular tetrahedron, edge 1
r_ico = F['icosahedron'][2]                              # icosahedron's face-to-center distance, edge 1
R_ico = F['icosahedron'][0]                              # icosahedron's corner-to-center distance, edge 1
over = h_tet - r_ico
check(f"regular tetrahedron on an icosahedron face: its tip passes the center by {TI['overshoot']} edges",
      near(over, ex(TI['overshoot'])))
check(f"that overshoot is {TI['overshootValue']} edges and positive (tetrahedron {TI['tetrahedronHeightValue']} tall, center {TI['centerDistanceValue']} from the face)",
      abs(mn(over) - TI['overshootValue']) < 5e-5 and mn(over) > 0 and abs(mn(h_tet) - TI['tetrahedronHeightValue']) < 5e-5 and abs(mn(r_ico) - TI['centerDistanceValue']) < 5e-5)
# The squat version: base = the face, tip = the center. Its three sloping edges are the icosahedron's circumradius.
fv = [(0, 0, 0), (1, 0, 0), (sp.Rational(1, 2), sp.sqrt(3) / 2, 0)]
cen_f = tuple(sum(p[k] for p in fv) / 3 for k in range(3))
tip = (cen_f[0], cen_f[1], r_ico)
check(f"squat tetrahedron (tip at the center): its three sloping edges all equal the icosahedron's circumradius {TI['circumradius']} = {TI['circumradiusValue']}",
      all(near(d(tip, p), R_ico) for p in fv) and near(R_ico, ex(TI['circumradius'])) and abs(mn(R_ico) - TI['circumradiusValue']) < 5e-5)
face_area = sp.sqrt(3) / 4
vol_ico = ex(TI['volume'])                               # icosahedron volume, edge 1
check(f"{TI['count']} squat tetrahedra (face × center) fill the icosahedron: {TI['count']}·(1/3)·(√3/4)·(Φ²/(2√3)) = {TI['volume']}",
      near(TI['count'] * sp.Rational(1, 3) * face_area * r_ico, vol_ico) and TI['count'] == len(faces_of(icosa)))

# ---- cubes into a cube: n³ cubes in shells; odd n has a cube at the center, even n a point where eight meet ----
ok_c = True
for n in D['cubeStacks']['n']:
    cubes = [(i, j, k) for i in range(n) for j in range(n) for k in range(n)]
    shells = {}
    for c in cubes:
        s = min(min(x, n - 1 - x) for x in c)
        shells[s] = shells.get(s, 0) + 1
    ok_c = ok_c and len(cubes) == n ** 3 and sum(shells.values()) == n ** 3
    ok_c = ok_c and all(shells[s] == (n - 2 * s) ** 3 - max(0, n - 2 * s - 2) ** 3 for s in shells)
    ctr = (sp.Rational(n, 2),) * 3                        # the center, in cube-edge units from a corner
    touching = [c for c in cubes if all(c[k] <= ctr[k] <= c[k] + 1 for k in range(3))]
    ok_c = ok_c and (len(touching) == 1 if n % 2 else len(touching) == 8)
nn_ = D['cubeStacks']['n']
check(f'cube stack n = {nn_[0]}…{nn_[-1]}: n³ cubes in shells; the center lies inside 1 cube for odd n and on a point shared by 8 cubes for even n', ok_c)

# the counts the page shows come from the data: n³, the cubes in each shell (center first) and the cubes the next shell out adds
CS = D['cubeStacks']
ok_sh_ = len(CS['total']) == len(CS['shells']) == len(CS['nextShell']) == len(nn_)
for n, tot, shl, nxt in zip(nn_, CS['total'], CS['shells'], CS['nextShell']):
    cubes_ = [(i, j, k) for i in range(n) for j in range(n) for k in range(n)]
    cnt_ = {}
    for c in cubes_:
        s_ = min(min(x, n - 1 - x) for x in c)
        cnt_[s_] = cnt_.get(s_, 0) + 1
    ok_sh_ = ok_sh_ and tot == n ** 3 == len(cubes_) and shl == [cnt_[s_] for s_ in sorted(cnt_, reverse=True)] and nxt == (n + 2) ** 3 - n ** 3
check('cube stacks: totals n³, cubes per shell (center first) and the next shell out, for n = ' + ', '.join(map(str, nn_)) + ': ' + ' | '.join(f'{n}: {"+".join(map(str, sh_))} (next +{x})' for n, sh_, x in zip(nn_, CS['shells'], CS['nextShell'])), ok_sh_)

# ---- tetrahedra into a star tetrahedron: counts of unit tetrahedra and octahedra ----
def honeycomb(f):
    """A tetrahedron of edge f (even) cut into unit tetrahedra and octahedra of the tetrahedral-octahedral honeycomb.
    Corners of the lattice: integer points with an even coordinate sum, nearest neighbors √2 apart (so unit edge = √2 here).
    Returns for the tetrahedron A (0,0,0),(f,f,0),(f,0,f),(0,f,f) and its mirror B (f,0,0),(0,f,0),(0,0,f),(f,f,f) the whole cells inside."""
    inA = lambda p: p[0] + p[1] - p[2] >= 0 and p[0] - p[1] + p[2] >= 0 and -p[0] + p[1] + p[2] >= 0 and p[0] + p[1] + p[2] <= 2 * f
    inB = lambda p: p[0] + p[1] + p[2] >= f and p[0] + p[1] - p[2] <= f and p[0] - p[1] + p[2] <= f and -p[0] + p[1] + p[2] <= f
    octs, tets = {'A': set(), 'B': set()}, {'A': set(), 'B': set()}
    unit = [(1, 0, 0), (0, 1, 0), (0, 0, 1)]
    rng = range(-3, f + 4)
    for x in rng:
        for y in rng:
            for z in rng:
                if (x + y + z) % 2 == 0: continue                       # octahedron centers: odd coordinate sum
                verts = [tuple(c + s * (i == k) for k, c in enumerate((x, y, z))) for i in range(3) for s in (1, -1)]
                for tag, inside in (('A', inA), ('B', inB)):
                    if all(inside(v) for v in verts): octs[tag].add((x, y, z))
                for s in itertools.product((1, -1), repeat=3):
                    t = frozenset([(x + s[0], y, z), (x, y + s[1], z), (x, y, z + s[2]), (x + s[0], y + s[1], z + s[2])])
                    for tag, inside in (('A', inA), ('B', inB)):
                        if all(inside(v) for v in t): tets[tag].add(t)
    return octs, tets
from math import comb
ST = D['starTetrahedra']
ok_t = ok_s = ok_id = True
rows = []
for f in ST['f']:
    octs, tets = honeycomb(f)
    T, O = len(tets['A']), len(octs['A'])
    ok_t = ok_t and (T, O) == (comb(f + 2, 3) + comb(f, 3), comb(f + 1, 3)) and T + 4 * O == f ** 3
    ok_id = ok_id and len(tets['B']) == T and len(octs['B']) == O
    uT, uO = len(tets['A'] | tets['B']), len(octs['A'] | octs['B'])
    iT, iO = len(tets['A'] & tets['B']), len(octs['A'] & octs['B'])
    ok_s = ok_s and (uT + 4 * uO) * 2 == 3 * f ** 3 and (iT + 4 * iO) * 2 == f ** 3
    rows.append((f, T, O, uT, uO, iT, iO))
fl = ST['f']
check(f'tetrahedron of edge f = {fl[0]}…{fl[-1]} (even): f³ unit tetrahedra of volume = T tetrahedra + 4·O octahedra, with (T, O) = (C(f+2,3)+C(f,3), C(f+1,3)): '
      + ' '.join(f'({t},{o})' for t, o in zip(ST['T'], ST['O'])), ok_t and [r[1] for r in rows] == ST['T'] and [r[2] for r in rows] == ST['O'])
check('its mirror tetrahedron (the other half of the star) has the same counts', ok_id)
check(f'star tetrahedron (two interlaced, edge f): volume 3f³/2 unit tetrahedra, of which f³/2 is the shared octahedron, f = {fl[0]}…{fl[-1]}', ok_s)
check('the shared octahedron of the star holds (T, O) = ' + ' '.join(f'({t},{o})' for t, o in ST['shared']) + f' unit cells for f = {fl[0]}…{fl[-1]}, as the page shows',
      [(r[5], r[6]) for r in rows] == [tuple(x) for x in ST['shared']])
fs = sp.Symbol('f')
check('identity f³ = C(f+2,3) + C(f,3) + 4·C(f+1,3) for every f (polynomial identity, symbolic)',
      sp.simplify(sp.expand_func(sp.binomial(fs + 2, 3) + sp.binomial(fs, 3) + 4 * sp.binomial(fs + 1, 3)) - fs ** 3) == 0)
# the center of the star is the tetrahedron's centroid (m, m, m) with m = f/2: a lattice point where 12 cells' corners meet when m is even,
# the middle of an octahedron when m is odd
ok_p = True
for f in (2, 4, 6, 8, 10, 12, 14, 16):
    m = f // 2
    is_corner = (3 * m) % 2 == 0
    nn = [(i, j, k) for i in range(-2, 3) for j in range(-2, 3) for k in range(-2, 3) if i * i + j * j + k * k == 2 and (i + j + k) % 2 == 0]
    ok_p = ok_p and (is_corner == (m % 2 == 0)) and (len(nn) == 12)
check('star center: m = f/2 even → a lattice corner with 12 nearest neighbors (vector equilibrium); m odd → the middle of an octahedron', ok_p)
SE = ST['series']
check('series from the page: f = ' + ', '.join(map(str, SE['odd']['f'])) + ' give ' + ', '.join(map(str, SE['odd']['cubes'])) + '; f = ' + ', '.join(map(str, SE['even']['f'])) + ' give ' + ', '.join(map(str, SE['even']['cubes']))
      + '; doubling ' + ', '.join(map(str, SE['doubling']['f'])) + ' gives ' + ', '.join(map(str, SE['doubling']['cubes'])),
      all([f ** 3 for f in SE[k]['f']] == SE[k]['cubes'] for k in ('odd', 'even', 'doubling')))

# ---- the Nine Square circle and sphere: a 3×3 grid of edges centered on the model's axis, in every cube stack and star tetrahedron ----
# Each model is searched for square grids of real edges in the planes across one axis (y = c), centered on that axis: 4 × 4 grid points
# g·(±3/2, ±1/2) along the plane's two edge directions, every one a corner of the model and every grid segment a drawn edge.
# The case shown is the grid nearest the center (then the smallest g). On it the Nine Square circle has radius² = 10g²/4 (g edges a square)
# and meets 8 of the model's corners, where the inner grid lines reach the outer square; the sphere through it has radius² = 10g²/4 + c².
NS = D['nineSquare']
ok_rc = sp.simplify(ex(NS['circle']) ** 2 - sp.Rational(5, 2)) == 0
def cube_model(n):
    h = sp.Rational(n, 2)
    pts = set(itertools.product([sp.Rational(2 * i - n, 2) for i in range(n + 1)], repeat=3))
    def seg(p, q):   # a cube edge: neighbors one apart along an axis, both corners in the model
        return p in pts and q in pts and sum(abs(a - b) for a, b in zip(p, q)) == 1
    return pts, seg, [(1, 0, 0), (0, 0, 1)], sp.Integer(1), [sp.Rational(2 * i - n, 2) for i in range(n + 1)]
def star_model(f):
    m = f // 2
    inA = lambda p: all(s_ >= -m for s_ in (p[0] + p[1] + p[2], p[0] - p[1] - p[2], -p[0] + p[1] - p[2], -p[0] - p[1] + p[2]))
    inB = lambda p: all(s_ <= m for s_ in (p[0] + p[1] + p[2], p[0] - p[1] - p[2], -p[0] + p[1] - p[2], -p[0] - p[1] + p[2]))
    pts = set(p for p in itertools.product(range(-m, m + 1), repeat=3) if (sum(p) + m) % 2 == 0 and (inA(p) or inB(p)))
    def seg(p, q):   # a honeycomb edge (√2 apart in lattice units = 1 small edge) with both ends in the same tetrahedron
        return p in pts and q in pts and sum((a - b) ** 2 for a, b in zip(p, q)) == 2 and ((inA(p) and inA(q)) or (inB(p) and inB(q)))
    return pts, seg, [(1, 0, 1), (1, 0, -1)], sp.sqrt(2), list(range(-m, m + 1))   # lattice units: a small edge is √2, so scale by 1/√2
def grid_cases(model):
    pts, seg, (u, v), unit_, planes = model
    out = []
    for g in (1, 2, 3):
        for c in planes:
            ts = [sp.Rational(k * g, 2) for k in (-3, -1, 1, 3)]
            P = {(s, t): tuple(s * u[i] + t * v[i] + (c if i == 1 else 0) for i in range(3)) for s in ts for t in ts}
            if not all(tuple(sp.nsimplify(x) for x in q) in pts for q in P.values()): continue
            ok = True
            for s in ts:   # every small segment of the four lines each way
                for k in range(3):
                    for a_, b_ in ((P[(s, ts[k])], P[(s, ts[k + 1])]), (P[(ts[k], s)], P[(ts[k + 1], s)])):
                        steps = g
                        for j in range(steps):
                            p0 = tuple(a_[i] + (b_[i] - a_[i]) * sp.Rational(j, steps) for i in range(3)); p1 = tuple(a_[i] + (b_[i] - a_[i]) * sp.Rational(j + 1, steps) for i in range(3))
                            ok = ok and seg(p0, p1)
            if ok: out.append((abs(c) / unit_, g, c))
    return sorted(out, key=lambda x: (x[0], x[1]))
sizes = {'cubes': D['cubeStacks']['n'], 'star': D['starTetrahedra']['f']}
found = {}
for kind, L in sizes.items():
    for n in L:
        cs = grid_cases(cube_model(n) if kind == 'cubes' else star_model(n))
        found[(kind, n)] = cs[0] if cs else None
claimed = {(c['model'], c.get('n', c.get('f'))): c for c in NS['cases']}
check('Nine Square grids: of the cube stacks ' + ', '.join(map(str, sizes['cubes'])) + ' and the star tetrahedra ' + ', '.join(map(str, sizes['star']))
      + ', these have a 3×3 grid of edges centered on the axis: cubes ' + ', '.join(str(k[1]) for k in claimed if k[0] == 'cubes') + '; stars ' + ', '.join(str(k[1]) for k in claimed if k[0] == 'star')
      + ' (none in cubes ' + ', '.join(map(str, NS['none']['cubes'])) + ', stars ' + ', '.join(map(str, NS['none']['star'])) + ')',
      ok_rc and set(k for k, v in found.items() if v) == set(claimed) and set(k for k, v in found.items() if not v) == {('cubes', n) for n in NS['none']['cubes']} | {('star', f) for f in NS['none']['star']})
for key, c in claimed.items():
    kind, n = key
    model = cube_model(n) if kind == 'cubes' else star_model(n)
    pts, seg, (u, v), unit_, planes = model
    lay, g, cpl = found[key]
    r2 = sp.nsimplify(c['radiusSquared']); circ2 = sp.Rational(10 * g * g, 4)
    on_s = [p for p in pts if sum(x * x for x in p) / unit_ ** 2 == r2]
    on_c = [p for p in pts if p[1] == cpl and sum(x * x for x in p) / unit_ ** 2 == r2]
    ok = (c['grid'] == g and sp.simplify(ex(c['layer']) - lay) == 0 and sp.simplify(ex(c['radius']) ** 2 - r2) == 0 and r2 == circ2 + lay ** 2
          and len(on_s) == c['points'] and len(on_c) == NS['circlePoints'])
    if kind == 'star' and n in (6, 12):   # at the thirds of the center octahedron's edges
        m = n // 2
        ok = ok and all(sum(abs(x) for x in p) == m and sorted(abs(x) for x in p)[0] == 0 and sorted(abs(x) for x in p)[1] * 3 == m for p in on_s)
    check(f'Nine Square in the {kind} {n}: grid {g} edge(s) a square, {lay} from the center; its circle r² = {circ2} meets {len(on_c)} corners; the sphere r² = {r2} ({c["radius"]}) meets {len(on_s)} corners of the model', ok)

# ---- the golden ruler of the Nine Square page on each grid (data nineSquare.ruler, S12) ----
# On a grid of g edges a square the ruler's marks ±1, ±√5, ±3 sit m·g/2 edges from the grid's center on the grid's two center lines (scale 1), its two
# diagonals (scale √2: the point (m, ±m)) and its four inner grid lines (scale 1: the point (±1, m) or (m, ±1)). The positions are built here from the model's
# lattice, apart from the page's code, and every length is measured in edges. Each case's `grids` list is searched again.
def ruler_section():   # in a function so its names stay out of the later sections
    RU = NS['ruler']
    RM = [ex(m) for m in ['-3', '-√5', '-1', '1', '√5', '3']]
    RSTEP = {'one': ex('1'), 'phi': ex('φ'), 'phi2': ex('φ²')}
    cuts_ok = all(sp.simplify(ex(k['long']) / ex(k['short']) - PHI) == 0 and ex(k['long']) > ex(k['short']) for k in RU['cuts'])
    # the cuts as lengths in grid squares: half the difference of the marks (a grid square is 2 on the Nine Square page's coordinates)
    cuts_ok = cuts_ok and all(sp.simplify(sorted([(ex(k['at']) - ex(k['from'])) / 2, (ex(k['to']) - ex(k['at'])) / 2], reverse=True)[0] - ex(k['long'])) == 0
                              and sp.simplify(sorted([(ex(k['at']) - ex(k['from'])) / 2, (ex(k['to']) - ex(k['at'])) / 2])[0] - ex(k['short'])) == 0 for k in RU['cuts'])
    check('Golden ruler: every cut in the data has long ÷ short = Φ, the pieces the marks\' differences in grid squares', cuts_ok)
    steps_ok = all(sp.simplify((ex(s['to']) - ex(s['from'])) / 2 - ex(s['squares'])) == 0 and sp.simplify(ex(s['squares']) - RSTEP[s['step']]) == 0 for s in RU['steps'])
    check('Golden ruler: steps one (−1…1), φ (1…√5), φ² (√5…3) are 1, φ, φ² grid squares (half the difference of the marks)', steps_ok)
    LINES = {'axes': (sp.Integer(1), lambda L: [(L, 0), (0, L)]), 'diagonals': (sp.sqrt(2), lambda L: [(L, L), (L, -L)]),
             'inner': (sp.Integer(1), lambda L: [(1, L), (-1, L), (L, 1), (L, -1)])}
    sphere_touch = {}
    for key, c in claimed.items():
        kind, n = key
        pts, seg, (u, v), unit_, planes = cube_model(n) if kind == 'cubes' else star_model(n)
        lay, g, cpl = found[key]
        r2 = sp.nsimplify(c['radiusSquared'])
        def at(a, b):   # the point (a, b) of the Nine Square page on this grid, in lattice units
            return tuple(sp.simplify((a * sp.Rational(g, 2)) * u[i] + (b * sp.Rational(g, 2)) * v[i] + (cpl if i == 1 else 0)) for i in range(3))
        edges = lambda P, Q: sp.simplify(sp.sqrt(sum((P[i] - Q[i]) ** 2 for i in range(3))) / unit_)   # a distance in edges
        ok_len = True; touch = set()
        for lk, (scale, fl) in LINES.items():
            for idx in range(len(fl(0))):
                line = [at(*fl(L)[idx]) for L in RM]
                for (la, lb), (pa, pb) in zip(zip(RM, RM[1:]), zip(line, line[1:])):   # consecutive marks: the steps, 1, φ, φ², φ, φ²... (in grid squares times g · scale)
                    sq = sp.simplify((lb - la) / 2)
                    ok_len = ok_len and sp.simplify(edges(pa, pb) - g * scale * sq) == 0
                for L, P in zip(RM, line):
                    if sp.simplify(sum(x * x for x in P) / unit_ ** 2 - r2) == 0: touch.add((lk, str(abs(L)), P in pts))
        for k in RU['cuts']:   # the cut's pieces in edges, on every line
            for lk, (scale, fl) in LINES.items():
                for idx in range(len(fl(0))):
                    P0, P1, P2 = [at(*fl(ex(m))[idx]) for m in (k['from'], k['at'], k['to'])]
                    ok_len = ok_len and sp.simplify(edges(P0, P1) - g * scale * ex(k['long' if ex(k['at']) - ex(k['from']) > ex(k['to']) - ex(k['at']) else 'short'])) == 0
                    ok_len = ok_len and sp.simplify(edges(P1, P2) - g * scale * ex(k['short' if ex(k['at']) - ex(k['from']) > ex(k['to']) - ex(k['at']) else 'long'])) == 0
                    ok_len = ok_len and sp.simplify(max(edges(P0, P1), edges(P1, P2)) / min(edges(P0, P1), edges(P1, P2)) - PHI) == 0
        sphere_touch[key] = touch
        # √5 on a diagonal is on the circle (radius² 10g²/4 from the grid's center) and the sphere, and is not a corner of the model; the 3 mark on an inner line is a corner
        d5 = at(S5, S5); d5c = sp.simplify((sum((d5[i] - (cpl if i == 1 else 0)) ** 2 for i in range(3))) / unit_ ** 2 - sp.Rational(10 * g * g, 4)) == 0
        ok_len = ok_len and d5c and d5 not in pts and at(1, 3) in pts and at(3, 1) in pts
        check(f'Golden ruler in the {kind} {n}: marks along the 8 lines of the grid (g = {g}) are g·scale·(1, φ, φ², φ, φ²) edges apart, each cut is Φ : 1 on every line, the diagonal √5 mark is on the circle and not a corner', ok_len)
        check(f'Golden ruler in the {kind} {n}: the marks on the sphere are only the √5 marks of the diagonals (not corners) and the 3 marks of the inner lines (corners)',
              touch == {('diagonals', 'sqrt(5)', False), ('inner', '3', True)})
        # the sphere's own corners carry no golden cut: no three collinear, and every squared chord is rational, so no ratio of two chords is Φ (Φ² is irrational)
        on_s = [tuple(sp.nsimplify(x) for x in p) for p in pts if sum(x * x for x in p) / unit_ ** 2 == r2]
        no3 = True
        for A_, B_, C_ in itertools.combinations(on_s, 3):
            w1 = [B_[i] - A_[i] for i in range(3)]; w2 = [C_[i] - A_[i] for i in range(3)]
            if all(sp.simplify(x) == 0 for x in (w1[1] * w2[2] - w1[2] * w2[1], w1[2] * w2[0] - w1[0] * w2[2], w1[0] * w2[1] - w1[1] * w2[0])): no3 = False
        d2s = sorted({sp.nsimplify(sum((P[i] - Q[i]) ** 2 for i in range(3)) / unit_ ** 2) for P, Q in itertools.combinations(on_s, 2)})
        rat = all(x.is_rational for x in d2s) and all(not sp.simplify(a_ / b_ - PHI ** 2).is_zero for a_ in d2s for b_ in d2s)
        check(f'Golden ruler in the {kind} {n}: the {len(on_s)} corners of the sphere have no three in a line and none of their {len(d2s)} chord lengths are in the ratio Φ (squares rational, Φ² is not)', no3 and rat)
        # the grids list
        allg = []
        for l_, g_, c_ in grid_cases(cube_model(n) if kind == 'cubes' else star_model(n)):
            e_ = (sp.simplify(l_), g_)
            if e_ not in [x[:2] for x in allg]: allg.append(e_ + (sp.simplify(sp.Rational(10 * g_ * g_, 4) + l_ ** 2),))
        claim_g = [(sp.simplify(ex(x['layer'])), x['grid'], sp.nsimplify(x['radiusSquared'])) for x in c['grids']]
        check(f'Golden ruler in the {kind} {n}: its grids list ({len(claim_g)}) is every 3 × 3 grid of edges on the axis, with r² = 10g²/4 + layer², the nearest first',
              sorted(claim_g, key=lambda x: (x[0], x[1])) == sorted(allg, key=lambda x: (x[0], x[1])) and claim_g[0][0] == lay and claim_g[0][1] == g and all(sp.simplify(10 * g_ ** 2 / sp.Integer(4) + l_ ** 2 - r_) == 0 for l_, g_, r_ in claim_g))
ruler_section()

# ---- Kepler's nest: the solids from the outside in, the sphere ratios and the planets ----
KP = D['kepler']
ratios_ = [float(mn(ex(D['spheres'][k][0], a=1) / ex(D['spheres'][k][2], a=1))) for k in KP['order']]
check('Kepler order ' + ', '.join(KP['order']) + ' uses each of the five solids once', sorted(KP['order']) == sorted(D['counts']['corners']))
check('Kepler sphere ratios (corner sphere : face sphere of each solid, to 3 places) ' + ', '.join(str(x) for x in KP['ratios']) + ' match the spheres in the data',
      len(KP['ratios']) == 5 and all(abs(r - x) < 5e-4 for r, x in zip(ratios_, KP['ratios'])))
pl = KP['planets']
check('Kepler planets: six, Saturn inward, distances falling, Earth = 1 (published values, not derived)', len(pl) == 6 and [p_[0] for p_ in pl][3] == 'Earth' and pl[3][1] == 1.0 and all(pl[i][1] > pl[i + 1][1] for i in range(5)))

# ---- dodecahedra round a dodecahedron (floating point; sympy does the exact coordinates, this part is numeric to 1e-9) ----
def planes_of(Vs):
    """(unit normal, offset) for each face of a convex polyhedron given by its corners (float lists)."""
    out = []
    for tri in itertools.combinations(range(len(Vs)), 3):
        a, b, c3 = (Vs[i] for i in tri)
        u = [b[k] - a[k] for k in range(3)]; v = [c3[k] - a[k] for k in range(3)]
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
        L = sum(x * x for x in n) ** 0.5
        if L < 1e-9: continue
        n = [x / L for x in n]; off = sum(n[k] * a[k] for k in range(3))
        side = [sum(n[k] * p[k] for k in range(3)) - off for p in Vs]
        if all(s <= 1e-9 for s in side): pass
        elif all(s >= -1e-9 for s in side): n, off = [-x for x in n], -off
        else: continue
        if not any(all(abs(n[k] - q[0][k]) < 1e-7 for k in range(3)) and abs(off - q[1]) < 1e-7 for q in out): out.append((n, off))
    return out
def clip(poly, n, off, eps=1e-9):
    """Sutherland-Hodgman: keep the part of a convex polygon with n·x <= off (points within eps of the plane count as on it)."""
    res = []
    for i, p in enumerate(poly):
        q = poly[(i + 1) % len(poly)]
        dp = sum(n[k] * p[k] for k in range(3)) - off; dq = sum(n[k] * q[k] for k in range(3)) - off
        if dp <= eps: res.append(p)
        if (dp < -eps and dq > eps) or (dq < -eps and dp > eps):
            t = dp / (dp - dq); res.append([p[k] + t * (q[k] - p[k]) for k in range(3)])
    return res
def volume(pl):
    """Volume of the convex polyhedron that is the intersection of the half spaces n·x <= off."""
    vol = 0.0
    uniq_pl = []
    for n, off in pl:                                  # two solids sharing a face plane on the same side would count it twice
        if not any(all(abs(n[k] - m[k]) < 1e-9 for k in range(3)) and abs(off - o2) < 1e-9 for m, o2 in uniq_pl): uniq_pl.append((n, off))
    pl = uniq_pl
    for i, (n, off) in enumerate(pl):
        t = [1.0, 0, 0] if abs(n[0]) < 0.9 else [0, 1.0, 0]
        u = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]]; Lu = sum(x * x for x in u) ** 0.5; u = [x / Lu for x in u]
        w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]
        big = 50.0; c0 = [n[k] * off for k in range(3)]
        poly = [[c0[k] + big * (su * u[k] + sw * w[k]) for k in range(3)] for su, sw in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
        for j, (m, o2) in enumerate(pl):
            if j != i and poly: poly = clip(poly, m, o2)
        if len(poly) < 3: continue
        area2 = [0.0, 0.0, 0.0]
        for a in range(1, len(poly) - 1):
            e1 = [poly[a][k] - poly[0][k] for k in range(3)]; e2 = [poly[a + 1][k] - poly[0][k] for k in range(3)]
            cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
            area2 = [area2[k] + cr[k] for k in range(3)]
        vol += off * abs(sum(area2[k] * n[k] for k in range(3))) / 6          # (1/3) · offset · area
    return vol
def mirror_planes(pl, n0, off0):
    """The solid reflected in the plane n0·x = off0, as half spaces."""
    out = []
    for n, off in pl:
        k = 2 * sum(n0[j] * n[j] for j in range(3))
        m = [n[j] - k * n0[j] for j in range(3)]
        # n·x <= off with x = y - 2 n0 (n0·y - off0) (the reflection is its own inverse) gives m·y <= off - 2 off0 (n0·n)
        o = off - 2 * off0 * sum(n0[j] * n[j] for j in range(3))
        out.append((m, o))
    return out
def mirror_pt(p, n0, off0):
    s = 2 * (sum(n0[j] * p[j] for j in range(3)) - off0)
    return [p[j] - s * n0[j] for j in range(3)]
DD = D['dodecahedra']
dodeF = [[float(mn(x)) for x in p] for p in dode]
D0 = planes_of(dodeF)
volD = volume(D0)
nrm12 = [n for n, o in D0]
cos_adj = sorted({round(sum(n1[k] * n2[k] for k in range(3)), 9) for n1 in nrm12 for n2 in nrm12})
check('dodecahedron coordinates: 12 faces at one distance from the center; adjacent face normals have cos = 1/√5, so the dihedral angle has cos = −1/√5 (to 1e-9)',
      len(D0) == 12 and max(o for n, o in D0) - min(o for n, o in D0) < 1e-9 and abs(cos_adj[-2] - float(mn(1 / S5))) < 1e-9)
check(f"dodecahedron (edge 1) volume {DD['volume']} = {float(mn(ex(DD['volume']))):.4f} recomputed from its 12 face planes to 1e-9", len(D0) == 12 and abs(volD - float(mn(ex(DD['volume'])))) < 1e-9)
nbr = [mirror_planes(D0, n0, off0) for n0, off0 in D0]
nbrC = [mirror_pt([0, 0, 0], n0, off0) for n0, off0 in D0]
allP = [D0] + nbr
worst = max(volume(allP[i] + allP[j]) for i in range(13) for j in range(i + 1, 13))
check(f"a dodecahedron and the twelve mirrored across its faces: {DD['touching']} solids, none overlapping another (largest overlap < 1e-9)", len(allP) == DD['touching'] and worst < 1e-9)
centers = [[0, 0, 0]] + nbrC; seen = []; cand = []
for ni, N in enumerate(nbr):
    for g, (n0, off0) in enumerate(N):
        # the center of N mirrored across its own face g: the mirror of N's center in that plane
        c = mirror_pt(nbrC[ni], n0, off0)
        if any(sum((c[k] - q[k]) ** 2 for k in range(3)) < 1e-10 for q in centers + seen): continue
        seen.append(c); cand.append((mirror_planes(N, n0, off0), c))
hits = [max(volume(C + X) for X in allP) / volD for C, c in cand]
n_over = sum(1 for x in hits if x > 1e-6)
check(f"mirroring each of the twelve across its other faces gives {DD['newPositions']} new face-sharing positions", len(cand) == DD['newPositions'])
check(f"of those {DD['newPositions']}, {DD['overlapping']} overlap a neighbor and {DD['free']} overlap none", n_over == DD['overlapping'] and len(cand) - n_over == DD['free'])
check(f"each of the {DD['overlapping']} overlaps a neighbor by {DD['overlap'] * 100:.2f}% of a dodecahedron (all the same to 1e-6)",
      all(abs(x - DD['overlap']) < 5e-5 for x in hits if x > 1e-6) and max(hits) - min(x for x in hits if x > 1e-6) < 1e-6)
# ---- icosahedra round an icosahedron (the same floating-point method) ----
ID = D['icosahedra']
icoF = [[float(mn(x)) for x in p] for p in icosa]
I0 = planes_of(icoF)
edgeI = min(sum((a[k] - b[k]) ** 2 for k in range(3)) ** 0.5 for a, b in itertools.combinations(icoF, 2))
volI = volume(I0)
check(f"icosahedron (edge 1) volume {ID['volume']} = {float(mn(ex(ID['volume']))):.4f} recomputed from its 20 face planes (the coordinates' edge is {edgeI:.4f}, so the volume is divided by its cube) to 1e-9", len(I0) == 20 and abs(volI / edgeI ** 3 - float(mn(ex(ID['volume'])))) < 1e-9)
dI = 180 - __import__('math').degrees(__import__('math').acos(max(sum(I0[0][0][k] * n2[k] for k in range(3)) for n2, o2 in I0[1:] if sum(I0[0][0][k] * n2[k] for k in range(3)) < 0.999)))
check(f"icosahedron: two copies around an edge leave {ID['openTwo']}° open and three overshoot by {ID['excessThree']}° (from the dihedral angle {dI:.3f}°)",
      abs((360 - 2 * dI) - ID['openTwo']) < 5e-4 and abs((3 * dI - 360) - ID['excessThree']) < 5e-4)
nbrI = [mirror_planes(I0, n0, off0) for n0, off0 in I0]
nbrIC = [mirror_pt([0, 0, 0], n0, off0) for n0, off0 in I0]
allI = [I0] + nbrI
over0 = max(volume(I0 + N) for N in nbrI)
pairsI = [volume(nbrI[i] + nbrI[j]) / volI for i in range(20) for j in range(i + 1, 20)]
pairsI = [x for x in pairsI if x > 1e-6]
check(f"an icosahedron and the twenty mirrored across its faces: {ID['touching']} solids; none of the twenty overlaps the first (largest overlap < 1e-9)", len(allI) == ID['touching'] and over0 < 1e-9)
check(f"the twenty overlap one another in {ID['neighborPairs']} pairs (one per edge), each by {ID['pairOverlap'] * 100:.2f}% of an icosahedron",
      len(pairsI) == ID['neighborPairs'] and all(abs(x - ID['pairOverlap']) < 5e-5 for x in pairsI))
centersI = [[0, 0, 0]] + nbrIC; seenI = []; candI = []
for ni, N in enumerate(nbrI):
    for g, (n0, off0) in enumerate(N):
        c = mirror_pt(nbrIC[ni], n0, off0)
        if any(sum((c[k] - q[k]) ** 2 for k in range(3)) < 1e-10 for q in centersI + seenI): continue
        seenI.append(c); candI.append((mirror_planes(N, n0, off0), c))
RI = max(sum(x * x for x in p) ** 0.5 for p in icoF)          # two solids further apart than 2R cannot overlap
hitsI = [max(volume(C + X) for X, cx in zip(allI, centersI) if sum((c[k] - cx[k]) ** 2 for k in range(3)) ** 0.5 < 2 * RI) / volI for C, c in candI]
overI = [x for x in hitsI if x > 1e-6]
check(f"mirroring each of the twenty across its other faces gives {ID['newPositions']} new face-sharing positions: {ID['overlapping']} overlap a neighbor, {ID['free']} overlap none",
      len(candI) == ID['newPositions'] and len(overI) == ID['overlapping'] and len(candI) - len(overI) == ID['free'])
check("their overlaps with the nearest of the 21 are " + ', '.join(f"{v} × {n}" for v, n in ID['overlaps'].items()) + " of an icosahedron (to 1e-4)",
      all(sum(1 for x in overI if abs(x - float(v)) < 5e-5) == n for v, n in ID['overlaps'].items()))
print(f'icosahedra: {len(allI)} solids, {len(pairsI)} overlapping pairs ({max(pairsI):.6f}), {len(candI)} candidates, {len(overI)} overlap, {len(candI) - len(overI)} free')
print(f'\nstar tetrahedra (f, T, O, star T, star O, shared T, shared O): {rows}')
print(f'dodecahedra: {len(allP)} solids (worst overlap {worst:.1e}), {len(cand)} candidates, {n_over} overlap by {max(hits):.6f} of a dodecahedron, {len(cand) - n_over} free\n')

# ================= the extra nests: duals, five cubes, five tetrahedra, golden rectangles =================
def lookup(V, p):
    """Index of the corner of V at p (30 digits), or None."""
    hit = [i for i, q in enumerate(V) if all(abs(mn(a - b)) < 1e-20 for a, b in zip(p, q))]
    return hit[0] if len(hit) == 1 else None

# ---- dual pairs: each solid with its partner on one middle sphere, edges crossing at their midpoints at right angles ----
mirror_tet = tetB
for pr in D['duals']['pairs']:
    A = solids[pr['first']]
    if pr['second'] == 'mirror tetrahedron':
        B = mirror_tet
    else:
        sc = ex(pr.get('secondScale', '1'))
        B = [tuple(sc * x for x in p) for p in solids[pr['second']]]
    eA, eB = ex(pr['firstEdge']), ex(pr['secondEdge'])
    EA, EB = edges(A, eA), edges(B, eB)
    mA = [tuple((A[i][c] + A[j][c]) / 2 for c in range(3)) for i, j in EA]
    mB = [tuple((B[i][c] + B[j][c]) / 2 for c in range(3)) for i, j in EB]
    R = ex(pr['midsphere'])
    check(f"dual pair {pr['first']} + {pr['second']}: edges {pr['firstEdge']} and {pr['secondEdge']}, {pr['edges']} of each, second edge = {pr['edgeRatio']} × the first",
          len(EA) == len(EB) == pr['edges'] and near(eB / eA, ex(pr['edgeRatio'])))
    check(f"  they share a middle sphere of radius {pr['midsphere']}: every edge midpoint of both lies on it, and the midpoints of the one are the midpoints of the other",
          all(near(sp.sqrt(sum(c * c for c in m)), R) for m in mA + mB) and same_points(mA, mB))
    perp = True
    for (i, j), m in zip(EA, mA):
        k = [t for t, q in enumerate(mB) if all(abs(mn(a - b)) < 1e-20 for a, b in zip(m, q))]
        u = tuple(A[i][c] - A[j][c] for c in range(3)); w = tuple(B[EB[k[0]][0]][c] - B[EB[k[0]][1]][c] for c in range(3))
        perp = perp and len(k) == 1 and abs(mn(dot(u, w))) < 1e-20
    check('  each edge crosses its partner at a right angle', perp)
    nA = [f['n'] for f in faces_of(A)]
    check("  duality: the second solid's corners point along the first solid's face normals, one for one",
          same_points(nA, [unit(nv(p)) for p in B]))

# ---- five cubes in the dodecahedron ----
FC = D['fiveCubes']
Vd = [nv(p) for p in dode]
edgeD = ex(FC['edge'])
found = {}
for i in range(len(Vd)):
    nb = [j for j in range(len(Vd)) if j != i and abs(mn(d(Vd[i], Vd[j]) - edgeD)) < 1e-25]
    for a, b, c in itertools.combinations(nb, 3):
        ea, eb, ec = (tuple(Vd[t][k] - Vd[i][k] for k in range(3)) for t in (a, b, c))
        if not (abs(dot(ea, eb)) < 1e-25 and abs(dot(ea, ec)) < 1e-25 and abs(dot(eb, ec)) < 1e-25): continue
        pts = [tuple(Vd[i][k] + s[0] * ea[k] + s[1] * eb[k] + s[2] * ec[k] for k in range(3)) for s in itertools.product((0, 1), repeat=3)]
        idx = [lookup(Vd, p) for p in pts]
        if None not in idx: found[frozenset(idx)] = True
cubes5 = sorted(found, key=lambda s: sorted(s))
check(f"the dodecahedron's 20 corners hold exactly {FC['cubes']} cubes of edge {FC['edge']} (all of whose 8 corners are corners of the dodecahedron)", len(cubes5) == FC['cubes'] and all(len(c) == 8 for c in cubes5))
count = [sum(1 for c in cubes5 if v in c) for v in range(len(Vd))]
check(f"every corner of the dodecahedron belongs to {FC['cubesPerCorner']} of the cubes", set(count) == {FC['cubesPerCorner']})
fD = faces_of(dode)
cube_edges = [[(i, j) for i, j in itertools.combinations(sorted(c), 2) if abs(mn(d(Vd[i], Vd[j]) - edgeD)) < 1e-25] for c in cubes5]
ok_diag = all(len(ce) == 12 for ce in cube_edges)
ok_one = True
for ce in cube_edges:
    per_face = [0] * len(fD)
    for i, j in ce:
        shared = [t for t, f in enumerate(fD) if i in f['idx'] and j in f['idx']]
        ok_diag = ok_diag and len(shared) == 1 and abs(mn(d(Vd[i], Vd[j]))) > mn(E['dodecahedron']) + 1e-9    # on one pentagon, longer than its side: a diagonal
        for t in shared: per_face[t] += 1
    ok_one = ok_one and per_face == [FC['edgesPerPentagon']] * len(fD)
check('every cube edge is a diagonal of one pentagon face of the dodecahedron (12 edges per cube, none a side)', ok_diag)
check(f"each of the {len(fD)} pentagons carries exactly {FC['edgesPerPentagon']} edge of each cube", ok_one and len(fD) == 12)
# turned 72° about a five-fold axis: Rodrigues rotation about the axis in the data
ax = nv(unit(tuple(ex(t) for t in FC['axis'])))
ang = sp.pi * FC['turn'] / 180
cs, sn = mn(sp.cos(ang)), mn(sp.sin(ang))
def rot(p, k=1):
    q = tuple(p)
    for _ in range(k % 5):
        q = tuple(q[c] * cs + cross(ax, q)[c] * sn + ax[c] * dot(ax, q) * (1 - cs) for c in range(3))
    return nv(q)
five_fold = any(same_points([ax], [f['n']]) for f in fD)
check(f"the axis {tuple(FC['axis'])} is a five-fold axis: it points along a pentagon's normal, and a {FC['turn']}° turn about it maps the dodecahedron's 20 corners onto themselves",
      five_fold and all(lookup(Vd, rot(p)) is not None for p in Vd) and abs(mn(5 * ang - 2 * sp.pi)) < 1e-25)
base_cube = frozenset(lookup(Vd, nv(p)) for p in cube)
turned = [frozenset(lookup(Vd, rot(Vd[i], k)) for i in base_cube) for k in range(5)]
check(f"the five cubes are the cube of the nest turned 0°, 72°, 144°, 216°, 288° about that axis (five different cubes, the fifth turn is the first again)",
      len(set(turned)) == 5 and set(turned) == set(cubes5) and frozenset(lookup(Vd, rot(Vd[i], 5)) for i in base_cube) == turned[0])

# ---- five tetrahedra: one from each cube ----
FT = D['fiveTetrahedra']
tetE = ex(FT['edge'])
tA = [frozenset(lookup(Vd, rot(nv(p), k)) for p in tetA) for k in range(5)]
tB = [frozenset(lookup(Vd, rot(nv(p), k)) for p in tetB) for k in range(5)]
ok_e = all(None not in t and len(t) == 4 and all(abs(mn(d(Vd[i], Vd[j]) - tetE)) < 1e-25 for i, j in itertools.combinations(sorted(t), 2)) for t in tA + tB)
check(f"each of the five tetrahedra (alternate corners of a cube) is regular with edge {FT['edge']}", ok_e and len(set(tA)) == FT['five'])
check(f"the five together use all {len(Vd)} corners of the dodecahedron once each (a partition into {FT['five']} × 4)", set().union(*tA) == set(range(len(Vd))) and sum(len(t) for t in tA) == len(Vd))
mirror = lambda p: (-p[0], p[1], p[2])
tA_mirrored = {frozenset(lookup(Vd, mirror(Vd[i])) for i in t) for t in tA}
check("their mirror image (a reflection in a plane through the axis) is the other set of five, formed from the cubes' other tetrahedra; no tetrahedron is in both sets, so the star of five has a handedness",
      tA_mirrored == set(tB) and not (set(tA) & set(tB)) and set().union(*tB) == set(range(len(Vd))))
per_corner = [sum(1 for t in tA + tB if v in t) for v in range(len(Vd))]
check(f"all {FT['ten']} tetrahedra (both from each cube): {FT['tetrahedraPerCorner']} through every corner of the dodecahedron", len(tA + tB) == FT['ten'] and set(per_corner) == {FT['tetrahedraPerCorner']})

# ---- three golden rectangles in the icosahedron ----
GR = D['goldenRectangles']
short, long_, ratio = ex(GR['short']), ex(GR['long']), ex(GR['ratio'])
# each rectangle: the sign changes of the two non-zero coordinates of its generator, in order round the rectangle
rects = []
for base in GR['corners']:
    b = [ex(t) for t in base]
    zero = [c for c in range(3) if b[c] == 0][0]
    u, w = [c for c in range(3) if c != zero]
    q = []
    for su, sw in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        p = [0, 0, 0]; p[u] = su * b[u]; p[w] = sw * b[w]; q.append(tuple(p))
    rects.append(q)
allc = [p for q in rects for p in q]
check(f"the icosahedron's {nC['icosahedron']} corners are the corners of {GR['count']} rectangles, one in each coordinate plane", len(rects) == GR['count'] and same_points(allc, icosa))
ok_rect, ok_ratio, ok_planes = True, True, True
for q in rects:
    s = [sub(q[(t + 1) % 4], q[t]) for t in range(4)]
    L = [sp.sqrt(dot(v, v)) for v in s]
    ok_rect = ok_rect and all(abs(mn(dot(s[t], s[(t + 1) % 4]))) < 1e-25 for t in range(4)) and near(L[0], L[2]) and near(L[1], L[3])
    lo, hi = sorted(L[:2], key=lambda x: mn(x))
    ok_ratio = ok_ratio and near(lo, short) and near(hi, long_) and near(hi / lo, ratio)
normals = [[1 if all(p[c] == 0 for p in q) else 0 for c in range(3)] for q in rects]
check(f"each is a true rectangle (right angles, opposite sides equal), lying in a coordinate plane, the three planes at right angles", ok_rect and all(sum(n) == 1 for n in normals) and sorted(map(tuple, normals)) == [(0, 0, 1), (0, 1, 0), (1, 0, 0)])
check(f"each has sides {GR['short']} and {GR['long']}, so long ÷ short = {GR['ratio']}: a golden rectangle", ok_ratio and near(long_ / short, PHI))
ico_edges = {frozenset(e) for e in EDGES['icosahedron']}
ok_sides = True
for q in rects:
    idx = [lookup(icosa, p) for p in q]
    sides = [(idx[t], idx[(t + 1) % 4]) for t in range(4)]
    short_sides = [s for s in sides if near(d(icosa[s[0]], icosa[s[1]]), short)]
    ok_sides = ok_sides and len(short_sides) == 2 and all(frozenset(s) in ico_edges for s in short_sides)
check(f"the short sides are edges of the icosahedron (length {GR['short']} = its edge), two in each rectangle, 6 in all", ok_sides and near(short, E['icosahedron']))
Ed = edges(dode, E['dodecahedron'])
ok_long = near(long_, E['dodecahedron'])
for q, nrm in zip(rects, normals):
    axis_ = nrm.index(1)
    u_long = [sub(q[(t + 1) % 4], q[t]) for t in range(4) if near(d(q[t], q[(t + 1) % 4]), long_)][0]
    par = [(i, j) for i, j in Ed if abs(mn(dode[i][axis_])) < 1e-25 and abs(mn(dode[j][axis_])) < 1e-25
           and all(abs(mn(c)) < 1e-25 for c in cross(sub(dode[i], dode[j]), u_long))]
    ok_long = ok_long and len(par) == 2
check(f"the long sides are the dodecahedron's edge ({GR['long']}): in each rectangle's plane lie two edges of the dodecahedron, parallel to its long sides", ok_long)

# ---- golden aspects of the nest (the Golden tab): points, pieces, cuts, outlines, counts ----
GD = D['golden']
KAP = sp.sqrt(PHI * S5)
exk = lambda t: ex(str(t).replace('κ', '√(Φ√5)'))
ico2x = [tuple(sp.expand(c * PHI ** 3) for c in v) for v in icosa]
dod3x = [tuple(sp.expand(c * PHI ** 3) for c in v) for v in dode]
check('the icosahedron Φ² and dodecahedron Φ³ of steps 7 and 9 are the first ones × Φ³ (corners as above)', same_points(ico2x, tips12) and same_points(dod3x, tips20))
SOLS = {1: icosa, 2: octa, 3: tetA, 4: cube, 5: dode, 7: ico2x, 9: dod3x}
EDGE_OF = {1: E['icosahedron'], 2: E['octahedron'], 3: E['tetrahedron'], 4: E['cube'], 5: E['dodecahedron'], 7: ICO2, 9: DODE3}
def pt(q): return tuple(ex(t) for t in q)
def in_solid(step, q): return any(all(sp.simplify(a - b) == 0 for a, b in zip(q, v)) for v in SOLS[step])
def collinear(a, b, c): return all(sp.simplify(x) == 0 for x in cross(sub(b, a), sub(c, a)))
def between(a, b, c):   # b strictly between a and c on one line
    return collinear(a, b, c) and mn(dot(sub(b, a), sub(c, b))) > 0
# the turns of the nest, in floating point: Th (24) = the cyclic turns of the axes × all sign changes; T (12) its turns;
# Ih (120) = Th and a fifth of a turn about an icosahedron corner, closed under products
import math as _m
# small 3×3 helpers (no numpy in CI): a matrix is a tuple of rows, a vector a tuple
def _mm(a, b): return tuple(tuple(sum(a[i][k] * b[k][j] for k in range(3)) for j in range(3)) for i in range(3))
def _mv(a, v): return tuple(sum(a[i][k] * v[k] for k in range(3)) for i in range(3))
def _near(a, b, tol=1e-9): return all(abs(x - y) <= tol for x, y in zip(_flat(a), _flat(b)))
def _flat(a): return [x for r in a for x in r] if isinstance(a[0], tuple) else list(a)
def _det(a): return a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0])
_I = ((1.0, 0.0, 0.0), (0.0, 1.0, 0.0), (0.0, 0.0, 1.0))
def _rot(ax, t):
    n = _m.sqrt(sum(x * x for x in ax)); x, y, z = (c / n for c in ax); c, s_, C = _m.cos(t), _m.sin(t), 1 - _m.cos(t)
    return ((c + x * x * C, x * y * C - z * s_, x * z * C + y * s_), (y * x * C + z * s_, c + y * y * C, y * z * C - x * s_), (z * x * C - y * s_, z * y * C + x * s_, c + z * z * C))
_cyc = [_I, ((0.0, 0.0, 1.0), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0)), ((0.0, 1.0, 0.0), (0.0, 0.0, 1.0), (1.0, 0.0, 0.0))]
_sg = [tuple(tuple(float(s_[i]) if i == j else 0.0 for j in range(3)) for i in range(3)) for s_ in itertools.product((1, -1), repeat=3)]
GRP = {'Th': [_mm(c, g) for c in _cyc for g in _sg]}
GRP['T'] = [m for m in GRP['Th'] if _det(m) > 0]
def _close(gens):
    out = [_I]
    while True:
        uniq_ = []
        for a_ in out:
            for b_ in gens:
                m = _mm(a_, b_)
                if not any(_near(m, c) for c in out) and not any(_near(m, c) for c in uniq_): uniq_.append(m)
        if not uniq_: return out
        out += uniq_
GRP['Ih'] = _close(GRP['Th'] + [_rot([0, float(mn(PHI)), 1], 2 * _m.pi / 5)])
GRP['I'] = [m for m in GRP['Ih'] if _det(m) > 0]
fl = lambda q: tuple(float(mn(c)) for c in q)
def keeps(m, step): V = [fl(v) for v in SOLS[step]]; return all(any(_near(_mv(m, v), w) for w in V) for v in V)
def orbit(P, grp): return len({frozenset(tuple(round(x, 9) + 0.0 for x in _mv(m, fl(q))) for q in P) for m in grp})
check('the turns of the nest: Th has 24, T 12, Ih 120, I 60', len(GRP['Th']) == 24 and len(GRP['T']) == 12 and len(GRP['Ih']) == 120 and len(GRP['I']) == 60)
# the other nests and fills, and the golden nest's cycles: corners by layer, exact (tools/nestmodels.py builds them as the page does)
sys.path.insert(0, HERE)
import nestmodels as NM
_MODELS = {}
def nest_model(a):
    k = (a.get('nest', 'golden'), a.get('sub') or (NM.MODELS[a['nest']][1] if a.get('nest') else 'cycles'))
    if k not in _MODELS: _MODELS[k] = {L.key: L for L in NM.model(D, *k)}
    return _MODELS[k]
def on_layer(M, tag, q):
    """q (SymPy) is a corner of layer tag, or, for "a×b", lies strictly inside an edge of a and an edge of b."""
    x = tuple(NM.Q5.of(c) for c in q)
    if '×' not in tag: return x in M[tag].pts
    def inside(L):
        for A, B in L.edges():
            u, w = NM.vsub(B, A), NM.vsub(x, A)
            if any(c != 0 for c in NM.vcross(u, w)): continue
            t = NM.vdot(w, u) / NM.vdot(u, u)
            if t.sign() > 0 and (1 - t).sign() > 0: return True
        return False
    a_, b_ = tag.split('×')
    return inside(M[a_]) and inside(M[b_])
for a in GD['aspects']:
    k = a['kind']
    if k == 'figure': continue   # the drawings in a nest have a section of their own below
    if k in ('line', 'plane'):
        P = [pt(q) for _, q in a['points']]
        layered = a.get('nest') or any(isinstance(st, str) for st, _ in a['points'])
        M = nest_model(a) if layered else None
        ok_in = all(on_layer(M, st, q) if layered else in_solid(st, q) for (st, _), q in zip(a['points'], P))
        ok_cut = True
        for c in a['cuts']:
            A_, B_, C_ = P[c['from']], P[c['at']], P[c['to']]
            ok_cut = ok_cut and between(A_, B_, C_) and sp.simplify(d(A_, B_) / d(B_, C_) - ex(c['ratio'])) == 0
        ok_shape = True
        if k == 'line':
            ok_shape = all(between(P[i], P[i + 1], P[i + 2]) for i in range(len(P) - 2)) and len(a['pieces']) == len(P) - 1 \
                and all(sp.simplify(d(P[i], P[i + 1]) - exk(t)) == 0 for i, t in enumerate(a['pieces']))
        else:
            nrm = cross(sub(P[1], P[0]), sub(P[2], P[0]))
            ok_shape = all(sp.simplify(dot(nrm, sub(q, P[0]))) == 0 for q in P)
            for o, side in zip(a['outlines'], a['sides']):
                ok_shape = ok_shape and all(sp.simplify(d(P[o[t]], P[o[(t + 1) % len(o)]]) - ex(side)) == 0 for t in range(len(o)))
            for r, lk in zip(a['rules'], a.get('ruleLayers', [None] * len(a['rules']))):   # a rule named by a layer is one of its edges
                if lk:
                    ends = (tuple(NM.Q5.of(c) for c in P[r[0]]), tuple(NM.Q5.of(c) for c in P[r[-1]]))
                    ok_shape = ok_shape and any({A, B} == set(ends) for A, B in M[lk].edges())
            for r in a['rules']:
                ok_shape = ok_shape and all(between(P[r[i]], P[r[i + 1]], P[r[i + 2]]) for i in range(len(r) - 2))
            ctr = tuple(sum(P[i][t] for i in a['outlines'][0]) / len(a['outlines'][0]) for t in range(3))
            for i0, i1, kk in a.get('similar', []):
                img = [tuple(ctr[t] + ex(kk) * (P[j][t] - ctr[t]) for t in range(3)) for j in a['outlines'][i0]]
                ok_shape = ok_shape and same_points(img, [P[j] for j in a['outlines'][i1]])
            if 'allCuts' in a:   # every golden cut among the plane's points, ratios Φ…Φ⁴ (numeric search, each hit then exact)
                V = [fl(q) for q in P]; hits = set(); rats = set()
                for i, j, l in itertools.permutations(range(len(P)), 3):
                    u_ = [V[l][t] - V[i][t] for t in range(3)]; w_ = [V[j][t] - V[i][t] for t in range(3)]
                    t_ = sum(x * y for x, y in zip(w_, u_)) / sum(x * x for x in u_)
                    if _m.dist(w_, [t_ * x for x in u_]) > 1e-9 or not 1e-9 < t_ < 1 - 1e-9: continue
                    lo, sh = _m.dist(V[j], V[i]), _m.dist(V[l], V[j])
                    for n_ in range(1, 5):
                        if lo > sh and abs(lo / sh - float(mn(PHI ** n_))) < 1e-9 and sp.simplify(d(P[i], P[j]) / d(P[j], P[l]) - PHI ** n_) == 0:
                            hits.add((i, j, l)); rats.add(n_)
                pw_ = lambda x: int(x.replace('Φ', '').translate(str.maketrans('²³⁴', '234')) or 1)   # "Φ³" → 3
                ok_shape = ok_shape and len(hits) == a['allCuts'] and sorted(rats) == sorted(pw_(x) for x in a['allRatios'])
        grp = GRP[a['symmetry']]
        if layered:   # every turn named keeps the model (layers of one class may swap, as the five cubes do)
            kept = NM.model_turns(list(M.values()) if a.get('nest') else [M[t] for t in {s_ for s_, _ in a['points']}])   # in the golden nest, the solids named
            ok_grp = all(any(_near(m, k_) for k_ in kept) for m in grp)
        else:
            ok_grp = all(keeps(m, st) for m in grp for st in {s_ for s_, _ in a['points']})
        n_orb = orbit(P, grp)
        KEY_STEP = {'dod0': 0, 'ico1': 1, 'oct': 2, 'tet': 3, 'cube': 4, 'dod1': 5, 'ico2': 6, 'dod2': 8}
        steps_ok = a.get('nest') is not None or a['step'] >= max({7: 6, 9: 8}.get(s_, s_) if isinstance(s_, int) else KEY_STEP[s_] for s_, _ in a['points'])   # the corners of 7 and 9 are already drawn as the spike tips of 6 and 8
        ok_inner = not any(st == 'dod0' for st, _ in a['points']) or a.get('inner') is True
        check(f"golden · {a['id']}" + (f" ({a['nest']}{':' + a['sub'] if a.get('sub') else ''})" if a.get('nest') else '') + f": {len(P)} points of the solids named, " + ('in a line, pieces ' + ', '.join(a['pieces']) if k == 'line' else 'in one plane, outlines ' + ', '.join(a['sides']))
              + '; cuts ' + ', '.join(c['ratio'] for c in a['cuts']) + f"; {a['symmetry']} keeps the solids and makes {n_orb} copies (data {a['count']})",
              ok_in and ok_cut and ok_shape and ok_grp and n_orb == a['count'] and steps_ok and ok_inner)
    elif k == 'edges':
        vals = [ex(v) for _, v in a['edges']]
        check(f"golden · {a['id']}: edges " + ', '.join(v for _, v in a['edges']) + ', each Φ times the last',
              all(sp.simplify(EDGE_OF[st] - ex(v)) == 0 for st, v in a['edges']) and all(sp.simplify(vals[i + 1] / vals[i] - PHI) == 0 for i in range(len(vals) - 1)))
    elif k == 'spheres':
        ok = True; vals = []
        for st, which, r in a['spheres']:
            V = SOLS[st]; Ee = edges(V, EDGE_OF[st])
            rr = d(V[0], (0, 0, 0)) if which == 0 else d(tuple((V[Ee[0][0]][t] + V[Ee[0][1]][t]) / 2 for t in range(3)), (0, 0, 0))
            ok = ok and sp.simplify(rr - ex(r)) == 0; vals.append(ex(r))
        check(f"golden · {a['id']}: radii " + ', '.join(r for _, _, r in a['spheres']) + ', each Φ times the last', ok and all(sp.simplify(vals[i + 1] / vals[i] - PHI) == 0 for i in range(len(vals) - 1)))
# ---- the tetrahedron in the icosahedron (kind "figure"): exact in Q(√5), squared lengths throughout ----
FIG = {a['id']: a for a in GD['aspects'] if a['kind'] == 'figure'}
_q = lambda t: NM.Q5.of(NM.ex(t))
_p = lambda q: tuple(_q(t) for t in q)
_d2 = lambda p, q: NM.vdot(NM.vsub(p, q), NM.vsub(p, q))
_go = lambda p, q, k: NM.vadd(p, NM.vmul(NM.vsub(q, p), k))   # from p toward q, k of the way
_c = lambda t: tuple(sum((p[i] for p in t), NM.Q5(0)) / len(t) for i in range(3))
_neg = lambda p: NM.vmul(p, -1)
_O = (NM.Q5(0),) * 3
_M = {L.key: L for L in NM.model(D, 'tet-icosa', 'inside')}
_ico, w4 = _M['ico1'].pts, _M['tet'].pts
e2 = min((_d2(p, q) for p, q in itertools.combinations(_ico, 2)), key=float)
CF = {_c(t): t for t in itertools.combinations(_ico, 3) if all(_d2(p, q) == e2 for p, q in itertools.combinations(t, 2))}   # face center → its face
r2 = NM.vdot(w4[0], w4[0])
check('tetrahedron in the icosahedron: regular, on four of the 20 face centers', len(CF) == 20 and len(w4) == 4 and all(c in CF for c in w4) and len({_d2(p, q) for p, q in itertools.combinations(w4, 2)}) == 1)
check('tetrahedron in the icosahedron: one sphere passes through its corners and touches every face at its center', all(NM.vdot(c, c) == r2 and all(NM.vdot(c, NM.vsub(p, c)) == 0 for p in CF[c]) for c in CF))
check("tetrahedron in the icosahedron: its edge is Φ²√2/3 of the icosahedron's", _d2(w4[0], w4[1]) * 9 == NM.pw(4) * 2 * e2 and any('Φ²√2/3 ≈ 1.234' in g['intro'] for g in GD['groups'] if g['id'] == 'tet-icosa') and abs(mn(ex('Φ²√2/3')) - 1.234) < 5e-4)
check('golden figures: the four rows in the icosahedron and one in each of three nests', set(FIG) == {'tet-midline', 'tet-radius', 'tet-triangle', 'tet-cuts', 'golden-rectangles', 'duals', 'five-cubes'} and all((a['nest'], a['sub'], a['group'], a['solid']) == ('tet-icosa', 'inside', 'tet-icosa', 'tet') for i, a in FIG.items() if i.startswith('tet-')))
SEG = {}
for i_, a in FIG.items():
    SEG[i_] = Ls = [(_p(p), _p(q), kd) for p, q, kd, _ in a['lines']]
    lo, sh = ({_d2(p, q) for p, q, kd in Ls if kd == w} for w in ('long', 'short'))
    check(f"golden · {i_}: long ÷ short = {a['ratio']}", len(lo) == len(sh) == 1 and next(iter(lo)) == _q(a['ratio']) * _q(a['ratio']) * next(iter(sh)))
    u2 = {'short': next(iter(sh)), 'icosahedron': e2}[a['unit']]
    said = [(l[3], _d2(s_[0], s_[1])) for l, s_ in zip(a['lines'], Ls)] + ([(a['edge'][2], _d2(_p(a['edge'][0]), _p(a['edge'][1])))] if 'edge' in a else [])
    check(f"golden · {i_}: every label is a length in one unit ({a['unit']}): " + ', '.join(sorted({t for t, _ in said})), all(m == _q(t) * _q(t) * u2 for t, m in said))
_half = lambda p, q: _go(p, q, NM.Fr(1, 2))
f1 = NM.phi
# tet-midline
L_, a = SEG['tet-midline'], FIG['tet-midline']
far, ways, onsph = set(), True, True
for t in itertools.combinations(w4, 3):
    for p, q in itertools.combinations([_half(x, y) for x, y in itertools.combinations(t, 2)], 2):
        ends = [_go(p, q, NM.PHI), _go(q, p, NM.PHI)]
        ways = ways and sorted(e in CF for e in ends) == [False, True]; onsph = onsph and all(NM.vdot(e, e) == r2 for e in ends); far |= {e for e in ends if e in CF}
check('golden · tet-midline: a midline carried on by the golden section ends on the sphere; one way round at a touching point, the other way between them', ways and onsph)
check('golden · tet-midline: twelve lines find twelve touching points, and the last four are opposite the corners', len(far) == 12 and not far & set(w4) and far | set(w4) | {_neg(p) for p in w4} == set(CF))
mids = {_half(p, q) for p, q in itertools.combinations(w4, 2)}
c_, p_ = _p(a['ring'][0]), _p(a['ring'][1]); on_ = [p for p in w4 if _d2(c_, p) == _d2(c_, p_)]
check('golden · tet-midline: the line drawn, the edge named, and the circle round the face through the end of the line', L_[0][0] in mids and L_[0][1] == L_[1][0] == _go(L_[0][0], L_[1][1], f1) and L_[0][1] in mids and L_[1][1] in far
      and {_p(x) for x in a['edge'][:2]} <= set(w4) and p_ in w4 and len(on_) == 3 and _c(on_) == c_ and _d2(c_, L_[1][1]) == _d2(c_, p_) and NM.vdot(NM.vsub(L_[1][1], c_), c_) == 0)
check("golden · tet-midline: where the short part is 1 the icosahedron's edge is 3√2/Φ ≈ 2.622 and the tetrahedron's 2Φ ≈ 3.236", _d2(L_[1][0], L_[1][1]) * 18 == NM.pw(2) * e2 and near(ex('2Φ') / ex('3√2/Φ'), ex('Φ²√2/3')) and abs(mn(ex('3√2/Φ')) - 2.622) < 5e-4 and abs(mn(ex('2Φ')) - 3.236) < 5e-4)
# tet-radius
(o_, c_, _), (c2, m_, _) = SEG['tet-radius']
check('golden · tet-radius: center, corner, middle of the nearest edge, with a right angle at the corner', o_ == _O and c_ == c2 and c_ in w4 and any(m_ == _half(p, q) for p, q in itertools.combinations(CF[c_], 2)) and NM.vdot(c_, NM.vsub(m_, c_)) == 0)
check("golden · tet-radius: √3/6 and Φ²√3/6 of the icosahedron's edge", _d2(c_, m_) * 12 == e2 and r2 * 12 == NM.pw(4) * e2)
# tet-triangle
L_ = SEG['tet-triangle']
check('golden · tet-triangle: every corner is Φ edges from the three corners of the opposite face', all(_d2(c, p) == NM.pw(2) * e2 for c in w4 for p in CF[_neg(c)]))
check('golden · tet-triangle: the triangle drawn', L_[0][0] == L_[1][0] and L_[0][0] in w4 and {L_[0][1], L_[1][1]} == set(L_[2][:2]) and set(L_[2][:2]) <= set(CF[_neg(L_[0][0])]))
# tet-cuts
ok_ = True
for t in w4:   # each of the triangles, from either base corner
    for p, q in itertools.permutations(CF[_neg(t)], 2):
        c1, c2 = _go(t, p, f1), _go(t, q, f1); v = NM.vsub(c1, q)
        ok_ = ok_ and _d2(t, c1) == e2 and _d2(q, c1) == e2 and _d2(c1, p) == NM.pw(-2) * e2 and NM.PHI * NM.vdot(v, NM.vsub(p, q)) == NM.vdot(v, NM.vsub(t, q)) and _go(q, c1, f1) == _go(p, c2, f1)
check('golden · tet-cuts: in all 24 cases the line halves the base angle, meets the long side 1 from the tip and φ from the base, is 1 long, and crosses the other such line at its golden cut', ok_)
L_, a = SEG['tet-cuts'], FIG['tet-cuts']
(a_, x_, _), (x1, cb, _), (b_, x2, _), (x3, ca, _), (a2, b2, _) = L_[:5]; tip = L_[5][0]
check('golden · tet-cuts: the lines drawn', tip in w4 and (a2, b2) == (a_, b_) and {a_, b_} <= set(CF[_neg(tip)]) and cb == _go(tip, b_, f1) and ca == _go(tip, a_, f1) and x_ == x1 == x2 == x3 == _go(a_, cb, f1) == _go(b_, ca, f1)
      and [l[:2] for l in L_[5:]] == [(tip, cb), (cb, b_), (tip, ca), (ca, a_)])
t1, t2, t3 = [_p(v) for v in a['fill'][0]]
check('golden · tet-cuts: the small triangle, tinted, is golden', (t1, t2, t3) == (a_, b_, cb) and _d2(t1, t2) == _d2(t1, t3) == e2 and _d2(t2, t3) * NM.pw(2) == e2)
# golden-rectangles, duals, five-cubes: every line drawn is an edge or a chord of the solids the page shows
def _edges(L): return {frozenset(x) for x in L.edges()}
def _rows(i): return {k: {frozenset(l[:2]) for l in SEG[i] if l[2] == k} for k in ('long', 'short')}
M_, a, R_ = {L.key: L for L in NM.model(D, 'golden-rectangles', 'icosa')}, FIG['golden-rectangles'], _rows('golden-rectangles')
quads = [[_p(v) for v in q] for q in a['fill']]; nrm = [NM.vcross(NM.vsub(q[1], q[0]), NM.vsub(q[2], q[0])) for q in quads]
check('golden · golden-rectangles: three rectangles at right angles on the 12 corners, short sides six edges', {p for q in quads for p in q} == set(M_['ico1'].pts)
      and len(R_['short']) == len(R_['long']) == 6 and R_['short'] <= _edges(M_['ico1']) and R_['short'] | R_['long'] == {frozenset((q[t], q[(t + 1) % 4])) for q in quads for t in range(4)}
      and all(NM.vsub(q[1], q[0]) == NM.vsub(q[2], q[3]) and NM.vdot(NM.vsub(q[1], q[0]), NM.vsub(q[3], q[0])) == 0 for q in quads) and all(NM.vdot(x, y) == 0 for x, y in itertools.combinations(nrm, 2)))
check('golden · golden-rectangles: each long side joins two neighbors of a corner that are not neighbors themselves', all(s not in _edges(M_['ico1']) and any(all(frozenset((c, e)) in _edges(M_['ico1']) for e in s) for c in M_['ico1'].pts) for s in R_['long']))
M_, R_ = {L.key: L for L in NM.model(D, 'duals', 'dodeca')}, _rows('duals')
dE, iE = _edges(M_['dod1']), _edges(M_['icoD'])
cross_ = [(x, y) for x in iE for y in dE if _half(*x) == _half(*y) and NM.vdot(NM.vsub(*x), NM.vsub(*y)) == 0]
check('golden · duals: 30 crossings, each at the middle of both edges and at a right angle, all Φ²/2 from the center; the one drawn is one of them', len(cross_) == 30 and all(NM.vdot(_half(*x), _half(*x)) * 4 == NM.pw(4) and _d2(*x) == NM.pw(2) * _d2(*y) for x, y in cross_)
      and (next(iter(R_['long'])), next(iter(R_['short']))) in cross_ and _d2(*next(iter(R_['short']))) == 1)
check('duals: the cube and octahedron have edges in the ratio √2, the two tetrahedra equal edges', [(lambda A, B: _d2(*next(iter(_edges(B)))) / _d2(*next(iter(_edges(A)))))(*NM.model(D, 'duals', o)) for o in ('cube', 'tetra')] == [2, 1])
M_, a, R_ = {L.key: L for L in NM.model(D, 'five-cubes', 'five')}, FIG['five-cubes'], _rows('five-cubes')
def _on_face(e):   # the two ends share exactly one corner's two edges: a diagonal of one pentagon
    return e not in _edges(M_['dod1']) and sum(all(frozenset((c, x)) in _edges(M_['dod1']) for x in e) for c in M_['dod1'].pts) == 1
cubeE = [e for k in range(5) for e in _edges(M_['c' + str(k)])]
check("golden · five-cubes: all 60 cube edges are diagonals of the pentagons, and the one drawn stands on two sides", len(cubeE) == len(set(cubeE)) == 60 and all(_on_face(e) for e in cubeE) and R_['long'] <= _edges(M_['c0']) and len(R_['short']) == 2 and R_['short'] <= _edges(M_['dod1'])
      and {p for q in a['fill'] for v in q for p in [_p(v)]} == set().union(*R_['short']) and near(2 * sp.cos(sp.pi / 5), PHI))
# ---- the Golden tab's groups, and where the search found nothing beyond the golden nest ----
gnest = {g['id']: g.get('nest', 'golden') for g in GD['groups']}
check('golden: every aspect sits in a group of its own nest (' + ', '.join(sorted(set(gnest.values()))) + ')',
      all(a['group'] in gnest and gnest[a['group']] == a.get('nest', 'golden') for a in GD['aspects']))
import importlib.util as _ilu
_spec = _ilu.spec_from_file_location('find_golden', os.path.join(HERE, 'find-golden.py')); FG = _ilu.module_from_spec(_spec)
_argv = sys.argv; sys.argv = [sys.argv[0]]; _spec.loader.exec_module(FG); sys.argv = _argv
_quiet = lambda *a, **k: None
_none_new = {}
for _n, _o in [('two-paths', 'both'), ('golden-rectangles', 'icosa'), ('golden-rectangles', 'dodeca'), ('duals', 'dodeca'), ('duals', 'cube'), ('duals', 'tetra'), ('kepler', 'nest'), ('five-tetrahedra', 'five')]:
    _r = FG.run(_n, _o, out=_quiet, planes=False)
    _none_new[f'{_n}:{_o}'] = all('new' not in k['nov'] for k in _r['kinds'])
check('golden · searched: no golden cut beyond the golden nest\'s own among the corners and edge crossings of ' + ', '.join(_none_new), all(_none_new.values()))
_grid = {f'{_n}:{_o}': len(FG.run(_n, _o, out=_quiet, planes=False)['kinds']) for _n, _o in [('fill-cubes', '3'), ('fill-cubes', '4'), ('fill-tetra', '2')]}
check('golden · searched: no golden cut at all on the grids of ' + ', '.join(_grid) + ' (every squared length a whole number)', not any(_grid.values()))
_new = {}
for a in GD['aspects']:
    if a['kind'] == 'line' and a.get('nest'):
        _r = FG.run(a['nest'], a.get('sub') or NM.MODELS[a['nest']][1], out=_quiet, planes=False)
        _P = {NM.key(fl(pt(q))) for _, q in a['points']}
        _new[a['id']] = any(_P == {NM.key(NM.mv(m, p)) for p in k['pts']} for k in _r['kinds'] for m in GRP['Ih'])
check('golden · tools/find-golden.py finds each line of the other nests, point for point: ' + ', '.join(_new), all(_new.values()))
# ===== checks end =====

