# Forms

Sacred geometry in three dimensions: interactive 3D pages on the golden ratio in solid shapes. By Giacomo Aureo.

**Live:** https://sacred-geometry.github.io/forms/

| Page | What it shows |
| --- | --- |
| [Platonic Solids, nested by the golden ratio](https://sacred-geometry.github.io/forms/platonic-solids/) | The five Platonic solids in 3D, one inside the next, with the golden ratio in how they fit: a click-through tour, a sphere checker with exact radii, other nestings, how cubes, tetrahedra, dodecahedra and icosahedra fill space, exact numbers in six units, nets to fold and an STL to print. |
| [Torus](https://sacred-geometry.github.io/forms/torus/) | Ring, horn and spindle tori on one slider, a cut-away, the golden tori with R : r = Φ worked out exactly (outer, tube and hole in Φ³ : Φ : 1), Villarceau circles, Fibonacci torus knots, flows over the surface, dual tori, and an STL of what is shown. |
| [Archimedean Solids: the 13 in 3D](https://sacred-geometry.github.io/forms/archimedean-solids/) | The 13 Archimedean solids, with sliders that cut, expand and twist a Platonic solid into each, a click-through tour, spheres, duals, golden ratios, fillings of space, paper nets and an STL. |

The Torus and Archimedean Solids pages need JavaScript, WebGL and access to cdn.jsdelivr.net; without them they show a still image and a short text. The Torus numbers are checked in SymPy (`tools/check-torus.py`) and its drawn circles in Node (`tools/check-torus-draw.mjs`). The Archimedean values are checked in SymPy (`tools/check-archimedean.py`), and what the page draws, its nets and its fillings in Node (`tools/check-archimedean.mjs`).

The pages share one viewer (`js/viewer3d.js`, `css/viewer3d.css`) built on [three.js](https://threejs.org/) 0.170.0 from jsDelivr, and pure geometry in `js/polyhedra.js`. Every number a page states lives as exact text in `data/`, and the checks in `tools/` (SymPy and Node) run on every push. No build step: the site is the files in `main`.

Part of the Sacred Geometry pages with [Golden Section](https://sacred-geometry.github.io/golden-section/), [Golden Angle](https://sacred-geometry.github.io/golden-angle/) and [Nine Square](https://sacred-geometry.github.io/nine-square/). See `CONTRIBUTING.md` to add a page or a claim.

## License

Code: MIT (`LICENSE`).
