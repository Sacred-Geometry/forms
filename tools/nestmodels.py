"""nestmodels.py: the corners of every nest and fill on the Platonic Solids page, exactly, layer by layer.

Shared by tools/find-golden.py (the search) and tools/check-solids.py (the Golden tab's claims). Each model is a list of
layers named with the page's own layer keys (js/platonic-solids.js, buildNest and buildPreset), so an aspect in
data/platonic-solids.json can name the layer a point belongs to. Unit: the dodecahedron edge of the golden nest's
step 5 (= 1), as everywhere in the data.

Numbers: almost every corner lies in Q(√5), so a coordinate is a Q5 (a + b√5, a and b fractions): sums, products,
quotients and comparisons are exact and fast. Kepler's nest is the exception (its scales carry √3 and more); its corners
are SymPy expressions (Q5 points are turned into SymPy the same way, so the checker reads both alike).
"""
import json, os, re, math, itertools
from fractions import Fraction as Fr
import sympy as sp

HERE = os.path.dirname(os.path.abspath(__file__))
PHI_S = (1 + sp.sqrt(5)) / 2

# ---------- exact text → SymPy (the same reading as check-solids.py's ex()) ----------
SUP = {'⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9'}
def ex(text):
    s = str(text).strip().replace('−', '-').replace('×', '*').replace('·', '*').replace('κ', '√(Φ√5)')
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
    return sp.sympify(''.join(out), locals={'PHI': PHI_S, 'phi': PHI_S - 1})

# ---------- Q(√5) ----------
R5 = math.sqrt(5)
class Q5:
    __slots__ = ('a', 'b')
    def __init__(self, a=0, b=0): self.a, self.b = Fr(a), Fr(b)
    @staticmethod
    def of(x):
        if isinstance(x, Q5): return x
        if isinstance(x, (int, Fr)): return Q5(x)
        e = sp.nsimplify(sp.expand(sp.radsimp(sp.sympify(x))))
        a, b = e.subs(sp.sqrt(5), 0), sp.expand((e - e.subs(sp.sqrt(5), 0)) / sp.sqrt(5))
        if not (a.is_Rational and b.is_Rational): raise ValueError(f'{x} is not in Q(√5)')
        return Q5(Fr(int(a.p), int(a.q)), Fr(int(b.p), int(b.q)))
    def __add__(s, o): o = Q5.of(o); return Q5(s.a + o.a, s.b + o.b)
    __radd__ = __add__
    def __sub__(s, o): o = Q5.of(o); return Q5(s.a - o.a, s.b - o.b)
    def __rsub__(s, o): return Q5.of(o) - s
    def __neg__(s): return Q5(-s.a, -s.b)
    def __mul__(s, o): o = Q5.of(o); return Q5(s.a * o.a + 5 * s.b * o.b, s.a * o.b + s.b * o.a)
    __rmul__ = __mul__
    def __truediv__(s, o):
        o = Q5.of(o); n = o.a * o.a - 5 * o.b * o.b
        return Q5((s.a * o.a - 5 * s.b * o.b) / n, (s.b * o.a - s.a * o.b) / n)
    def __eq__(s, o): o = Q5.of(o); return s.a == o.a and s.b == o.b
    def __hash__(s): return hash((s.a, s.b))
    def __float__(s): return float(s.a) + float(s.b) * R5
    def sign(s):   # exact sign of a + b√5
        if s.b == 0: return (s.a > 0) - (s.a < 0)
        if s.a == 0: return (s.b > 0) - (s.b < 0)
        if (s.a > 0) == (s.b > 0): return 1 if s.a > 0 else -1
        return (1 if s.a > 0 else -1) * (1 if s.a * s.a > 5 * s.b * s.b else -1)
    def sym(s): return sp.Rational(s.a.numerator, s.a.denominator) + sp.Rational(s.b.numerator, s.b.denominator) * sp.sqrt(5)
    def __repr__(s): return text(s)

PHI = Q5(Fr(1, 2), Fr(1, 2)); phi = PHI - 1
def pw(k): return PHI_POW[k]
PHI_POW = {0: Q5(1)}
for _k in range(1, 25): PHI_POW[_k] = PHI_POW[_k - 1] * PHI; PHI_POW[-_k] = PHI_POW[-_k + 1] * phi

SUPW = str.maketrans('0123456789-', '⁰¹²³⁴⁵⁶⁷⁸⁹⁻')
def _frac(c, tail=''):   # c·tail as text: 3Φ/2, −Φ²/2, 1/2
    n, d = c.numerator, c.denominator
    s = ('−' if n < 0 else '') + ((str(abs(n)) if abs(n) != 1 or not tail else '') + tail) + ('/' + str(d) if d != 1 else '')
    return s
def text(q):
    """A Q5 as exact text in the data's style: a rational, c·Φᵏ or c·φᵏ, else (a + b√5)/d."""
    q = Q5.of(q)
    if q.b == 0: return _frac(q.a) if q.a.denominator != 1 else str(q.a.numerator).replace('-', '−')
    for k in sorted(range(-12, 13), key=abs):
        if k == 0: continue
        c = q / pw(k)
        if c.b == 0:
            return _frac(c.a, ('Φ' if k > 0 else 'φ') + (str(abs(k)).translate(SUPW) if abs(k) > 1 else ''))
    d = math.lcm(q.a.denominator, q.b.denominator); a, b = q.a * d, q.b * d
    body = (str(int(a)) if a else '') + (' + ' if b > 0 and a else ' − ' if b < 0 and a else '−' if b < 0 else '') + (str(abs(int(b))) if abs(b) != 1 else '') + '√5'
    return (('(' + body + ')') if d != 1 and a else body).replace('-', '−') + ('/' + str(d) if d != 1 else '')
def len_text(q2):
    """A length from its square (a Q5) as exact text: Φᵏ√c, Φᵏκ√c (κ = √(Φ√5)), else √(…)."""
    q2 = Q5.of(q2)
    for k in sorted(range(-12, 13), key=abs):
        for kap in (False, True):
            c = q2 / pw(2 * k) / (PHI * Q5(0, 1) if kap else 1)
            if c.b == 0 and c.a > 0:
                r = sp.sqrt(sp.Rational(c.a.numerator, c.a.denominator))
                rt = str(r).replace('sqrt(', '√').replace(')', '').replace('*', '')
                pre = ('Φ' if k > 0 else 'φ') + (str(abs(k)).translate(SUPW) if abs(k) > 1 else '') if k else ''
                if kap: pre += 'κ'
                if not pre: return rt
                if rt == '1': return pre
                if rt.startswith('1/'): return pre + rt[1:]
                return (rt.split('/')[0] if '/' in rt else rt).replace('√', pre + '√') + ('/' + rt.split('/')[1] if '/' in rt else '')
    return '√(' + text(q2) + ')'

# ---------- points and solids ----------
def vadd(p, q): return tuple(a + b for a, b in zip(p, q))
def vsub(p, q): return tuple(a - b for a, b in zip(p, q))
def vmul(p, k): return tuple(a * k for a in p)
def vdot(p, q):
    s = Q5(0)
    for a, b in zip(p, q): s = s + a * b
    return s
def vcross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def fpt(p): return tuple(float(c) for c in p)

def _signs(v):
    out = set()
    for s in itertools.product((1, -1), repeat=3): out.add(tuple(c * t for c, t in zip(v, s)))
    return out
def _cyc(v): return [v, (v[2], v[0], v[1]), (v[1], v[2], v[0])]
def _corners(spec):
    base = tuple(Q5.of(ex(t)) for t in spec['base'])
    out = []
    for g in (_cyc(base) if spec['cyclic'] else [base]):
        for p in _signs(g):
            if p not in out: out.append(p)
    return out

def base_solids(D):
    C = D['coordinates']
    cube = _corners(C['cube'])
    dode = cube + [p for p in _corners(C['dodecahedronExtra']) if p not in cube]
    octa, icosa = _corners(C['octahedron']), _corners(C['icosahedron'])
    tetA = [p for p in cube if (p[0] * p[1] * p[2]).sign() > 0]
    tetB = [p for p in cube if (p[0] * p[1] * p[2]).sign() < 0]
    return {'icosa': icosa, 'octa': octa, 'tetA': tetA, 'tetB': tetB, 'cube': cube, 'dode': dode}

def scaled(V, k): k = Q5.of(k); return [vmul(p, k) for p in V]
def edges_of(V):
    """Index pairs at the shortest distance: the edges of a Platonic solid."""
    d2 = {}
    for i, j in itertools.combinations(range(len(V)), 2):
        q = vdot(vsub(V[i], V[j]), vsub(V[i], V[j])); d2[(i, j)] = q
    m = min(d2.values(), key=float)
    return [ij for ij, q in d2.items() if q == m]
def faces_of(V):
    """Faces of a centered convex solid: the corners farthest along each direction that gives a face (by brute force)."""
    E = edges_of(V); nb = {i: set() for i in range(len(V))}
    for i, j in E: nb[i].add(j); nb[j].add(i)
    faces = []
    for i, j in E:
        for k in nb[i] & nb[j] or nb[j]:
            if k in (i, j): continue
            n = vcross(vsub(V[j], V[i]), vsub(V[k], V[i]))
            if vdot(n, V[i]).sign() < 0: n = vmul(n, -1)
            off = vdot(n, V[i])
            on = frozenset(t for t in range(len(V)) if vdot(n, V[t]) == off)
            if all((vdot(n, V[t]) - off).sign() <= 0 for t in range(len(V))) and on not in [f[0] for f in faces]:
                faces.append((on, n, off))
    return faces
def reflect(V, n, off):
    nn = vdot(n, n)
    return [vsub(p, vmul(n, (vdot(n, p) - off) * 2 / nn)) for p in V]

def rot5(p, k):
    """p turned k × 72° about (0, Φ, 1), as js/polyhedra.js rot() does it: p c + (k̂ × p) s + k̂ (k̂·p)(1 − c).
    In Q(√5): c = cos 72° = φ/2, s k̂ = (0, Φ, 1)/2 (sin 72° = |(0, Φ, 1)|/2), (1 − c) k̂k̂ᵀ = (1 − c) a aᵀ/|a|²."""
    ax = (Q5(0), PHI, Q5(1)); a2 = vdot(ax, ax); c = phi / 2; sk = vmul(ax, Fr(1, 2))
    for _ in range(k % 5):
        p = vadd(vadd(vmul(p, c), vcross(sk, p)), vmul(ax, vdot(ax, p) * (1 - c) / a2))
    return p

# ---------- the symmetry turns: Ih (120), in floating point ----------
def _mm(a, b): return tuple(tuple(sum(a[i][k] * b[k][j] for k in range(3)) for j in range(3)) for i in range(3))
def mv(a, v): return tuple(sum(a[i][k] * v[k] for k in range(3)) for i in range(3))
def _near(a, b): return all(abs(x - y) < 1e-9 for r, s in zip(a, b) for x, y in zip(r, s))
def _det(a): return a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0])
def _rot(ax, t):
    n = math.sqrt(sum(x * x for x in ax)); x, y, z = (c / n for c in ax); c, s_, C = math.cos(t), math.sin(t), 1 - math.cos(t)
    return ((c + x * x * C, x * y * C - z * s_, x * z * C + y * s_), (y * x * C + z * s_, c + y * y * C, y * z * C - x * s_), (z * x * C - y * s_, z * y * C + x * s_, c + z * z * C))
def _groups():
    I = ((1.0, 0.0, 0.0), (0.0, 1.0, 0.0), (0.0, 0.0, 1.0))
    cyc = [I, ((0.0, 0.0, 1.0), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0)), ((0.0, 1.0, 0.0), (0.0, 0.0, 1.0), (1.0, 0.0, 0.0))]
    sg = [tuple(tuple(float(s_[i]) if i == j else 0.0 for j in range(3)) for i in range(3)) for s_ in itertools.product((1, -1), repeat=3)]
    Th = [_mm(c, g) for c in cyc for g in sg]
    out, gens = [I], Th + [_rot([0, (1 + R5) / 2, 1], 2 * math.pi / 5)]
    while True:
        new = []
        for a in out:
            for b in gens:
                m = _mm(a, b)
                if not any(_near(m, c) for c in out) and not any(_near(m, c) for c in new): new.append(m)
        if not new: break
        out += new
    return {'Th': Th, 'T': [m for m in Th if _det(m) > 0], 'Ih': out, 'I': [m for m in out if _det(m) > 0]}
GROUPS = _groups()
def model_turns(L):
    """The turns of Ih that keep the model: each layer goes onto itself, or onto a layer of its class (the five cubes swap)."""
    cls = {}
    for Ly in L: cls.setdefault(Ly.cls, []).append(Ly.f)
    sets = {c: [frozenset(key(f) for f in fs) for fs in v] for c, v in cls.items()}
    return [m for m in GROUPS['Ih'] if all(all(frozenset(key(mv(m, f)) for f in fs) in sets[c] for fs in v) for c, v in cls.items())]

def key(p, nd=6): return tuple(round(x, nd) + 0.0 for x in p)

# ---------- the models ----------
class Layer:
    def __init__(self, k, label, pts, parts=None, exact=True, cls=None):
        self.key, self.label, self.pts, self.cls = k, label, pts, cls or k   # cls: layers a turn may swap (the five cubes)      # pts: Q5 tuples (or SymPy tuples where exact is 'sympy')
        self.parts = parts or [pts]                          # the solids a layer is made of (a ring of 12 is 12 parts), for edges
        self.exact = exact
        self.f = [fpt(p) if exact is True else tuple(float(sp.N(c, 30)) for c in p) for p in pts]
    def sym(self, i): p = self.pts[i]; return tuple(c.sym() for c in p) if self.exact is True else p
    def edges(self):
        out = []
        for P in self.parts:
            for i, j in edges_of(P): out.append((P[i], P[j]))
        return out

MODELS = {   # name: (options, default); the page's S.sub defaults
    'golden': (['nest', 'star', 'cycles'], 'nest'),
    'two-paths': (['both'], 'both'),
    'tet-icosa': (['inside'], 'inside'),   # the page's other options have corners outside Q(√5)
    'duals': (['dodeca', 'cube', 'tetra'], 'dodeca'),
    'five-cubes': (['five'], 'five'),
    'five-tetrahedra': (['five', 'ten'], 'five'),
    'golden-rectangles': (['icosa', 'dodeca'], 'icosa'),
    'kepler': (['nest'], 'nest'),
    'fill-cubes': (['3', '4'], '3'),
    'fill-tetra': (['2', '3'], '2'),
    'fill-dodeca': (['ring'], 'ring'),
    'fill-icosa': (['ring'], 'ring'),
}

def model(D, name, opt=None):
    """The layers of one nest or fill, keyed as on the page. opt is the page's option (S.sub), or for the golden nest
    'nest' (steps 1–9), 'star' (step 3 as the star: adds tetB), 'cycles' (one cycle in and two out: dod0 to dodx2)."""
    B = base_solids(D); opt = opt or MODELS[name][1]
    P3, P6, P9 = pw(3), pw(6), pw(9)
    L = []
    if name == 'golden':
        if opt == 'cycles': L.append(Layer('dod0', 'dodecahedron, one cycle in', scaled(B['dode'], pw(-3))))
        L += [Layer('ico1', 'icosahedron', B['icosa']), Layer('oct', 'octahedron', B['octa']), Layer('tet', 'tetrahedron', B['tetA'])]
        if opt == 'star': L.append(Layer('tetB', 'mirror tetrahedron', B['tetB']))
        L += [Layer('cube', 'cube', B['cube']), Layer('dod1', 'dodecahedron', B['dode']),
              Layer('ico2', 'step 7 icosahedron', scaled(B['icosa'], P3)), Layer('dod2', 'step 9 dodecahedron', scaled(B['dode'], P3))]
        if opt == 'cycles':
            L += [Layer('icox1', 'step 11 icosahedron', scaled(B['icosa'], P6)), Layer('dodx1', 'step 13 dodecahedron', scaled(B['dode'], P6)),
                  Layer('icox2', 'step 15 icosahedron', scaled(B['icosa'], P9)), Layer('dodx2', 'step 17 dodecahedron', scaled(B['dode'], P9))]
    elif name == 'two-paths':
        L = [Layer('ico1', 'icosahedron', B['icosa']), Layer('oct', 'octahedron', B['octa']), Layer('tet', 'tetrahedron', B['tetA']),
             Layer('cube', 'cube', B['cube']), Layer('dod1', 'dodecahedron', B['dode'])]
    elif name == 'tet-icosa':
        L = [Layer('ico1', 'icosahedron', B['icosa']), Layer('tet', 'tetrahedron on four face centers', scaled(B['tetB'], Fr(1, 3)))]
    elif name == 'duals':
        if opt == 'dodeca': L = [Layer('dod1', 'dodecahedron', B['dode']), Layer('icoD', 'icosahedron', scaled(B['icosa'], pw(2)))]
        elif opt == 'cube': L = [Layer('cube', 'cube', B['cube']), Layer('octD', 'octahedron', scaled(B['octa'], 2))]
        else: L = [Layer('tet', 'tetrahedron', B['tetA']), Layer('tetB', 'mirror tetrahedron', B['tetB'])]
    elif name in ('five-cubes', 'five-tetrahedra'):
        L = [Layer('dod1', 'dodecahedron', B['dode'])]
        base = B['cube'] if name == 'five-cubes' else B['tetA']
        for k in range(5): L.append(Layer('c' + str(k), ('cube ' if name == 'five-cubes' else 'tetrahedron ') + str(k + 1), [rot5(p, k) for p in base], cls='c'))
        if name == 'five-tetrahedra' and opt == 'ten':
            for k in range(5): L.append(Layer('m' + str(k), 'mirror tetrahedron ' + str(k + 1), [rot5(p, k) for p in B['tetB']], cls='m'))
    elif name == 'golden-rectangles':
        L = [Layer('ico1', 'icosahedron', B['icosa'])]
        if opt == 'dodeca': L.append(Layer('dod1', 'dodecahedron', B['dode']))
    elif name == 'kepler':   # outside in, each solid's corner sphere the face sphere of the one before; the cube's corners on radius 1
        order = {'cube': 'cube', 'tetrahedron': 'tetA', 'dodecahedron': 'dode', 'icosahedron': 'icosa', 'octahedron': 'octa'}
        keyof = {'cube': 'kcube', 'tetrahedron': 'ktetra', 'dodecahedron': 'kdodeca', 'icosahedron': 'kicosa', 'octahedron': 'kocta'}
        r = sp.Integer(1)
        for nm in D['kepler']['order']:
            V = B[order[nm]]; R = sp.sqrt(vdot(V[0], V[0]).sym()); f = faces_of(V)[0]
            rin = f[2].sym() / sp.sqrt(vdot(f[1], f[1]).sym())
            pts = [tuple(sp.radsimp(c.sym() * r / R) for c in p) for p in V]
            L.append(Layer(keyof[nm], nm, pts, exact='sympy')); r = sp.radsimp(r * rin / R)
    elif name == 'fill-cubes':   # n × n × n cubes of edge 1: the corners of the grid (whole or half-whole numbers)
        n = int(opt); h = Fr(n, 2)
        L = [Layer('cubes', f'{n}×{n}×{n} cubes', [tuple(Q5(Fr(c) - h) for c in t) for t in itertools.product(range(n + 1), repeat=3)])]
    elif name == 'fill-tetra':   # the tetrahedra and octahedra of a star tetrahedron's fill: corners on the face-centered cubic lattice
        n = int(opt) * 2
        L = [Layer('star', 'star tetrahedron fill', [tuple(Q5(c) for c in t) for t in itertools.product(range(-n, n + 1), repeat=3) if sum(t) % 2 == 0 and sum(map(abs, t)) <= n])]
    elif name in ('fill-dodeca', 'fill-icosa'):
        V = B['dode'] if name == 'fill-dodeca' else B['icosa']
        nbr = [reflect(V, n, off) for _, n, off in faces_of(V)]
        first = 'dc' if name == 'fill-dodeca' else 'ic'
        seen, ring = set(), []
        for N in nbr:
            for p in N:
                if p not in seen: seen.add(p); ring.append(p)
        L = [Layer(first, 'first ' + ('dodecahedron' if name == 'fill-dodeca' else 'icosahedron'), V),
             Layer('ring', 'neighbor', ring, parts=nbr)]
    return L

def load(path=None):
    return json.load(open(path or os.path.join(HERE, '..', 'data', 'platonic-solids.json'), encoding='utf-8'))
