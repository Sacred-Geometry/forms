#!/usr/bin/env python3
"""check-torus.py · every claim in data/torus.json, in SymPy (exact arithmetic).
For each golden torus: R from its exact text k, with r = 1; W = 2(R + 1), T = 2, H = 2(R - 1), h = 2,
A = 4π²R, V = 2π²R (Pappus, ring tori), sin of the Villarceau tilt = 1/R, the spindle's lemon 2√(1 - R²);
each listed value must equal its formula and each listed ratio a : b its exact text. Also the knots' turn
ratios against Φ and the outer : hole = Φⁿ family. Usage: python3 tools/check-torus.py"""
import json, re, sys
from pathlib import Path
from sympy import sqrt, pi, Rational, simplify, sympify, asin, N, nsimplify, fibonacci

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

for k in D['knots']:
    if k['id'] == 'golden': continue
    p, q = k['p'], k['q']
    check(fibonacci(next(i for i in range(1, 30) if fibonacci(i) == p) + 1) == q, f"knot {k['id']}: neighboring Fibonacci numbers")
    print(f"     knot {k['id']}: q/p = {Rational(q, p)} = {N(Rational(q, p), 6)}, off Φ by {N(Rational(q, p) - PHI, 4)}")

print(f"\n{len(fails)} failed" if fails else '\nall claims hold')
sys.exit(1 if fails else 0)
