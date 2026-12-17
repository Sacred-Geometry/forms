#!/usr/bin/env python3
"""check-torus.py · every claim in data/torus.json, in SymPy (exact arithmetic).
For each golden torus: R from its exact text k, with r = 1; W = 2(R + 1), T = 2, H = 2(R - 1), h = 2,
A = 4π²R, V = 2π²R (Pappus, ring tori), sin of the Villarceau tilt = 1/R, the spindle's lemon 2√(1 - R²);
each listed value must equal its formula and each listed ratio a : b its exact text. Also: the area and volume
by integration (not only Pappus' formula), the Villarceau circles (radius R, centers r from the center, tilt asin(r/R),
every point on the torus, in the same parametrization the page draws), the tilt and ratio texts in the data, the knots'
turn ratios against Φ (q/p - Φ = ψⁿ/Fₙ for neighboring Fibonacci numbers) and the outer : hole = Φⁿ family.
The drawn circles are measured in Node by tools/check-torus-draw.mjs. Usage: python3 tools/check-torus.py"""
import json, re, sys
from pathlib import Path
from sympy import (sqrt, pi, Rational, simplify, sympify, asin, N, nsimplify, fibonacci, symbols, integrate, sin, cos,
                   Matrix, expand, trigsimp, Abs, Float)

ROOT = Path(__file__).resolve().parent.parent
D = json.loads((ROOT / 'data/torus.json').read_text())
PHI = (1 + sqrt(5)) / 2
fails = []

def ex(t):
    """Exact text (Φ, φ, √, π, ², ³, ⁿ digits) to a SymPy number."""
    s = str(t).replace('−', '-').replace(' ', '')
    s = s.replace('Φ', '(PHI)').replace('φ', '(1/PHI)').replace('π', '(pi)')
    s = re.sub(r'√\(', 'sqrt(', s)
    s = re.sub(r'√(\d+)', r'sqrt(\1)', s)
    s = s.replace('²', '**2').replace('³', '**3').replace('⁴', '**4')
    s = re.sub(r'(\d|\))(\()', r'\1*\2', s)
    s = re.sub(r'(\))(\d|sqrt)', r'\1*\2', s)
    s = re.sub(r'(\d)(sqrt)', r'\1*\2', s)
    return sympify(s, locals={'PHI': PHI, 'pi': pi, 'sqrt': sqrt})

def same(a, b):
    return simplify(a - b) == 0

def check(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: fails.append(m)

for g in D['golden']:
    R = ex(g['k'])
    f = {'W': 2 * (R + 1), 'T': 2, 'H': 2 * (R - 1), 'h': 2, 'A': 4 * pi**2 * R, 'V': 2 * pi**2 * R, 'sin': 1 / R}
    if R < 1: f['lemon'] = 2 * sqrt(1 - R**2); f.pop('H'); f.pop('A'); f.pop('V'); f.pop('sin')
    for key, txt in g['values'].items():
        check(key in f and same(ex(txt), f[key]), f"{g['id']}: {key} = {txt}")
    for r in g['ratios']:
        check(same(f[r['a']] / f[r['b']], ex(r['is'])), f"{g['id']}: {r['a']} : {r['b']} = {r['is']}")
    if R > 1:
        deg = N(asin(1 / R) * 180 / pi, 8)
        print(f"     {g['id']}: Villarceau tilt {deg}°")
check(same(asin(ex('φ/2')), pi / 10), 'twophi: the tilt with sine φ/2 is 18°')

for n in range(1, 5):
    Rn = simplify((PHI**n + 1) / (PHI**n - 1))
    check(same(2 * (Rn + 1) / (2 * (Rn - 1)), PHI**n), f'family n = {n}: R = {nsimplify(Rn)}')
check(same((PHI**4 + 1) / (PHI**4 - 1), 3 / sqrt(5)), 'family n = 4 gives 3/√5')

# the headline claim, as one chain: outer : tube : hole = Φ³ : Φ : 1 when R : r = Φ
Rg = PHI
W_, T_, H_ = 2 * (Rg + 1), 2, 2 * (Rg - 1)
check(same(W_ / H_, PHI**3) and same(T_ / H_, PHI) and same(W_ / T_, PHI**2), 'R : r = Φ gives outer : tube : hole = Φ³ : Φ : 1')

# area and volume by integration, R > r > 0: surface (R + r cos v) r du dv, solid ρ dρ dv dθ about the axis
Rs, rs, u, v, rho = symbols('R r u v rho', positive=True)
area = integrate(integrate((Rs + rs * cos(v)) * rs, (u, 0, 2 * pi)), (v, 0, 2 * pi))
check(same(area, 4 * pi**2 * Rs * rs), 'area by integration = 4π²Rr')
vol = integrate(integrate(integrate((Rs + rho * cos(v)) * rho, (v, 0, 2 * pi)), (u, 0, 2 * pi)), (rho, 0, rs))
check(same(vol, 2 * pi**2 * Rs * rs**2), 'volume by integration = 2π²Rr²')

# Villarceau circles, as villCircle draws them: in the plane through the center spanned by e1 = (cos θ, sin θ, 0) and the z axis,
# centered (0, 0, ±r), radius R, sin θ = r/R. Every point must satisfy (√(x² + z²) - R)² + y² = r²; the axis of the torus is y.
t = symbols('t', real=True)
def vill_point(R_, r_, th_sin, th_cos, side, sgn=1):
    e1 = (th_cos, sgn * th_sin, 0)
    return (R_ * cos(t) * e1[0], R_ * cos(t) * e1[1], side * r_ + R_ * sin(t))
def on_torus(P, R_, r_, side=1):
    x, y, z = P
    rr = expand(x**2 + z**2)                                  # = (R ± r sin t)² for the circle, so √ = R ± r sin t
    return simplify(trigsimp(rr - (R_ + side * r_ * sin(t))**2)) == 0 and simplify(trigsimp(expand(y**2 - (r_ * cos(t))**2))) == 0
sn = rs / Rs
cs = sqrt(1 - sn**2)
for side in (1, -1):
    for sgn in (1, -1):
        P = vill_point(Rs, rs, sn, cs, side, sgn)
        check(on_torus(P, Rs, rs, side), f'Villarceau circle (side {side:+d}, tilt {sgn:+d}θ): every point on the torus, any R > r')
        c = (0, 0, side * rs)
        d2 = simplify(trigsimp(expand(sum((a - b)**2 for a, b in zip(P, c)))))
        check(same(d2, Rs**2), f'Villarceau circle (side {side:+d}, tilt {sgn:+d}θ): radius R (distance² from its center)')
# the plane: normal (sin θ, -cos θ, 0) is perpendicular to e1 and to z; the angle to the equator is θ
n = Matrix([sn, -cs, 0]); e1 = Matrix([cs, sn, 0]); zz = Matrix([0, 0, 1])
check(simplify(n.dot(e1)) == 0 and n.dot(zz) == 0 and simplify(n.dot(n) - 1) == 0, 'Villarceau plane: unit normal, perpendicular to both directions of the plane')
check(simplify(n.dot(Matrix([0, 1, 0])) + cs) == 0, 'Villarceau plane: |cos| of its angle to the equator is √(1 - (r/R)²), so the tilt is asin(r/R)')
check(simplify(trigsimp(expand((cs * Rs)**2 + rs**2 - Rs**2))) == 0, 'bitangent points (±√(R² - r²), ±r, r) sit on the torus: the plane touches it twice')
for g in D['golden']:
    R = ex(g['k'])
    if R <= 1: continue
    sub = {Rs: R, rs: 1}
    P = vill_point(R, 1, 1 / R, sqrt(1 - 1 / R**2), 1)
    check(on_torus(P, R, 1) and same(simplify(trigsimp(expand(sum((a - b)**2 for a, b in zip(P, (0, 0, 1)))))), R**2),
          f"{g['id']}: Villarceau circle lies on the torus and has radius R = {g['k']}")
    m = re.search(r'about ([\d.]+)°', g.get('tilt', ''))
    if m: check(abs(float(N(asin(1 / R) * 180 / pi, 10)) - float(m.group(1))) < 0.005, f"{g['id']}: tilt text {m.group(1)}° matches asin(r/R)")
    sm = re.search(r'sine is ([^,]+),', g.get('tilt', ''))
    if sm: check(same(1 / R, ex(sm.group(1))), f"{g['id']}: tilt text sine {sm.group(1)} = r/R")

# the family text names its values: n = 1 Φ³, n = 2 √5, n = 3 Φ, n = 4 3/√5
for n_, txt in ((1, 'Φ³'), (2, '√5'), (3, 'Φ'), (4, '3/√5')):
    Rn = (PHI**n_ + 1) / (PHI**n_ - 1)
    check(same(Rn, ex(txt)) and txt in D['family'], f'family text: R : r = {txt} at n = {n_}')

psi = (1 - sqrt(5)) / 2
fibidx = {int(fibonacci(i)): i for i in range(1, 40)}
for k in D['knots']:
    if k['id'] == 'golden':
        check(k['p'] == 1 and same(ex(k['q']), PHI) and k.get('turns') == 21, 'golden knot: turn ratio Φ, never closes (Φ irrational), 21 turns drawn')
        check(fibonacci(8) == 21, 'the 21 turns drawn are the Fibonacci number F8 (the count in the text)')
        continue
    p, q = k['p'], k['q']
    n = fibidx[p]
    check(fibonacci(n + 1) == q, f"knot {k['id']}: neighboring Fibonacci numbers F{n}, F{n+1}")
    diff = Rational(q, p) - PHI
    check(same(diff, psi**n / fibonacci(n)), f"knot {k['id']}: q/p - Φ = ψ^{n}/F{n}, so the ratio is {'above' if diff > 0 else 'below'} Φ by {N(Abs(diff), 4)}")
    check(abs(diff) < Rational(1, p * p), f"knot {k['id']}: |q/p - Φ| < 1/p² (best-approximation bound)")
    check(f'{q}/{p}' in D['knotText'], f"knot {k['id']}: {q}/{p} named in the page text")
check(all(abs(fibonacci(i + 1) / fibonacci(i) - PHI) > abs(fibonacci(i + 2) / fibonacci(i + 1) - PHI) for i in range(2, 12)), 'the ratios close in on Φ, alternating above and below')

print(f"\n{len(fails)} failed" if fails else '\nall claims hold')
sys.exit(1 if fails else 0)
