#!/usr/bin/env python3
"""check-archimedean.py · every value in data/archimedean-solids.json, in exact arithmetic with SymPy.
Each solid's corners are read from their exact text into a number field: Q(√2), Q(√5), Q(t) for the snub cube (t³ = t² + t + 1) or
Q(ξ) for the snub dodecahedron (ξ³ = 2ξ + Φ, which holds √5 too). In that field, with no rounding, the script checks:
counts; equal edges; every face flat, regular and on the outside; the corner pattern; every corner equally far from the center; that the
solid's symmetries carry the first corner to every other (this is what the near miss, the elongated square gyrobicupola, fails); and that
the texts for the radii, face distances, angles between faces, area and volume are the values computed from the corners.
It also cuts each Platonic solid at the depth t of `cuts` and checks that the corners left are the named solid's, with the volume and
area left. Decimals are used only to find which corners share a face and to take the sign of numbers already known to be nonzero.
The drawn solids are measured in Node by tools/check-archimedean.mjs. Usage: python3 tools/check-archimedean.py"""
import json, re, sys
from collections import Counter
from functools import reduce
from itertools import combinations, permutations, product
from math import isqrt
from pathlib import Path
from sympy import CRootOf, Integer, Poly, QQ, Rational, Symbol, minimal_polynomial, pi, simplify, sin, sqrt, symbols, sympify
import mpmath as mp

mp.mp.dps = 60
D = json.loads((Path(__file__).resolve().parent.parent / 'data/archimedean-solids.json').read_text(encoding='utf-8'))
fails, count = [], 0


def check(c, m):
    global count
    count += 1
    if not c:
        fails.append(m)
        print('FAIL ' + m)


# ---------- the number fields ----------
x = symbols('x')


class Field:
    """Q(θ), with θ the largest real root of a polynomial; elements are SymPy's exact algebraic field elements."""

    def __init__(self, poly, d=None):
        self.poly = Poly(poly, x)
        self.root = max((r for r in self.poly.all_roots() if r.is_real), key=lambda r: r.evalf(30))
        self.K = QQ.algebraic_field(self.root)
        # θ in the field: SymPy may choose another generator, so convert and check
        self.theta = self.K.from_sympy(self.root)
        self.num = mp.mpf(str(self.root.evalf(70)))
        assert self.value(sum((self.theta ** k[0] * self.q(c) for k, c in self.poly.terms()), self.q(0))) == 0
        self.d, self.sqrt_d = d, None

    def q(self, r):
        r = Rational(r)
        return self.K.convert(QQ(r.p, r.q))

    def value(self, e):
        g = mp.mpf(str(self.K.ext.as_expr().evalf(70)))
        return reduce(lambda a, c: a * g + mp.mpf(int(c.numerator)) / int(c.denominator), e.to_list(), mp.mpf(0))

    def sign(self, e):
        if e == self.q(0):
            return 0
        v = self.value(e)
        assert abs(v) > mp.mpf(10) ** -40, 'too close to zero to read a sign'
        return 1 if v > 0 else -1


def field(kind):
    if kind == '√2':
        F = Field(x ** 2 - 2, 2); F.sqrt_d = F.theta; F.names = {}
    elif kind == '√5':
        F = Field(x ** 2 - 5, 5); F.sqrt_d = F.theta; F.names = {}
    elif kind == 't':
        F = Field(x ** 3 - x ** 2 - x - 1); F.names = {'t': F.theta}
    else:   # Φ = ξ³ − 2ξ and Φ² = Φ + 1 give one equation of degree 6 for ξ
        P = Poly((x ** 3 - 2 * x) ** 2 - (x ** 3 - 2 * x) - 1, x)
        F = Field(P, 5); F.sqrt_d = F.q(2) * (F.theta ** 3 - F.q(2) * F.theta) - F.q(1); F.names = {'ξ': F.theta}
    if F.sqrt_d is not None:
        assert F.sqrt_d * F.sqrt_d == F.q(F.d) and F.sign(F.sqrt_d) > 0
    if F.d == 5:
        F.names['Φ'] = (F.q(1) + F.sqrt_d) / F.q(2)
        F.names['φ'] = F.names['Φ'] - F.q(1)
    if 'ξ' in F.names:
        for k, c in D['constants'].items():
            if 'is' in c:
                F.names[k] = in_field(c['is'], F)
    return F


# ---------- exact text ----------
class Rad:
    """A sum of terms c√r with c and r in the field; r = 1 marks a term that lies in the field."""

    def __init__(self, F, terms):
        self.F, out = F, []
        for c, r in terms:
            if F.sign(c) == 0 or F.sign(r) == 0:
                continue
            for o in out:
                if o[1] == r:
                    o[0] = o[0] + c
                    break
            else:
                out.append([c, r])
        self.t = [(c, r) for c, r in out if F.sign(c)]

    def __add__(self, o): return Rad(self.F, self.t + o.t)
    def __neg__(self): return Rad(self.F, [(-c, r) for c, r in self.t])
    def __sub__(self, o): return self + (-o)

    def __mul__(self, o):
        out = []
        for a, r in self.t:
            for b, s in o.t:
                out.append((a * b * r, self.F.q(1)) if r == s else (a * b, r * s))
        return Rad(self.F, [tidy(self.F, c, r) for c, r in out])

    def __truediv__(self, o):
        F = self.F
        if len(o.t) == 1:
            c, r = o.t[0]
            return self * Rad(F, [(F.q(1) / (c * r), r)])
        # (a + b√r) in the denominator: multiply by its conjugate
        assert len(o.t) == 2 and any(r == F.q(1) for _, r in o.t), 'a denominator this reader does not know'
        a, b = o.t
        conj = Rad(F, [a, (-b[0], b[1])])
        return self * conj / (o * conj)

    def root(self):
        assert len(self.t) <= 1 and all(r == self.F.q(1) for _, r in self.t), 'a root of a root'
        if not self.t:
            return self
        c = self.t[0][0]
        assert self.F.sign(c) > 0, 'root of a negative number'
        return Rad(self.F, [tidy(self.F, self.F.q(1), c)])

    def equals(self, o):
        """Exact equality: the terms of the difference must cancel. Two terms cancel when their signs differ and their squares c²r are the same
        element of the field; terms whose radicands differ by a square k² of the field (see field_root) are joined first."""
        F, z = self.F, (self - o).t
        while z:
            c, r = z.pop()
            twin = next((i for i, (b, s) in enumerate(z) if b * b * s == c * c * r and F.sign(b) != F.sign(c)), None)
            if twin is not None:
                z.pop(twin)
                continue
            rest = []
            for b, s in z:   # b√s = b·√(s/r)·√r
                k = field_root(F, s / r)
                if k is None:
                    rest.append((b, s))
                else:
                    c = c + b * k
            z = rest
            if F.sign(c):
                return False
        return True

    def value(self):
        return sum((self.F.value(c) * mp.sqrt(self.F.value(r)) for c, r in self.t), mp.mpf(0))


def field_root(F, e):
    """√e as an element of the field when it is a rational or a rational times √d; None when it is neither (or when e is not rational and no such root is found)."""
    if e == F.q(1):
        return e
    ls = e.to_list()
    if len(ls) == 1:
        q = Rational(int(ls[0].numerator), int(ls[0].denominator))
        for m, unit in ((1, F.q(1)), (F.d, F.sqrt_d)):
            if m:
                s = q / m
                if s > 0 and isqrt(s.p) ** 2 == s.p and isqrt(s.q) ** 2 == s.q:
                    return F.q(Rational(isqrt(s.p), isqrt(s.q))) * unit
        return None
    if F.sqrt_d is None or F.poly.degree() != 2:
        return None
    # √(a + b√d) = p + q√d with p² + dq² = a and 2pq = b
    b, a = (Rational(int(c.numerator), int(c.denominator)) for c in ls)
    disc = a * a - F.d * b * b
    if disc < 0 or not sqrt(disc).is_rational:
        return None
    for sg in (1, -1):
        p2 = (a + sg * sqrt(disc)) / 2
        if p2 > 0 and sqrt(p2).is_rational:
            p = sqrt(p2)
            k = F.q(p) + F.q(b / (2 * p)) * F.sqrt_d
            k = k if F.sign(k) > 0 else -k
            assert k * k == e
            return k
    return None


def tidy(F, c, r):
    k = field_root(F, r)
    return (c, r) if k is None else (c * k, F.q(1))


def read(text, F):
    s, i = str(text).replace('-', '−').replace(' ', ''), 0
    one = lambda e: Rad(F, [(e, F.q(1))])

    def peek():
        return s[i] if i < len(s) else ''

    def number():
        nonlocal i
        m = re.match(r'\d+', s[i:])
        assert m, 'exact text: ' + text
        i += len(m[0])
        return one(F.q(int(m[0])))

    def bracket():
        nonlocal i
        assert peek() == '(', 'exact text: ' + text
        i += 1
        v = total()
        assert peek() == ')', 'exact text: ' + text
        i += 1
        return v

    def atom():
        nonlocal i
        c = peek()
        if c == '(':
            v = bracket()
        elif c == '√':
            i += 1
            v = (bracket() if peek() == '(' else number()).root()
        elif c in F.names and c:
            i += 1
            v = one(F.names[c])
        else:
            v = number()
        while peek() and peek() in '²³':
            v = v * v if peek() == '²' else v * v * v
            i += 1
        return v

    def times():
        nonlocal i
        v = atom()
        while peek() and peek() not in '+−)':
            if peek() == '/':
                i += 1
                v = v / atom()
            else:
                i += peek() == '·'
                v = v * atom()
        return v

    def total():
        nonlocal i
        if peek() == '−':
            i += 1
            v = -times()
        else:
            v = times()
        while peek() and peek() in '+−':
            c = peek()
            i += 1
            v = v + times() if c == '+' else v - times()
        return v

    v = total()
    assert i == len(s), 'exact text: ' + text
    return v


def in_field(text, F):
    v = read(text, F).t
    assert len(v) <= 1 and all(r == F.q(1) for _, r in v), text + ' is not in the field'
    return v[0][0] if v else F.q(0)


# ---------- corners ----------
CYC = [(0, 1, 2), (2, 0, 1), (1, 2, 0)]
SWAP = [(0, 2, 1), (2, 1, 0), (1, 0, 2)]
SIGNS = list(product((1, -1), repeat=3))
odd = lambda s: s.count(-1) % 2 == 1
PLACES = {
    'all': [(p, s) for p in CYC + SWAP for s in SIGNS],
    'all-even': [(p, s) for p in CYC + SWAP for s in SIGNS if not odd(s)],
    'cyclic': [(p, s) for p in CYC for s in SIGNS],
    'cyclic-even': [(p, s) for p in CYC for s in SIGNS if odd(s)],      # an even number of plus signs = an odd number of minus signs
    'rotation': [(p, s) for p in CYC for s in SIGNS if not odd(s)] + [(p, s) for p in SWAP for s in SIGNS if odd(s)],
}


def corners(entry, F):
    out = []
    for seed in entry['coordinates']['seeds']:
        v = [in_field(c, F) for c in seed]
        for p, s in PLACES[entry['coordinates']['rule']]:
            q = tuple(v[a] if b > 0 else -v[a] for a, b in zip(p, s))
            if q not in out:
                out.append(q)
    return out


sub = lambda a, b: tuple(p - q for p, q in zip(a, b))
dot = lambda a, b: a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
cross = lambda a, b: (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def solid(V, F):
    """Edges, faces and squared measures, all in the field. Raises nothing: returns None with a message when something is off."""
    n = len(V)
    d2 = {(i, j): dot(w, w) for i, j in combinations(range(n), 2) for w in [sub(V[i], V[j])]}
    e2 = min(set(d2.values()), key=F.value)
    E = [k for k, v in d2.items() if v == e2]
    near = {i: set() for i in range(n)}
    for i, j in E:
        near[i].add(j)
        near[j].add(i)
    f = [[float(F.value(c)) for c in v] for v in V]
    faces = {}
    for i in range(n):
        for j, k in combinations(sorted(near[i]), 2):
            # decimals say which corners lie in the plane through i, j, k; the field confirms it
            N = cross(sub(V[j], V[i]), sub(V[k], V[i]))
            Nf = [float(F.value(c)) for c in N]
            h = [sum(a * (b - c) for a, b, c in zip(Nf, p, f[i])) for p in f]
            if min(h) < -1e-7 and max(h) > 1e-7:
                continue
            on = frozenset(m for m in range(n) if abs(h[m]) < 1e-7)
            if on in faces:
                continue
            if max(h) > 1e-7:
                N = tuple(-c for c in N)
            base = dot(N, V[i])
            side = [F.sign(dot(N, V[m]) - base) for m in range(n)]
            if any((side[m] == 0) != (m in on) or side[m] > 0 for m in range(n)) or F.sign(base) <= 0:
                return None
            faces[on] = (N, base)
    return dict(e2=e2, E=E, near=near, faces=faces)


def ngon(n, F):
    """For an n-gon of edge 1: (inner radius squared, area) as exact text."""
    return {3: ('1/12', '√3/4'), 4: ('1/4', '1'), 5: ('(5 + 2√5)/20', '√(25 + 10√5)/4'), 6: ('3/4', '3√3/2'),
            8: ('(3 + 2√2)/4', '2 + 2√2'), 10: ('(5 + 2√5)/4', '5√(5 + 2√5)/2')}[n]


# the n-gon facts themselves: inner radius² = cot²(π/n)/4, by the equation cot²(π/n) solves, and area = n · inner radius / 2
def check_ngons():
    for n in (3, 4, 5, 6, 8, 10):
        F = FIELDS['√2' if n in (3, 4, 6, 8) else '√5']
        a2, area = ngon(n, F)
        c2 = in_field(a2, F) * F.q(4)
        # Im (c + i)^n = 0 with c = cot(π/n): Σ C(n, k) c^(n−k) (−1)^((k−1)/2) over odd k; for even n divide by c
        from math import comb
        tot = F.q(0)
        for k in range(1, n + 1, 2):
            tot = tot + F.q(comb(n, k) * (-1) ** ((k - 1) // 2)) * c2 ** ((n - k) // 2)
        check(tot == F.q(0) and abs(F.value(c2) - mp.cot(mp.pi / n) ** 2) < mp.mpf(10) ** -40, f'{n}-gon: inner radius')
        check(read(area, F).equals(read(f'√({a2})', F) * read(f'{n}/2', F)), f'{n}-gon: area')


def symmetries(family, chiral, F):
    """The rotations (and reflections) of the family as exact 3 × 3 matrices."""
    o, z = F.q(1), F.q(0)
    perm = lambda p, s: tuple(tuple((o if s[r] > 0 else -o) if c == p[r] else z for c in range(3)) for r in range(3))
    if family == 'tetra':
        return [perm(*k) for k in PLACES['all-even']]
    if family == 'cube':
        return [perm(*k) for k in PLACES['rotation' if chiral else 'all']]
    mul = lambda A, B: tuple(tuple(A[r][0] * B[0][c] + A[r][1] * B[1][c] + A[r][2] * B[2][c] for c in range(3)) for r in range(3))
    h, P, p = F.q(Rational(1, 2)), F.names['Φ'], F.names['φ']
    # a turn by 72° about (0, Φ, 1): ½[[φ, −1, Φ], [1, Φ, φ], [−Φ, φ, 1]] and the coordinate symmetries
    five = tuple(tuple(h * c for c in row) for row in ((p, -o, P), (o, P, p), (-P, p, o)))
    gens = [five] + [perm(*k) for k in PLACES['cyclic'] if not odd(k[1])]
    ident = perm((0, 1, 2), (1, 1, 1))
    tr = lambda A: tuple(zip(*A))
    assert mul(five, tr(five)) == ident, 'the 72° turn keeps lengths'
    G, i = [ident], 0
    seen = set(G)
    while i < len(G):
        for g in gens:
            m = mul(g, G[i])
            if m not in seen:
                seen.add(m)
                G.append(m)
        i += 1
    assert len(G) == 60, 'the 60 turns of the icosahedron'
    return G if chiral else G + [tuple(tuple(-c for c in r) for r in m) for m in G]


def least(cfg):
    turns = [l[i:] + l[:i] for l in (cfg, cfg[::-1]) for i in range(len(l))]
    return min(turns)


FIELDS = {}
for kind in ('√2', '√5', 't', 'ξ'):
    FIELDS[kind] = field(kind)
F2, F5 = FIELDS['√2'], FIELDS['√5']
check(minimal_polynomial(FIELDS['ξ'].root, x).as_poly(x).degree() == 6, 'ξ has degree 6, so its field holds √5')
t, xi = FIELDS['t'], FIELDS['ξ']
check(t.theta ** 3 == t.theta ** 2 + t.theta + t.q(1), 't³ = t² + t + 1')
check(xi.theta ** 3 == xi.q(2) * xi.theta + xi.names['Φ'], 'ξ³ = 2ξ + Φ')
for k, F in (('t', t), ('ξ', xi)):
    check(abs(F.value(F.theta) - mp.mpf(D['constants'][k]['value'])) < mp.mpf(10) ** -15, f'{k}: the decimals')
check_ngons()
kind_of = lambda e: 't' if e['id'] == 'snub-cube' else 'ξ' if e['id'] == 'snub-dodecahedron' else '√5' if e.get('family') == 'dodeca' or e['id'] in ('dodecahedron', 'icosahedron') else '√2'
built = {}


def study(e, archimedean):
    F, id_ = FIELDS[kind_of(e)], e['id']
    V = corners(e, F)
    S = solid(V, F)
    check(S is not None, id_ + ': the faces are flat and outside')
    if S is None:
        return
    built[id_] = (F, V, S)
    T = lambda s: read(s, F)
    e2, one = S['e2'], F.q(1)
    pure = lambda k: Rad(F, [(k, one)])
    check(T(e['coordinates']['edge']).equals(pure(e2).root()), id_ + ': edge of the coordinates')
    r2 = {dot(v, v) for v in V}
    check(len(r2) == 1, id_ + ': every corner equally far from the center')
    R2 = r2.pop() / e2
    m2 = R2 - F.q(Rational(1, 4))
    # each face: regular (all edges equal, all corners in one plane, on one sphere, so on one circle), distance², number of sides
    sides, dist2 = {}, {}
    for on, (N, base) in S['faces'].items():
        check(all(len(S['near'][m] & on) == 2 for m in on), id_ + ': a face is one ring of equal edges')
        sides[on] = len(on)
        dist2[on] = base * base / dot(N, N) / e2
    tally = Counter(sides.values())
    check(sorted(tally.items()) == sorted((f['n'], f['count']) for f in e['faces']), id_ + f': faces {dict(tally)}')
    check(len(V) - len(S['E']) + len(sides) == 2, id_ + ': corners − edges + faces = 2')
    by = {n: {dist2[f] for f in sides if sides[f] == n} for n in tally}
    check(all(len(s) == 1 for s in by.values()), id_ + ': faces of a kind equally far from the center')
    d2 = {n: s.pop() for n, s in by.items()}
    for n, d in d2.items():   # the face's inner radius from the drawing agrees with the regular n-gon (so it is not a star or a bent ring)
        apo = ngon(n, F)[0] if n in (3, 4, 6) or F.d == (2 if n == 8 else 5) else None
        check(apo is not None and m2 - d == in_field(apo, F), id_ + f': the {n}-gon is regular')
    area = reduce(lambda a, n: a + T(str(tally[n])) * T(ngon(n, F)[1]), tally, Rad(F, []))
    vol = reduce(lambda a, n: a + T(f'{tally[n]}/3') * T(ngon(n, F)[1]) * pure(d2[n]).root(), tally, Rad(F, []))
    check(T(e['area']).equals(area), id_ + ': area = ' + e['area'])
    check(T(e['volume']).equals(vol), id_ + ': volume = ' + e['volume'])
    S.update(area=area, vol=vol)
    if not archimedean:
        return
    check(len(V) == e['corners'] and len(S['E']) == e['edges'], id_ + ': corners and edges')
    check(T(e['cornerRadius']).equals(pure(R2).root()), id_ + ': corner radius = ' + e['cornerRadius'])
    check(T(e['edgeRadius']).equals(pure(m2).root()), id_ + ': edge radius = ' + e['edgeRadius'])
    for f in e['faces']:
        check(T(f['distance']).equals(pure(d2[f['n']]).root()), id_ + f": distance to the {f['n']}-gons = " + f['distance'])
    # the angle between two faces that share an edge: from the drawing, −cos² and its sign; from the text, the text's square and sign
    kinds, cosines = Counter(), {}
    for i, j in S['E']:
        a, b = sorted((f for f in S['faces'] if i in f and j in f), key=len)
        k = (len(a), len(b))
        kinds[k] += 1
        N, M = S['faces'][a][0], S['faces'][b][0]
        c = -dot(N, M)
        cosines.setdefault(k, set()).add((F.sign(c), c * c / (dot(N, N) * dot(M, M))))
    check(sorted(kinds.items()) == sorted((tuple(a['between']), a['count']) for a in e['angles']), id_ + ': kinds of edge')
    for a in e['angles']:
        got = cosines.get(tuple(a['between']), set())
        c = T(a['cos'])
        sg = 0 if not c.t else (1 if c.value() > 0 else -1)
        check(len(got) == 1 and next(iter(got))[0] == sg and (c * c).equals(pure(next(iter(got))[1])), id_ + f": angle {a['between']} has cosine " + a['cos'])
    # the angles round a corner: what is left of 360°, over all corners, is 720° (Descartes)
    check(e['corners'] * (360 - sum(180 - Rational(360, int(n)) for n in e['config'].split('.'))) == 720, id_ + ': the gaps at the corners add up to 720°')
    # a regular tetrahedron round it: four faces of one kind, so equally far out, square to the four axes of a tetrahedron, in both sets of four
    axes = [tuple(F.q(s * c) for c in a) for s in (1, -1) for a in ((1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1))]
    on_axis = [next((len(f) for f, (N, _) in S['faces'].items() if cross(N, a) == (F.q(0),) * 3 and F.sign(dot(N, a)) > 0), 0) for a in axes]
    check(all(len(set(on_axis[i:i + 4])) == 1 and on_axis[i] for i in (0, 4)), id_ + ': four faces in the planes of a regular tetrahedron')
    # corner pattern: walk round every corner
    want = least([int(n) for n in e['config'].split('.')])
    for v in range(len(V)):
        ring = [f for f in S['faces'] if v in f]
        order = [ring.pop()]
        a, nxt = sorted(S['near'][v] & order[0])
        while ring:
            f = next(g for g in ring if nxt in g)
            ring.remove(f)
            order.append(f)
            nxt = next(iter((S['near'][v] & f) - {nxt}))
        if least([len(f) for f in order]) != want:
            check(False, id_ + ': corner pattern ' + e['config'])
            break
    else:
        check(True, '')
    G, all_v = symmetries(e['family'], e.get('chiral', False), F), set(V)
    move = lambda m, v: tuple(dot(r, v) for r in m)
    check(all(move(m, v) in all_v for m in G for v in V[:: max(1, len(V) // 12)]) and {move(m, V[0]) for m in G} == all_v, id_ + ': symmetry carries the first corner to every other')
    if e.get('chiral'):
        check(not ({(-v[0], v[1], v[2]) for v in V} <= all_v or {(-v[0], -v[1], -v[2]) for v in V} <= all_v), id_ + ': the mirror image is another drawing')
    print(f"ok   {e['name']}: {len(V)} corners, {len(S['E'])} edges, {len(sides)} faces, {len(G)} symmetries" if not fails else f"done {e['name']}")


for p in D['platonic']:
    study(p, False)
for e in D['solids']:
    study(e, True)

for c in D['cuts']:
    (F, V, S), (_, W, Z) = built[c['from']], built[c['to']] if c['to'] in built else (None, [], None)
    if built[c['to']][0] is not F:
        check(False, c['from'] + ': the two solids are in different fields')
        continue
    t_, one = in_field(c['t'], F), F.q(1)
    left = {tuple(p + t_ * (q - p) for p, q in zip(V[a], V[b])) for i, j in S['E'] for a, b in ((i, j), (j, i))}
    # the same corners up to one scale factor: compare squares of lengths, and directions by exact proportion
    k2 = Z['e2'] / min((dot(w, w) for a, b in combinations(left, 2) for w in [sub(a, b)]), key=F.value)
    k = field_root(F, k2)
    name = f"{c['from']} cut {c['t']} is the {c['to']}"
    if k is None:   # the scale is not in the field: check that each corner lies on the ray of one of the solid's corners, at the right distance
        ok = len(left) == len(W) and all(any(cross(v, w) == (F.q(0),) * 3 and F.sign(dot(v, w)) > 0 and dot(v, v) * k2 == dot(w, w) for w in W) for v in left)
    else:
        ok = {tuple(k * q for q in v) for v in left} == set(W)
    check(ok, name)
    s2 = S['e2'] / Z['e2'] * k2   # (edge of the start ÷ edge of what is left)², in units of the start's edge: scale of the result
    ratio2 = F.q(1) / s2          # (edge after ÷ edge before)²
    r = Rad(F, [(one, one)]) * Rad(F, [(ratio2, one)])
    root = Rad(F, [(ratio2, one)]).root()
    check((read(c['volumeLeft'], F) * S['vol']).equals(Z['vol'] * r * root), name + ': volume left ' + c['volumeLeft'])
    check((read(c['areaLeft'], F) * S['area']).equals(Z['area'] * r), name + ': area left ' + c['areaLeft'])

# cutting the corners off a midpoint solid plainly leaves rectangles like the four neighbors of a corner: their sides, as a ratio
for c in D['trims']:
    F, V, S = built[c['of']]
    n = [V[i] for i in S['near'][0]]
    d = sorted((dot(sub(a, b), sub(a, b)) for a, b in combinations(n, 2)), key=F.value)
    want = in_field(c['sides'], F) ** 2 if c['sides'] != '√2' else F.q(2)
    check(len(n) == 4 and d[0] == d[1] and d[2] == d[3] and d[4] == d[5] == d[0] + d[2] and d[2] == want * d[0], c['of'] + ': plain cuts leave rectangles 1 : ' + c['sides'])
# twisting: points at the golden cut of the octahedron's twelve edges, the same way round every face, are a regular icosahedron
c, F = D['twistCut'], built['dodecahedron'][0]
g, z = in_field(c['at'], F), F.q(0)
pts = [tuple(p[(i - k) % 3] for i in range(3)) for k in range(3) for a in (1, -1) for b in (1, -1) for p in [(z, F.q(a) * (F.q(1) - g), F.q(b) * g)]]
d = sorted((dot(sub(a, b), sub(a, b)) for a, b in combinations(pts, 2)), key=F.value)
check(len(set(pts)) == 12 and d[0] == d[29] and d[30] != d[0] and d[60] == d[65] == F.q(4) * dot(pts[0], pts[0]), 'the golden cuts of the octahedron\'s edges are a regular icosahedron')

# the Golden tab: every point drawn, and the ratio each row claims
PARTS = {}
def num(text):   # exact text to a SymPy number, for values that belong to no one field
    s = text.replace('−', '-').replace('Φ', '((1+sqrt(5))/2)').replace('φ', '((sqrt(5)-1)/2)').replace('²', '**2').replace('³', '**3')
    s = re.sub(r'√(\d+)', r'sqrt(\1)', s).replace('√(', 'sqrt(')
    s = re.sub(r'(?<=[\d)])(?=\(|sqrt)', '*', s).replace('sqrt*(', 'sqrt(')
    return sympify(s)
for a in D['golden']['aspects']:
    name = 'golden ' + a['id']
    if 'compare' in a:
        A_, B_ = [next(s for s in D['solids'] if s['id'] == i) for i in (a['solid'], a['compare'])]
        pick_ = lambda e, k: {'mid': e['edgeRadius'], 'corner': e['cornerRadius']}.get(k) or next(f['distance'] for f in e['faces'] if 'in' + str(f['n']) == k)
        check(simplify(num(pick_(A_, a['sph'])) - num(a['ratio']) * num(pick_(B_, a.get('vs', a['sph'])))) == 0, name + ': ' + a['ratio'])
        continue
    F, V, S = built[a['solid'] if 'solid' in a else {'tetrahedron': 'dodecahedron', 'dodecahedron': 'dodecahedron', 'cube': 'cube'}[a['slide']['from']]]
    P3 = lambda p: tuple(in_field(x_, F) for x_ in p)
    d2 = lambda p, q: dot(sub(p, q), sub(p, q))
    if 'face' in a:
        check(a['ratio'] == 'Φ' and any(f['n'] == a['face'] for f in next(s for s in D['solids'] if s['id'] == a['solid'])['faces']), name + ': its face')   # the pentagon's diagonal is checked with the polygons
    if 'box' in a:
        h = P3(a['box']); r_ = [in_field(x_, F) for x_ in a['ratio'].split(' : ')]
        c_ = [tuple(q if s_ > 0 else F.q(0) - q for q, s_ in zip(h, sg)) for sg in product((1, -1), repeat=3)]
        n_ = sum(c in set(V) for c in c_)
        check(n_ == (4 if a.get('half') else 8) and all(h[i] * r_[j] == h[j] * r_[i] for i in range(3) for j in range(i)), name + ': the box and its sides')
        if a.get('half'):
            check(all(c in set(V) or c not in set(V) and tuple(F.q(0) - x_ for x_ in c) in set(V) for c in c_), name + ': the rest belong to the mirror image')
        else:
            k_ = len({tuple(q if s_ > 0 else F.q(0) - q for q, s_ in zip(h[-j:] + h[:-j], sg)) for j in range(3) for sg in product((1, -1), repeat=3)} & set(V))
            check(k_ == 24, name + ': three boxes hold 24 corners')
    if 'rect' in a:
        p = [P3(x_) for x_ in a['rect']]
        s2 = sorted([d2(p[0], p[1]), d2(p[1], p[2])], key=F.value); r_ = num(a['ratio']) ** 2
        ok = dot(sub(p[0], p[1]), sub(p[2], p[1])) == F.q(0) and sub(p[0], p[1]) == sub(p[3], p[2])
        check(ok and (s2[1] == in_field(a['ratio'], F) ** 2 * s2[0]), name + ': rectangle ' + a['ratio'])
        if 'solid' in a:
            check(all(q in set(V) for q in p), name + ': four corners of the solid')
        elif a['slide']['move'] == 'trim':   # the plain cut: two thirds of a corner of the midpoint solid and a third of each neighbor
            mid = {'dodecahedron': 'icosidodecahedron', 'cube': 'cuboctahedron'}[a['slide']['from']]; W, Z = built[mid][1], built[mid][2]; half_ = F.q(1) / F.q(2) if mid == 'icosidodecahedron' else F.q(1)
            check(any({tuple(half_ * (F.q(2) * v + w) / F.q(3) for v, w in zip(W[i], W[j])) for j in Z['near'][i]} == set(p) for i in range(len(W))), name + ': the cut at one corner')
    if 'lines' in a and any(x_[2] == 'long' for x_ in a['lines']):
        L = [(P3(p), P3(q), k) for p, q, k, *_ in a['lines']]
        long_ = next(d2(p, q) for p, q, k in L if k == 'long'); short_ = {d2(p, q) for p, q, k in L if k == 'short'}
        check(len(short_) == 1 and long_ == in_field(a['ratio'], F) ** 2 * next(iter(short_)), name + ': long ÷ short = ' + a['ratio'])
        for p, q, k, *t in a['lines'] if 'unit' not in a else []:   # a line with a label of its own: its length in units of the short one
            if t:
                check(d2(P3(p), P3(q)) == in_field(t[0], F) ** 2 * next(iter(short_)), name + ': ' + t[0])
        if a['id'] == 'decagon':
            pts_ = {x_ for p, q, _ in L for x_ in (p, q)}
            check(any(len(f) == 10 and pts_ <= {V[i] for i in f} for f in S['faces']), name + ': corners of one decagon')
            check(simplify(num('5 + 2√5') - num('Φ²') * num('2 + Φ')) == 0, name + ': the third is Φ times the first')
        if a.get('cut'):
            z3 = (F.q(0),) * 3
            check(all(L[i][1] == L[i + 1][0] and cross(sub(L[i][1], L[i][0]), sub(L[i + 1][1], L[i + 1][0])) == z3 for i in range(len(L) - 1)), name + ': the pieces lie on one line')
    # one label, one length: what each label drawn stands for (a rectangle's sides, then the lines)
    said = []
    if 'rect' in a:
        p = [P3(x_) for x_ in a['rect']]; s2 = sorted([d2(p[0], p[1]), d2(p[1], p[2])], key=F.value)
        said += list(zip(a.get('tags', [a['ratio'], '1']), reversed(s2)))
    if 'lines' in a:
        said += [(t[0] if t else {'long': a['ratio'], 'short': '1'}[k], d2(P3(p), P3(q))) for p, q, k, *t in a['lines']]
    if 'edge' in a:   # the edge of the solid drawn inside, in units of the short line
        said.append((a['edge'][2], d2(P3(a['edge'][0]), P3(a['edge'][1]))))
        check('unit' in a or said[-1][1] == in_field(a['edge'][2], F) ** 2 * next(iter(short_)), name + ': the inner solid\'s edge is ' + a['edge'][2])
    check(all(x_ != y_ or m_ == n_ for (x_, m_), (y_, n_) in combinations(said, 2)), name + ': no label stands for two lengths')
    if 'unit' in a:
        check(said and all(m_ == (in_field(x_, F) * in_field(a['unit'], F)) ** 2 for x_, m_ in said), name + ': every label is a length in the unit ' + a['unit'])
    if a['id'].startswith('twist-'):   # on the twist: `ico_` are the icosahedron's corners as the page draws it (the mirror image of `pts`), `tet_` the tetrahedron's, `e30` the icosahedron's edges
        ONE, Z0 = F.q(1), F.q(0)
        tet_ = [tuple(F.q(x_) for x_ in p) for p in ((1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1))]
        ico_ = [(p[1], p[0], p[2]) for p in pts]
        e30 = [(p, q) for p, q in combinations(ico_, 2) if d2(p, q) == d[0]]
        neg = lambda p: tuple(Z0 - x_ for x_ in p)
        near_ = lambda p, q, t: tuple(x_ + t * (y_ - x_) for x_, y_ in zip(p, q))
        cutAt = lambda m, t: any(m in (near_(p, q, t), near_(q, p, t)) for p, q in e30)
        ph = in_field('φ', F)
        if a['id'] == 'twist-height':
            (m, tip, _), (m2, x_, _) = L
            others = [v for v in tet_ if v != tip]
            check(m == m2 and tip in tet_ and any(near_(p, q, ONE / F.q(2)) == m and dot(sub(tip, m), sub(p, q)) == Z0 for p, q in combinations(others, 2)), name + ': the height of a face, from the middle of an edge')
            check(x_ == near_(m, tip, ph * ph * ph) and any(cross(sub(x_, p), sub(q, p)) == (Z0,) * 3 and F.value(dot(sub(p, x_), sub(q, x_))) < 0 for p, q in e30), name + ': the icosahedron\'s edge crosses it at φ³')
        elif a['id'] == 'twist-rect':
            c_, f_, t_, g_ = [P3(x_) for x_ in a['rect']]
            n1, n2 = [P3(x_) for x_ in a['lines'][0][:2]]
            check(t_ in tet_ and all(v in ico_ for v in (c_, g_, n1, n2)) and n1 == neg(g_) and n2 == neg(c_) and d2(c_, n1) == d[0], name + ': from two opposite edges of the icosahedron to a corner of the tetrahedron')
            check(d2(n1, f_) == d2(f_, t_) == d2(n1, n2) and cross(sub(n1, c_), sub(f_, c_)) == (Z0,) * 3 and d2(c_, g_) == in_field('Φ²', F) * d2(c_, n1), name + ': a golden rectangle and a square')
            check(dot(sub(f_, t_), sub(f_, t_)) == ph * ph * d2(c_, f_), name + ': the diagonal\'s angle has tangent φ')
        elif a['id'] == 'twist-side':
            c_, n1, n2, g_ = [P3(x_) for x_ in a['rect']]
            (p0, m, _), (m2, p1, _), (ft, m3, _) = L
            check(all(v in ico_ for v in (c_, n1, n2, g_)) and n2 == neg(c_) and g_ == neg(n1) and d2(c_, n1) == d[0], name + ': two opposite edges of the icosahedron')
            check(m == m2 == m3 and any({p0, p1} == {p, q} for p, q in e30) and cutAt(m, ph) and m == near_(p0, p1, ph), name + ': an edge at its golden cut')
            up_ = sub(m, ft)
            check(cross(sub(ft, c_), sub(g_, c_)) == (Z0,) * 3 and F.value(dot(sub(c_, ft), sub(g_, ft))) < 0 and dot(up_, sub(n1, c_)) == Z0 == dot(up_, sub(g_, c_)), name + ': straight out from the side')
            # the plane through each long side, square to the rectangle: every icosahedron edge it crosses away from the rectangle's corners is cut at φ, four edges a plane
            w_ = sub(n1, c_); hits = []
            for base in (c_, n1):
                for p, q in e30:
                    u_, v_ = dot(sub(p, base), w_), dot(sub(q, base), w_)
                    if F.value(u_) * F.value(v_) < -1e-9:
                        hits.append(u_ / (u_ - v_))
            check(len(hits) == 8 and all(h_ in (ph, ONE - ph) for h_ in hits), name + ': eight edges in all, each at its golden cut')
    if 'wire' in a:   # the tetrahedron in the icosahedron, and the sphere through its corners
        Z3, th = (F.q(0),) * 3, F.q(1) / F.q(3)
        ico_ = [(p[1], p[0], p[2]) for p in pts]; e2_ = min((d2(p, q) for p, q in combinations(ico_, 2)), key=F.value)
        tri_ = [t_ for t_ in combinations(ico_, 3) if all(d2(p, q) == e2_ for p, q in combinations(t_, 2))]
        mid3 = lambda t_: tuple((x_ + y_ + z_) * th for x_, y_, z_ in zip(*t_))
        half = lambda p, q: tuple((x_ + y_) / F.q(2) for x_, y_ in zip(p, q))
        C_ = {mid3(t_): t_ for t_ in tri_}
        w4 = [P3(x_) for x_ in a['wire']]
        check(len(C_) == 20 and all(c in C_ for c in w4) and len({d2(p, q) for p, q in combinations(w4, 2)}) == 1, name + ': a regular tetrahedron on four of the 20 face centers')
        check(simplify(num(a['ball']) ** 2 - Rational(1, 3)) == 0 and all(dot(c, c) == th and all(dot(c, sub(p, c)) == F.q(0) for p in C_[c]) for c in C_), name + ': the sphere touches every face at its center')
        check(F.q(9) * d2(w4[0], w4[1]) == F.q(2) * in_field('Φ²', F) ** 2 * e2_, name + ': the tetrahedron\'s edge is Φ²√2/3 of the icosahedron\'s')
        check('edge' not in a or {P3(x_) for x_ in a['edge'][:2]} <= set(w4), name + ': the edge named is one of the tetrahedron\'s')
        if a['id'] == 'tet-midline':
            far = set()
            for t_ in combinations(w4, 3):
                m_ = [half(p, q) for p, q in combinations(t_, 2)]
                for p, q in combinations(m_, 2):
                    ends_ = [tuple(x_ + in_field('Φ', F) * (y_ - x_) for x_, y_ in zip(*o_)) in C_ for o_ in ((p, q), (q, p))]
                    check(sorted(ends_) == [False, True], name + ': one way round the line ends at a touching point, the other way between them')
                for p, q in permutations(m_, 2):
                    e_ = tuple(x_ + in_field('Φ', F) * (y_ - x_) for x_, y_ in zip(p, q))
                    check(dot(e_, e_) == th, name + ': a midline carried on by the golden section ends on the sphere')
                    if e_ in C_: far.add(e_)
            minus = {tuple(F.q(0) - x_ for x_ in p) for p in w4}
            check(len(far) == 12 and not far & set(w4) and far | set(w4) | minus == set(C_), name + ': twelve lines find twelve touching points, and the last four are opposite the corners')
            check(simplify(num('2Φ') / num('3√2/Φ') - num('Φ²√2/3')) == 0 and F.q(18) * next(iter(short_)) == in_field('Φ', F) ** 2 * e2_, name + ': where the shorter part is 1, the icosahedron\'s edge is 3√2/Φ')
            mids = {half(p, q) for p, q in combinations(w4, 2)}
            check(L[0][0] in mids and L[0][1] in mids and L[1][1] in far, name + ': the line drawn')
            c_, p_ = [P3(x_) for x_ in a['ring']]
            on_ = [p for p in w4 if d2(c_, p) == d2(c_, p_)]
            check(p_ in w4 and len(on_) == 3 and mid3(on_) == c_ and d2(c_, L[1][1]) == d2(c_, p_) and dot(sub(L[1][1], c_), c_) == F.q(0), name + ': the circle round the face, through the end of the line')
        elif a['id'] == 'tet-radius':
            (o_, c_, _), (_, m_, _) = L
            check(o_ == Z3 and c_ in w4 and any(m_ == half(p, q) for p, q in combinations(C_[c_], 2)) and dot(c_, sub(m_, c_)) == F.q(0), name + ': center, corner, middle of the nearest edge, a right angle')
            check(F.q(12) * d2(c_, m_) == e2_ and F.q(12) * dot(c_, c_) == in_field('Φ²', F) ** 2 * e2_, name + ': √3/6 and Φ²√3/6 of an edge')
        elif a['id'] == 'tet-triangle':
            check(all(d2(c, p) == in_field('Φ²', F) * e2_ for c in w4 for p in C_[tuple(F.q(0) - x_ for x_ in c)]), name + ': Φ edges to each corner of the opposite face')
            check(L[0][0] == L[1][0] in w4 and {L[0][1], L[1][1]} == {L[2][0], L[2][1]} <= set(C_[tuple(F.q(0) - x_ for x_ in L[0][0])]), name + ': the triangle drawn')
        elif a['id'] == 'tet-cuts':
            f_, f2_ = in_field('φ', F), in_field('φ²', F)
            at_ = lambda p, q, k_: tuple(x_ + k_ * (y_ - x_) for x_, y_ in zip(p, q))
            for t_ in w4:   # every side from a corner of the tetrahedron, with each of the two triangles it belongs to
                for p, q in permutations(C_[tuple(F.q(0) - x_ for x_ in t_)], 2):
                    c_, c2_ = at_(t_, p, f_), at_(t_, q, f_)
                    check(d2(t_, c_) == e2_ and d2(q, c_) == e2_ and d2(c_, p) == f2_ * e2_, name + ': 1 from the tip, φ from the base, and the line from the other corner is 1')
                    v_ = sub(c_, q)   # equal angles with the base and with the long side: cos = dot over the lengths e and Φe
                    check(in_field('Φ', F) * dot(v_, sub(p, q)) == dot(v_, sub(t_, q)), name + ': that line halves the angle')
                    check(at_(q, c_, f_) == at_(p, c2_, f_), name + ': the two lines cross at their golden cuts')
            (a_, x_, _), (x1_, cb_, _), (b_, x2_, _), (x3_, ca_, _), (a2_, b2_, _) = L[:5]; tip_ = L[5][0]
            check(tip_ in w4 and (a2_, b2_) == (a_, b_) and {a_, b_} <= set(C_[tuple(F.q(0) - v_ for v_ in tip_)]) and cb_ == at_(tip_, b_, f_) and ca_ == at_(tip_, a_, f_), name + ': the lines drawn')
            check(x_ == x1_ == x2_ == x3_ == at_(a_, cb_, f_) == at_(b_, ca_, f_), name + ': the crossing point')
            check([l_[:2] for l_ in L[5:]] == [(tip_, cb_), (cb_, b_), (tip_, ca_), (ca_, a_)], name + ': the parts drawn')
            t1_, t2_, t3_ = [P3(v_) for v_ in a['fill']]
            check((t1_, t2_, t3_) == (a_, b_, cb_) and d2(t1_, t2_) == d2(t1_, t3_) == e2_ and d2(t2_, t3_) == f2_ * e2_ and d2(t1_, t2_) == in_field('Φ²', F) * d2(t2_, t3_), name + ': the small triangle is golden')
for n_, list_ in D['polygons'].items():
    if n_ != 'note':
        for i, t_ in enumerate(list_):
            check(minimal_polynomial(num(t_) - sin((i + 2) * pi / int(n_)) / sin(pi / int(n_)), Symbol('q')) == Symbol('q'), n_ + '-gon diagonal ' + t_)

ids = [s['id'] for s in D['solids']]
check(len(set(ids)) == 13 and sorted(i for f in D['families'] for i in f['solids']) == sorted(ids) and all(s['id'] in f['solids'] for f in D['families'] for s in D['solids'] if s['family'] == f['id']), '13 solids, each in its family')
print(f'{len(fails)} of {count} checks failed' if fails else f'ok: {count} checks in exact arithmetic')
sys.exit(1 if fails else 0)
