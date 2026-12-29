# Maquettes 3D des pages toiture (style choisi par Ugo le 29/12/2026 : maquette bleue, sans crédit d'image).
# Usage : /Applications/Blender.app/Contents/MacOS/Blender -b -P scenes.py -- <dossier> <largeur> <echantillons> [scene ...]
import bpy, sys, math, random, json, os
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

args = sys.argv[sys.argv.index('--') + 1:]
OUT, RES, SPP = args[0], int(args[1]), int(args[2])
WANT = args[3:]
V = Vector
R = random.Random(7)

def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple((x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in c) + (1,)

COL = dict(mur='#F4F7FF', mur2='#DCE7FF', sale='#8494BC', sol='#C9D9FF', chemin='#E3ECFF', bois='#E2B98A', bois2='#C99A66', bleu='#2F5BEA', bleu2='#4470F2', bleu3='#2549C9',
           nuit='#1B2A66', vitre='#8FB4FF', arbre='#9DBBFF', arbre2='#B9CFFF', tronc='#6E86C9', casque='#FFB020', gilet='#FF7A1A', peau='#E9B48F', pantalon='#22315F',
           mousse='#4FA35A', mousse2='#6DBB6A', eau='#4FA8FF', acier='#B9C6E4', membrane='#33447F', noir='#141A33', blanc='#FFFFFF', gris='#CBD6F0')

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global MAT
    MAT = {}

def mat(n):
    if n in MAT: return MAT[n]
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(COL[n])
    b.inputs['Roughness'].default_value = {'vitre': .12, 'eau': .05, 'acier': .35}.get(n, .62)
    MAT[n] = m
    return m

def obj(name, verts, faces, mats, idx=None, bevel=0, smooth=False, seg=2):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces)
    for m in mats: me.materials.append(mat(m))
    if idx: me.polygons.foreach_set('material_index', idx)
    me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o

BF = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]

def boxv(c, ux, uy, uz, sx, sy, sz):
    return [c + ux * sx * a + uy * sy * b + uz * sz * d for d in (-.5, .5) for a, b in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))]

X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))

def box(c, s, m, bevel=.03, rot=0, axes=None):
    ux, uy, uz = axes or (V((math.cos(rot), math.sin(rot), 0)), V((-math.sin(rot), math.cos(rot), 0)), Z)
    return obj('box', boxv(V(c), ux, uy, uz, *s), BF, [m], bevel=bevel, seg=3)

def beam(a, b, w, m, up=Z, h=None):
    a, b = V(a), V(b); d = (b - a); L = d.length; d.normalize()
    s = d.cross(up)
    if s.length < 1e-3: s = d.cross(X)
    s.normalize(); t = s.cross(d)
    return obj('beam', boxv((a + b) / 2, d, s, t, L, w, h or w), BF, [m], bevel=w * .12, seg=2)

def ball(c, r, m, sc=(1, 1, 1), sub=3, top=False):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=r, location=c)
    o = bpy.context.object; o.scale = sc; o.data.materials.append(mat(m)); bpy.ops.object.shade_smooth()
    return o

def cyl(a, b, r, m, r2=None):
    a, b = V(a), V(b); d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=r, radius2=r if r2 is None else r2, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    o.data.materials.append(mat(m))
    for p in o.data.polygons: p.use_smooth = len(p.vertices) == 4
    return o

def caps(a, b, r, m):
    cyl(a, b, r, m); ball(a, r, m); ball(b, r, m)

# Tuiles posées une à une sur un pan. o = coin haut, u = le long du faîtage, v = vers le bas, n = normale.
def tuiles(o, u, v, n, L, S, garde=None, teinte=None, tw=.27, th=.3):
    vs, fs, idx = [], [], []
    nu, nv = max(1, round(L / tw)), max(1, round(S / th))
    tw, th = L / nu, S / nv
    noms = ['bleu', 'bleu2', 'bleu3', 'mousse', 'mousse2', 'mur2']
    for j in range(nv):
        for i in range(nu):
            a, b = (i + .5) / nu, (j + .5) / nv
            if garde and not garde(a, b): continue
            t = teinte(a, b) if teinte else None
            k = noms.index(t) if t else R.choices([0, 1, 2], [6, 2, 2])[0]
            c = o + u * ((i + .5) * tw) + v * ((j + .56) * th) + n * .055
            vt = (v + n * .13).normalized(); nt = u.cross(vt); nt = nt if nt.dot(n) > 0 else -nt
            base = len(vs)
            # section bombée : donne le relief d'une vraie tuile
            P = 6
            for e in (-.5, .5):
                for q in range(P + 1):
                    x = -.5 + q / P
                    h = .045 * math.cos(x * math.pi)
                    vs.append(c + u * x * tw * .97 + vt * e * th * 1.16 + nt * h)
                for q in range(P + 1):
                    x = -.5 + q / P
                    vs.append(c + u * x * tw * .97 + vt * e * th * 1.16 + nt * (.045 * math.cos(x * math.pi) - .04))
            w = P + 1
            for q in range(P):
                fs += [(base + q, base + q + 1, base + 2 * w + q + 1, base + 2 * w + q),
                       (base + w + q, base + 3 * w + q, base + 3 * w + q + 1, base + w + q + 1),
                       (base + 2 * w + q, base + 2 * w + q + 1, base + 3 * w + q + 1, base + 3 * w + q),
                       (base + q, base + w + q, base + w + q + 1, base + q + 1)]
            fs += [(base, base + 2 * w, base + 3 * w, base + w), (base + w - 1, base + 2 * w - 1, base + 4 * w - 1, base + 3 * w - 1)]
            idx += [k] * (len(fs) - len(idx))
    return obj('tuiles', vs, fs, noms, idx)

class Maison:
    """Maison à deux pans, faîtage le long de l'axe local x. Le pan avant regarde -y, le pignon visible +x."""
    def __init__(s, c, L=3.4, D=2.8, H=2, p=38, rot=0, mur='mur', garde=None, teinte=None, chem=True, toit=True, fen=2, porte=True, nu=False):
        s.c, s.L, s.D, s.H = V(c), L, D, H
        s.u = V((math.cos(rot), math.sin(rot), 0)); s.w = V((-math.sin(rot), math.cos(rot), 0))
        s.a = math.radians(p); s.f = D / 2 * math.tan(s.a); s.deb = .24
        P = s.P
        vs = [P(-L / 2, -D / 2, 0), P(L / 2, -D / 2, 0), P(L / 2, D / 2, 0), P(-L / 2, D / 2, 0), P(-L / 2, -D / 2, H), P(L / 2, -D / 2, H), P(L / 2, D / 2, H), P(-L / 2, D / 2, H)]
        if nu: obj('mur', vs, BF, [mur], bevel=.03)
        else:
            vs += [P(-L / 2, 0, H + s.f), P(L / 2, 0, H + s.f)]
            obj('mur', vs, [(0, 3, 2, 1), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 9, 5), (3, 0, 4, 8, 7), (4, 5, 9, 8), (6, 7, 8, 9)], [mur], bevel=.02)
        s.S = (D / 2 + s.deb) / math.cos(s.a)
        s.va = (s.w * -math.cos(s.a) - Z * math.sin(s.a)); s.na = (s.w * -math.sin(s.a) + Z * math.cos(s.a))
        s.vb = (s.w * math.cos(s.a) - Z * math.sin(s.a)); s.nb = (s.w * math.sin(s.a) + Z * math.cos(s.a))
        s.LL = L + 2 * s.deb
        if toit:
            for v, n, g, t in ((s.va, s.na, garde, teinte), (s.vb, s.nb, None, None)):
                o = P(0, 0, H + s.f) + v * s.S / 2 + n * .015
                obj('sous', boxv(o, s.u, v, n, s.LL, s.S, .07), BF, ['bois' if g else 'nuit'], bevel=.01)
                tuiles(P(-s.LL / 2, 0, H + s.f) + n * .05, s.u, v, n, s.LL, s.S, g, t)
            nb = round(s.LL / .34)
            for i in range(nb):
                x = -s.LL / 2 + (i + .5) * s.LL / nb
                cyl(P(x - .185, 0, H + s.f + .08), P(x + .185, 0, H + s.f + .065), .105, 'bleu3', .12)
            s.gouttiere()
        if chem:
            x, y = -L * .22, D * .16
            box(P(x, y, H + s.f + .1), (.42, .42, 1.1), 'mur', .03, rot); box(P(x, y, H + s.f + .68), (.54, .54, .1), 'bleu3', .03, rot)
            cyl(P(x, y, H + s.f + .7), P(x, y, H + s.f + .92), .09, 'nuit')
        for i in range(fen):
            s.fenetre('a', (i - (fen - 1) / 2) * L / max(fen, 1) * .98 + (0), H * .55) if not (porte and i == fen // 2 and fen % 2) else None
        if porte: s.porte(0 if fen != 2 else 0)
        s.fenetre('p', 0, H * .56)
    def P(s, x, y, z): return s.c + s.u * x + s.w * y + Z * z
    def T(s, a, b, h=0): return s.P(-s.LL / 2 + a * s.LL, 0, s.H + s.f) + s.va * (b * s.S) + s.na * (.13 + h)
    def gouttiere(s):
        y = -s.D / 2 - s.deb - .05; z = s.P(0, 0, s.H + s.f).z + s.va.z * s.S - .02
        a, b = s.P(-s.LL / 2, y, 0), s.P(s.LL / 2, y, 0); a.z = b.z = z
        cyl(a, b, .075, 'blanc'); x = s.L / 2 - .08
        c = s.P(x, y, 0); c.z = z; d = s.P(x, -s.D / 2 - .06, 0); d.z = z - .3
        caps(c, d, .045, 'blanc'); e = d.copy(); e.z = s.c.z + .05; cyl(d, e, .045, 'blanc')
    def fenetre(s, face, x, z, w=.62, h=.78):
        if face == 'a': c, ux, uy = s.P(x, -s.D / 2, z), s.u, s.w
        else: c, ux, uy = s.P(s.L / 2, x, z), s.w, -s.u
        ax = (ux, uy, Z)
        box(c, (w + .14, .1, h + .14), 'blanc', .02, axes=ax); box(c - uy * .035, (w, .06, h), 'vitre', .01, axes=ax)
        box(c - uy * .06, (.045, .05, h), 'blanc', .005, axes=ax); box(c - uy * .06, (w, .05, .045), 'blanc', .005, axes=ax)
        box(c - uy * .08 - Z * (h / 2 + .09), (w + .26, .2, .06), 'mur2', .015, axes=ax)
        for k in (-1, 1): box(c - uy * .05 + ux * k * (w / 2 + .23), (.3, .06, h + .1), 'bleu2', .02, axes=ax)
    def porte(s, x):
        ax = (s.u, s.w, Z); c = s.P(x, -s.D / 2, .56)
        box(c, (.66, .1, 1.16), 'blanc', .02, axes=ax); box(c - s.w * .04 - Z * .02, (.52, .07, 1.06), 'bleu', .02, axes=ax)
        ball(c - s.w * .09 + s.u * .17, .035, 'casque'); box(s.P(x, -s.D / 2 - .2, .04), (.9, .42, .09), 'gris', .02, axes=ax)

def arbre(x, y, h=1.5, z=0, r=.5):
    cyl((x, y, z), (x, y, z + h * .55), .07, 'tronc', .05)
    for i in range(9):
        a = i * 2.4; d = r * (.55 if i else 0)
        ball((x + math.cos(a) * d, y + math.sin(a) * d, z + h * .8 + ((i * 37) % 10 - 4) / 10 * r), r * (.62 if i else .85), 'arbre' if i % 2 else 'arbre2')

def buisson(x, y, r=.28):
    for i in range(4): ball((x + math.cos(i * 1.7) * r * .7, y + math.sin(i * 1.7) * r * .7, r * .55), r * (.8 if i % 2 else 1), 'arbre2' if i % 2 else 'arbre')

def ile(rx, ry, k=3.2, z=-.0, e=.42):
    n = 96; pts = []
    for i in range(n):
        t = 2 * math.pi * i / n; c, s_ = math.cos(t), math.sin(t)
        pts.append((rx * math.copysign(abs(c) ** (2 / k), c), ry * math.copysign(abs(s_) ** (2 / k), s_)))
    for ech, h1, h2, m in ((1, -e, 0, 'sol'), (.985, -e - .28, -e, 'bleu2')):
        vs = [V((x * ech, y * ech, h1)) for x, y in pts] + [V((x * ech, y * ech, h2)) for x, y in pts]
        obj('ile', vs, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], [m], bevel=.09, seg=5)

def echelle(a, b, w=.42, cote=None):
    a, b = V(a), V(b); d = (b - a).normalized(); s = cote or d.cross(Z).normalized()
    for k in (-1, 1): beam(a + s * k * w / 2, b + s * k * w / 2, .055, 'casque')
    n = int((b - a).length / .26)
    for i in range(1, n): cyl(a + (b - a) * i / n - s * w / 2, a + (b - a) * i / n + s * w / 2, .022, 'casque')

def couvreur(pied, face, pose='debout', e=1.0, up=Z):
    """Petit personnage : pied = point au sol, face = direction du regard (horizontale)."""
    f = V(face); f.z = 0; f.normalize(); g = f.cross(Z); p = V(pied)
    P = lambda a, b, c: p + (f * a + g * b + Z * c) * e
    r = .075 * e
    if pose == 'accroupi':
        han = P(-.12, 0, .3); ep = P(.16, 0, .62)
        for k in (-1, 1):
            caps(han + g * k * .08 * e, P(.16, k * .1, .24), r, 'pantalon'); caps(P(.16, k * .1, .24), P(-.02, k * .1, .04), r * .9, 'pantalon'); caps(P(-.02, k * .1, .04), P(.1, k * .1, .04), r * .8, 'noir')
        mains = [P(.46, -.12, .2), P(.44, .12, .22)]
    else:
        han = P(0, 0, .5); ep = P(.05, 0, .9)
        for k in (-1, 1):
            caps(han + g * k * .07 * e, P(.03 * k, k * .1, .06), r, 'pantalon'); caps(P(.03 * k, k * .1, .05), P(.03 * k + .1, k * .1, .04), r * .85, 'noir')
        mains = [P(.42, -.1, .62), P(.36, .12, .56)] if pose == 'lance' else [P(.36, -.16, .95), P(.36, .16, .82)]
    caps(han, ep, .125 * e, 'gilet')
    for k, h in zip((-1, 1), mains):
        s = ep + g * k * .15 * e + Z * .01; c = (s + h) / 2 - Z * .07 * e
        caps(s, c, r * .8, 'gilet'); caps(c, h, r * .68, 'peau'); ball(h, r * .85, 'nuit')
    t = ep + (f * .05 + Z * .24) * e
    ball(t, .125 * e, 'peau'); ball(t + Z * .035 * e, .142 * e, 'casque', (1, 1, .86)); cyl(t + Z * .03 * e + f * .03 * e, t + Z * .055 * e + f * .03 * e, .165 * e, 'casque')
    # le visage reste visible sous la visière
    ball(t + f * .035 * e - Z * .03 * e, .118 * e, 'peau')
    return mains

def corde(m, pied, a, e=1.3):
    """Corde de sécurité, du harnais au faîtage."""
    h = V(pied) + Z * .55 * e; b = m.P(-m.LL / 2 + a * m.LL, 0, m.H + m.f + .2); mi = (h + b) / 2 + m.na * -.12
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .018 * e; sp = cu.splines.new('BEZIER'); sp.bezier_points.add(2)
    for bp, p in zip(sp.bezier_points, (h, mi, b)): bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('c', cu); bpy.context.collection.objects.link(o); cu.materials.append(mat('blanc')); ball(b, .05 * e, 'casque')

def camionnette(x, y, rot):
    u = V((math.cos(rot), math.sin(rot), 0)); w = V((-math.sin(rot), math.cos(rot), 0)); c = V((x, y, 0)); ax = (u, w, Z)
    box(c + Z * .62 - u * .28, (1.5, .86, .86), 'blanc', .1, axes=ax)
    p = [(.44, .22), (1.12, .22), (1.12, .58), (.86, .68), (.6, 1.02), (.44, 1.03)]
    vs = [c + u * a + w * k * .43 + Z * b for k in (-1, 1) for a, b in p]; n = len(p)
    obj('cab', vs, [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], ['blanc'], bevel=.05, seg=4)
    q = [(.875, .7), (.64, 1.0)]
    vs = [c + u * (a + .02) + w * k * .36 + Z * (b + .012) for a, b in q for k in (-1, 1)]; obj('pare', vs, [(0, 1, 3, 2)], ['nuit'])
    for k in (-1, 1):
        box(c + u * .66 + w * k * .432 + Z * .76, (.2, .02, .24), 'nuit', .01, axes=ax)
        box(c - u * .28 + w * k * .436 + Z * .55, (1.4, .015, .16), 'bleu', .004, axes=ax)
        for a in (-.68, .74): cyl(c + u * a + w * k * .3 + Z * .2, c + u * a + w * k * .46 + Z * .2, .2, 'noir'); cyl(c + u * a + w * k * .45 + Z * .2, c + u * a + w * k * .475 + Z * .2, .1, 'gris')
    echelle(c - u * 1.0 + Z * 1.12, c + u * .5 + Z * 1.12, .4, w)

def palette(x, y, n=4, rot=0):
    u = V((math.cos(rot), math.sin(rot), 0)); w = V((-math.sin(rot), math.cos(rot), 0)); c = V((x, y, 0)); ax = (u, w, Z)
    box(c + Z * .07, (.86, .66, .1), 'bois', .015, axes=ax)
    for i in range(3):
        for j in range(n): box(c + u * (i - 1) * .27 + Z * (.18 + j * .105) + u * R.uniform(-.012, .012), (.24, .52, .085), ('bleu', 'bleu2', 'bleu3')[(i + j) % 3], .025, axes=ax)

def flaque(c, rx, ry, seed=1, m='eau', h=.02, u=X, v=Y, n=Z):
    q = random.Random(seed); ph = [q.uniform(0, 6) for _ in range(3)]; N = 64; vs = []
    for i in range(N):
        t = 2 * math.pi * i / N; r = 1 + .13 * math.sin(2 * t + ph[0]) + .08 * math.sin(3 * t + ph[1]) + .04 * math.sin(5 * t + ph[2])
        vs.append(V(c) + u * rx * r * math.cos(t) + v * ry * r * math.sin(t))
    obj('flaque', vs + [a + n * h for a in vs], [tuple(range(N, 2 * N)), tuple(range(N))[::-1]] + [(i, (i + 1) % N, N + (i + 1) % N, N + i) for i in range(N)], [m], bevel=.012, seg=3)

def goutte(c, r=.09):
    ball(c, r, 'eau'); cyl(V(c) + Z * r * .45, V(c) + Z * r * 2.4, r * .89, 'eau', 0)

def echafaudage(m, x0, x1, niveaux, y=None):
    y1 = -m.D / 2 - .24; y2 = y1 - .62; n = max(2, round((x1 - x0) / 1.2)) + 1; top = niveaux * 1.05 + .75
    xs = [x0 + (x1 - x0) * i / (n - 1) for i in range(n)]
    for x in xs:
        for y in (y1, y2):
            cyl(m.P(x, y, 0), m.P(x, y, top if y == y2 else top - .6), .03, 'acier'); cyl(m.P(x, y, 0), m.P(x, y, .03), .08, 'nuit')
        for k in range(1, niveaux + 1): cyl(m.P(x, y1, k * 1.05 - .05), m.P(x, y2, k * 1.05 - .05), .025, 'acier')
    for k in range(1, niveaux + 1):
        for j in range(3): beam(m.P(x0 - .1, y1 - .1 - j * .205, k * 1.05), m.P(x1 + .1, y1 - .1 - j * .205, k * 1.05), .19, 'bois', h=.045)
        for h in (.35, .68): cyl(m.P(x0, y2, k * 1.05 + h), m.P(x1, y2, k * 1.05 + h), .022, 'casque')
    cyl(m.P(xs[0], y2, .1), m.P(xs[1], y2, 1.0), .02, 'acier'); cyl(m.P(xs[-1], y2, .1), m.P(xs[-2], y2, 1.0), .02, 'acier')
    return lambda x, k: m.P(x, (y1 + y2) / 2, k * 1.05 + .025)

ANCRES = {}

def village():
    ile(6.3, 5.0)
    m1 = Maison((-2.5, 1.75, 0), 3.5, 2.7, 1.9)
    def trou(a, b): return not (.52 < a < .76 and .3 < b < .72)
    m2 = Maison((2.1, 2.2, 0), 3.2, 2.7, 2.7, garde=trou)
    m3 = Maison((-2.6, -2.35, 0), 3.0, 2.3, 1.55, teinte=lambda a, b: R.choice(['mousse', 'mousse2']) if a < .5 + .1 * math.sin(b * 9) and R.random() < .82 else None, chem=False)
    # garage à toit plat
    g = Maison((3.35, -1.75, 0), 2.7, 2.2, 1.5, toit=False, nu=True, chem=False, fen=2, porte=True); platt(g)
    mains = couvreur(m2.T(.42, .56), X, 'accroupi', 1.0); box(m2.T(.6, .5, -.02), (.24, .3, .05), 'bleu2', .02, axes=(m2.u, m2.va, m2.na))
    couvreur(m1.T(.42, .6), -X, 'accroupi', 1.0); corde(m1, m1.T(.42, .6), .5, 1); corde(m2, m2.T(.42, .56), .36, 1); corde(m3, m3.T(.72, .55), .8, 1)
    echelle(m1.P(1.25, -2.5, 0), m1.P(1.25, -1.55, 2.7), .42, X)
    ml = couvreur(m3.T(.72, .55), -X, 'lance', 1.0); lance(ml, m3.T(.5, .62))
    camionnette(.2, -2.85, .0); palette(.75, .1, 4, .1)
    for a in ((-5.2, .4, 1.7, .5), (-.2, 3.8, 1.9, .55), (4.9, 3.2, 1.8, .5), (-5.05, -3.0, 1.4, .42), (-1.0, 3.6, 1.4, .42)): arbre(a[0], a[1], a[2], 0, a[3])
    for a in ((-.75, -1.2), (5.2, -2.6), (-4.6, 3.6), (-.3, 1.1)): buisson(*a)
    for x in range(5): box((-4.6 + x * 1.3, -.55, .015), (1.22, 1.35, .03), 'chemin', .012)
    ANCRES['toiture'] = dict(fuite=m2.T(.64, .5), refection=m1.T(.4, .3), mousse=m3.T(.3, .5), plat=g.P(0, 0, 1.75))
    return (0, 0, 1.2), 13.9, 1.3

def lance(mains, but):
    a, b = V(mains[1]), V(mains[0]); d = (b - a).normalized(); bout = b + d * .42
    cyl(a - d * .12, bout, .026, 'nuit'); but = V(but)
    cyl(bout, but, .015, 'blanc', .13)
    for i in range(9): ball(but + V((R.uniform(-.2, .2), R.uniform(-.2, .2), R.uniform(.0, .12))), R.uniform(.04, .09), 'blanc')

def platt(m, membrane=True):
    L, D, H = m.L, m.D, m.H
    for x, y, a, b in ((0, -D / 2, L + .16, .2), (0, D / 2, L + .16, .2), (-L / 2, 0, .2, D - .2), (L / 2, 0, .2, D - .2)): box(m.P(x, y, H + .14), (a, b, .34), 'bleu', .03)
    box(m.P(0, 0, H + .02), (L - .1, D - .1, .08), 'membrane', .01)

def fuite():
    ile(3.75, 3.3)
    t = lambda a, b: not ((a - .56) ** 2 / .02 + (b - .5) ** 2 / .04 < 1)
    m = Maison((0, .5, 0), 4.0, 3.0, 2.0, garde=t)
    flaque(m.T(.56, .5, -.075), .33, .3, 3, 'nuit', .02, m.u, m.va, m.na)
    couvreur(m.T(.8, .6), -X, 'accroupi', 1.3); corde(m, m.T(.8, .6), .9)
    for a, b, k in ((.36, .78, .5), (.46, .92, -.3)): box(m.T(a, b, .06), (.26, .32, .05), 'bleu2', .02, axes=(m.u * math.cos(k) + m.va * math.sin(k), m.va * math.cos(k) - m.u * math.sin(k), m.na))
    echelle(m.P(1.82, -2.8, 0), m.P(1.82, -1.72, 2.95), .5, X)
    flaque((-.95, -2.1, 0), .62, .36, 5)
    for x, z in ((-.95, .55), (-1.15, 1.0), (-.78, 1.35)): goutte((x, -1.55, z), .085)
    palette(-2.55, -1.95, 3, .2); arbre(-3.0, .9, 2.0, 0, .55); buisson(2.9, -.6, .3); buisson(2.9, 1.6, .34)
    ANCRES['fuite'] = dict(a=m.T(.56, .5))
    return (0, 0, 1.35), 9.0, 1.12

def refection():
    ile(3.75, 3.3)
    lim = lambda a, b: a < .5 + .12 * (b < .33) - .1 * (b > .66)
    m = Maison((0, .5, 0), 4.0, 3.0, 2.0, garde=lim)
    for j in range(9): beam(m.T(.4, .06 + j * .112, -.05), m.T(1, .06 + j * .112, -.05), .06, 'bois2', m.na)
    couvreur(m.T(.72, .62), -X, 'accroupi', 1.3); corde(m, m.T(.72, .62), .82); box(m.T(.52, .52, .05), (.27, .34, .06), 'bleu2', .02, axes=(m.u, m.va, m.na))
    for i in range(3): box(m.T(.9, .28, .02 + i * .07), (.3, .34, .06), 'bleu', .02, axes=(m.u, m.va, m.na))
    echelle(m.P(1.82, -2.8, 0), m.P(1.82, -1.72, 2.95), .5, X)
    palette(-1.1, -2.3, 5); palette(-2.25, -2.1, 3, .15); arbre(-3.0, 1.1, 2.0, 0, .55); buisson(2.95, 1.6, .34); buisson(2.9, -1.2, .26)
    return (0, 0, 1.35), 9.0, 1.12

def etancheite():
    ile(3.75, 3.3)
    m = Maison((0, .45, 0), 4.6, 3.5, 2.0, toit=False, nu=True, chem=False, fen=2); platt(m); z = 2.07
    for i in range(3): box(m.P(-1.75 + i * .92, .0, z), (.88, 3.1, .04), 'bleu3', .012)
    box(m.P(1.0, .55, z), (.88, 2.0, .04), 'bleu3', .012); cyl(m.P(.55, -.55, z + .2), m.P(1.45, -.55, z + .2), .2, 'bleu3'); cyl(m.P(.54, -.55, z + .2), m.P(1.46, -.55, z + .2), .07, 'bois')
    flaque(m.P(-1.0, -.55, z + .025), .72, .42, 4, h=.015)
    couvreur(m.P(1.0, -1.2, z), Y, 'accroupi', 1.3)
    box(m.P(-1.5, 1.05, z + .3), (.6, .6, .6), 'mur', .05); box(m.P(-1.5, 1.05, z + .62), (.72, .72, .07), 'acier', .03)
    echelle(m.P(.62, -3.05, 0), m.P(.62, -1.98, 3.2), .5, X)
    for i in range(3): cyl((-2.7 + i * .36, -2.35, .17), (-2.7 + i * .36, -1.55, .17), .17, 'bleu3' if i % 2 else 'bleu')
    buisson(2.3, -2.2, .24); buisson(3.05, 1.7, .32); arbre(-3.1, .7, 1.9, 0, .5)
    return (0, 0, 1.0), 9.0, 1.12

def charpente():
    ile(3.75, 3.3)
    m = Maison((0, .5, 0), 4.0, 3.0, 2.0, toit=False, nu=True, chem=False); H, D, f = m.H, m.D, m.f
    n = 7
    for i in range(n):
        x = -m.L / 2 + .08 + (m.L - .16) * i / (n - 1); k = .3
        beam(m.P(x, -D / 2, H + .06), m.P(x, D / 2, H + .06), .11, 'bois2')
        for s in (-1, 1):
            beam(m.P(x, s * (D / 2 + k), H + .1 - k * math.tan(m.a)), m.P(x, 0, H + f + .1), .11, 'bois', X)
            beam(m.P(x, 0, H + .1), m.P(x, s * D * .25, H + f * .5 + .05), .08, 'bois2', X)
        beam(m.P(x, 0, H + .06), m.P(x, 0, H + f), .1, 'bois2', X)
    beam(m.P(-2.15, 0, H + f + .14), m.P(2.15, 0, H + f + .14), .14, 'bois')
    for s, t in ((-1, .33), (-1, .66), (1, .33), (1, .66)): beam(m.P(-2.15, s * D / 2 * t, H + f * (1 - t) + .22), m.P(2.15, s * D / 2 * t, H + f * (1 - t) + .22), .1, 'bois2')
    # premières rangées de tuiles déjà reposées au fond
    tuiles(m.P(-2.1, 0, H + f) + m.vb * .1 + m.nb * .3, m.u, m.vb, m.nb, 2.2, 1.7)
    q = m.P(.95, -.5, H + f * .67 + .3)
    for j in range(3): beam(q + X * -.75 + Y * (j - 1) * .2, q + X * .6 + Y * (j - 1) * .2, .19, 'bois', h=.05)
    g = couvreur(q + Z * .03, -X, 'accroupi', 1.3); beam(g[0] + V((-.12, 0, .02)), g[0] + V((.02, 0, .22)), .045, 'bois2'); box(g[0] + V((-.12, 0, .02)), (.09, .24, .09), 'nuit', .01)
    echelle(m.P(1.6, -2.8, 0), m.P(1.6, -1.72, 2.95), .5, X)
    for i in range(5): beam((-2.9, -2.35 + (i % 3) * .2, .1 + (i // 3) * .16), (-.7, -2.35 + (i % 3) * .2, .1 + (i // 3) * .16), .15, 'bois' if i % 2 else 'bois2')
    arbre(-3.0, 1.0, 2.0, 0, .55); buisson(2.95, 1.6, .34); buisson(2.8, -1.3, .26)
    return (0, 0, 1.35), 9.0, 1.12

def mousse():
    ile(3.75, 3.3)
    lim = lambda b: .5 + .07 * math.sin(b * 8)
    q = random.Random(3)
    m = Maison((0, .5, 0), 4.0, 3.0, 2.0, teinte=lambda a, b: q.choice(['mousse', 'mousse2', 'mousse']) if a < lim(b) and q.random() < .86 else None)
    for i in range(75):
        b = q.uniform(.05, .97); a = q.uniform(.02, lim(b) - .03); ball(m.T(a, b, -.01), q.uniform(.05, .13), q.choice(['mousse', 'mousse2']), (1.2, 1, .55))
    h = couvreur(m.T(.8, .55), -X, 'lance', 1.3); lance(h, m.T(.55, .62)); corde(m, m.T(.8, .55), .9)
    c = m.P(2.55, -1.9, 0); box(c + Z * .32, (.5, .36, .46), 'casque', .07); 
    for k in (-1, 1): cyl(c + V((.16, k * .2, .12)), c + V((.16, k * .26, .12)), .12, 'noir')
    pts = [c + Z * .5, m.P(2.32, -1.95, 1.2), m.T(.955, 1.0, .1), m.T(.88, .75, .03), h[1]]
    cu = bpy.data.curves.new('t', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .025; sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts): bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o); cu.materials.append(mat('nuit'))
    echelle(m.P(-1.72, -2.8, 0), m.P(-1.72, -1.72, 2.95), .5, X)
    for i in range(9): ball((-.75 + q.uniform(-.6, .6), -1.8 + q.uniform(-.25, .2), .03), q.uniform(.05, .1), 'mousse2', (1, 1, .6))
    arbre(-3.0, .9, 2.0, 0, .55); buisson(2.95, 1.7, .32)
    return (0, 0, 1.35), 9.0, 1.12

def facade():
    ile(3.75, 3.3)
    m = Maison((0, .75, 0), 4.0, 2.8, 2.6, fen=3, chem=True)
    # façade encore sale à droite, propre à gauche
    e = -m.D / 2 - .012
    obj('sale', [m.P(.42, e, .02), m.P(1.99, e, .02), m.P(1.99, e, 2.42), m.P(.62, e, 2.42), m.P(.5, e, 1.7), m.P(.68, e, 1.1), m.P(.46, e, .6)], [(0, 1, 2, 3, 4, 5, 6)], ['sale'])
    pts = [(1.86, 2.4), (1.72, 2.05), (1.84, 1.75), (1.66, 1.35), (1.8, 1.0), (1.68, .62), (1.76, .3)]
    for a, b in zip(pts, pts[1:]): beam(m.P(a[0], e - .005, a[1]), m.P(b[0], e - .005, b[1]), .045, 'nuit', m.w, .02)
    pl = echafaudage(m, -1.95, 1.95, 1)
    h = couvreur(pl(.05, 1), Y + X * .5, 'debout', 1.25)
    d = (V(h[0]) + Y * .22 + Z * .05); cyl(h[0], d, .022, 'nuit'); cyl(d - X * .16, d + X * .16, .065, 'blanc')
    for x, y, c in ((-2.6, -1.7, 'bleu'), (-2.25, -2.05, 'casque'), (-2.75, -2.2, 'blanc')): cyl((x, y, 0), (x, y, .32), .15, c, .17); cyl((x, y, .32), (x, y, .335), .15, 'mur2')
    arbre(-3.05, 1.2, 2.1, 0, .55); buisson(3.0, 1.7, .34); buisson(2.75, -1.5, .28)
    return (0, 0, 1.55), 9.3, 1.12

def camera(cible, ortho, ratio, az=-58, el=27):
    sc = bpy.context.scene; cd = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cd); sc.collection.objects.link(co); sc.camera = co
    a, e = math.radians(az), math.radians(el); d = V((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
    co.location = V(cible) + d * 40; co.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    cd.type = 'PERSP'; cd.angle = 2 * math.atan(ortho / 2 / 40); cd.clip_end = 200
    sc.render.resolution_x = RES; sc.render.resolution_y = round(RES / ratio); return co

def lumiere():
    sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = lin('#DCE8FF'); w.node_tree.nodes['Background'].inputs[1].default_value = .7
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 2.55; l.angle = math.radians(9); l.color = (1, .97, .92)
    o = bpy.data.objects.new('s', l); sc.collection.objects.link(o); o.rotation_euler = (math.radians(48), math.radians(6), math.radians(-14)); 
    o.rotation_euler = V((-.55, .62, -.95)).to_track_quat('-Z', 'Y').to_euler()
    sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = SPP; c.use_denoising = True; c.max_bounces = 6
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
        for d in p.devices: d.use = True
        c.device = 'GPU'
    except Exception as x: print('CPU', x)
    sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'

SCENES = dict(toiture=village, fuite=fuite, refection=refection, etancheite=etancheite, charpente=charpente, mousse=mousse, facade=facade)
positions = {}
for nom, fn in SCENES.items():
    if WANT and nom not in WANT: continue
    reset(); R.seed(7); cible, ortho, ratio = fn(); lumiere(); cam = camera(cible, ortho, ratio)
    bpy.context.view_layer.update(); sc = bpy.context.scene
    for k, p in ANCRES.get(nom, {}).items():
        q = world_to_camera_view(sc, cam, V(p)); positions[f'{nom}.{k}'] = [round(q.x * 100, 1), round((1 - q.y) * 100, 1)]
    sc.render.filepath = os.path.join(OUT, nom + '.png'); bpy.ops.render.render(write_still=True)
print('POSITIONS', json.dumps(positions))
