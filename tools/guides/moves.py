"""AliLifts' own exercises: the ones the TalkToFit library does not have, written in its motion language.

One line is one exercise, see motions/README.md and motions/lib.py in talktofit-3d-exercises. They use the
same bodies, solver, equipment and player, so they look the same. build.py next to this file makes the clips."""
from lib import *
import numpy as np
from flow import skin_part
from gear import FRAME, STEEL, PAD, DARK, RUBBER, WOOD, BAND, STRAP, BLUE
from sets.a_squat import UP_, SIDES_
from sets.b_lunge import ON, SPLIT as LUNGE_SPLIT
from sets.c_legs import SEAT, extension, legpress
from sets.d_hinge import dumb, rdl, HM
from sets.e_glutes import calf, STANDR, FK1, wall
from sets.g_push import pushup, DIP, DK
from sets.h_press import under
from sets.i_raise import raise_, SW, SEATB, UA, UB, UM, band_between, bench_seat
from sets.j_arms import curl, c as curl_keys, HM as HAMMER, FT, straight, over, wrist
from sets.k_rows import KN, KNEEL, RM, UN
from sets.l_pulls import LAT, bands_down, rack, H, OV
from sets.m_core import floor, sidep, FEET, UPARM
def new(id_, name, make, *a, **kw):
    """Any of the library's own helpers, with our id."""
    make(name, *a, **kw); ALL[-1]['id'] = id_

# --- pressing
new('ali-one-arm-push-up', 'One Arm Push Up', pushup, 'ch tr.9 fd.7 co.6 ob.4', wide=.13, el=(.5, .1, -.9), low=.23, armL='flat', armR='fk',
    base={'uR': (.30, .22, -1), 'elR': (1, .25, 0), 'ebR': 96, 'twR': 40, 'ha': 13}, camera=(-1, .28, .5))
ex('Very Wide Dips', 'ch tr.7 fd.6', [dict(hip=(0, 1.265, -.005), lean=6), dict(hip=(0, 1.05, -.16), lean=32, hf=2, nod=-6)], 3.4, LOWER, {**DIP, 'h': (.41, 1.20, 0), 'el': (.9, .1, -.8)}, id='ali-wide-dips', **DK)
# --- shoulders
new('ali-band-upright-row', 'Band Upright Row', raise_, UM, UA, UB, prop=None, gear=under)
new('ali-band-pull-apart', 'Band Pull Apart', raise_, 'rd ub.9 tp.5', dict(u=(.04, -.04, 1), el=(1, -.2, 0), eb=8, tw=170), dict(u=(1, -.04, .10), el=(0, -.1, -1), eb=8, tw=170), prop=None, gear=band_between, camera=(.9, .26, -1))
new('ali-wall-rotation', 'Rotator Cuff Raise Against a Wall', raise_, 'rd sd.7', dict(el=(0, 0, -1)), dict(el=(0, -1, -.08)), base={**SW, 'u': (1, 0, .04), 'eb': 90, 'tw': 92, 'lean': 0}, prop='dumbbell-small', gear=wall, camera=(.8, .2, 1))
# --- back
new('ali-band-underhand-pulldown', 'Underhand Band Pulldown', ex, 'la bi.8 ub.6 fa.4', [dict(h=(-.02, .61, .10), sh=(0, .012, 0)), dict(h=(.0, .0, .17), sh=(0, -.02, -.006))], 3.2, REP, {**KN, 'lean': 4, 'th': UN, 'el': (.12, -1, .3)}, arm='ik', rig='grip', gear=bands_down(2.0, .20), camera=(1, .20, .8), **KNEEL)
def band_soles(g):
    g.mat(-.55, 1.1); e = {k: (lambda i, k=k: g.sole(k, i, .006, .03)) for k in 'LR'}; g.stretch(e['L'], e['R'], .03)
    for k in 'LR': g.stretch(e[k], lambda i, k=k: g.grip(k, i), .024); g.handle(k, .05, BAND)
new('ali-seated-band-row', 'Seated Band Row', ex, RM, [dict(h=(-.02, -.16, .60), lean=10, bend=6), dict(h=(.03, -.32, .10), lean=-5)], 3.2, REP, {'hf': 97, 'kb': 14, 'ha': 3, 'ap': -4, 'floor': .030, 'th': (0, 1, .2), 'el': (.3, -.3, -1)}, root='rest', on=('pelvis',), leg='fk', lf='w', arm='ik', rig='grip', gear=band_soles, camera=(1, .24, .55))
new('ali-dumbbell-rdl', 'Dumbbell Romanian Deadlift', dumb, HM, 68, .050)
new('ali-cable-rdl', 'Cable Romanian Deadlift', rdl, HM, 62, .055, prop=None, rig='grip', load=0, gear=FT(straight, 1.0, .18))
# --- arms
new('ali-band-hammer-curl', 'Band Hammer Curl', curl, HAMMER, prop=None, keys=curl_keys(tw=(88, 88)), gear=under)
def band_behind(g): g.wrap(lambda i: g.sole('L', i, -.01, .04), lambda i: g.mid(i), V(0, 0, -1), .03); [g.handle(k, .05, BAND) for k in 'LR']
new('ali-band-overhead-extension', 'Band Overhead Triceps Extension', over, band_behind, base={'lean': 6})
W = dict(tw=2); E = dict(tw=176)
new('ali-wrist-curl-both', 'Wrist Curl, Both Sides', wrist, 'fa', 2, 'dumbbell', 'LR', keys=[dict(wr=-42, **W), dict(wr=44, **W), dict(wr=36, **E), dict(wr=-40, **E)], sec=6.4,
    times=[(0, 0), (.03, 0), (.18, 1), (.22, 1), (.36, 0), (.40, 0), (.54, 2), (.68, 3), (.72, 3), (.84, 2), (.98, 0), (1, 0)])
# --- legs
new('ali-atg-split-squat', 'ATG Split Squat', ex, 'q g.8 ad.4 h.3 ca.3', [dict(drop=.045, lean=0, hip=(0, 0, -.02)), dict(drop=.300, lean=2, hip=(0, 0, .225))], 4.4, LOWER, {**ON, 'fw': .066, **LUNGE_SPLIT, 'fzR': .34, 'fzL': -.46, 'fpL': 58, 'knL': (.05, -.6, 1), **HIPS}, root='high', camera=(1, .2, .55))
def slant(g):
    F = g.M[0][g.J.index('footR')][:, :3]; n = F @ Y; m = (g.sole('L', 0, .002, .02) + g.sole('R', 0, .002, .02)) / 2; g.slab(m, n, (.52, .34, .025), WOOD, .006); back = m - F @ Z * .13
    g.box([0, (back[1] - .03) / 2, back[2]], [.50, back[1] - .03, .03], WOOD, .005)
new('ali-slant-board-squat', 'Slant Board Squat', ex, 'q g.6 ad.4', [dict(drop=-.026, lean=1, **LOOSE), dict(drop=.255, lean=18, **FRONT)], 4.0, LOWER, dict(fw=.075, fo=6, kn=(.18, 0, 1), fp=22, fy=.03), gear=slant)
def recline(g):
    extension(True)(g)
    for s, k in SIDES_: x, y, z = g.grip(k, 0); g.beam([x, y - .01, z - .05], [s * .12, y - .01, z - .05], .03); g.beam([s * .12, y - .01, z - .05], [s * .12, g.at('hips')[1] - .12, z - .05], .03)
new('ali-reclined-leg-extension', 'Reclined Leg Extension', ex, 'q', [dict(kb=92, ap=-5), dict(kb=8, ap=-12)], 3.4, None, {**SEAT, 'lean': -48, 'nod': 22}, root='fix', leg='fk', lf='w', rig='grip', gear=recline, camera=(1, .22, .8))
def kick_band(g):
    z = .80; g.box([.022 * g.b.h, .03 * g.S, .03], [.16, .06 * g.S, .34], DARK); g.beam([0, 0, z], [0, 1.45, z], .07); g.box([0, .02, z], [.6, .04, .5]); y, w = g.mid(0)[1:]; g.tube([-.27, y, w], [.27, y, w], .015); g.beam([0, y, w], [0, y, z], .04); cu = g.cuff('L'); g.stretch(V(0, .14, z), cu, .026)
new('ali-band-leg-kickback', 'Band Straight Leg Kickback', ex, 'h g.9 lb.3', [dict(hfL=26, lean=8), dict(hfL=-30, lean=20, bend=-4)], 3.0, None, {**STANDR, 'fyR': .06, 'drop': .008 - .06 / 1.82, 'kbL': 5, 'apL': -4, 'h': (.17, 1.14, .50), 'th': (-1, 0, 0), 'el': (.7, -1, 0)}, arm='ik', hand='w', rig='grip', gear=kick_band, camera=(-1, .2, .35), **FK1)
walk = [up_(27, fz=.0), up_(25, fzR=.17, fz=.0), up_(22, fz=.17), up_(18, fzR=.31, fzL=.17), up_(15, fz=.31)]
for k in walk: k.update({f'fp{s}': -60 * k.get(f'fz{s}', k['fz'] if 'fz' in k else 0) for s in 'LR'})
new('ali-hamstring-walkout', 'Hamstring Walkout', ex, 'h g.7 lb.3 ca.3', walk, 6.4, [(0, 0), (.03, 0), (.13, 1), (.23, 2), (.33, 3), (.43, 4), (.53, 4), (.63, 3), (.73, 2), (.83, 1), (.93, 0), (1, 0)], BRIDGE, gear=lambda g: g.mat(-1.45, .5), **ONBACK)
new('ali-dumbbell-calf-raise', 'Dumbbell Calf Raise', calf, base=HANG, prop='dumbbell', held='LR')
new('ali-barbell-calf-raise', 'Barbell Calf Raise', calf, base=back_bar(), prop='bar', arm='bar', barf='back', root='high')
new('ali-bodyweight-calf-raise', 'Bodyweight Calf Raise', calf)
def calf_plate(gear):
    """The leg press sled, but the plate stays against the toes instead of the middle of the sole."""
    a = np.radians(6); n = V(0, np.sin(a), np.cos(a)); t = V(0, np.cos(a), -np.sin(a))
    def g_(g):
        q = skin_part(g.b, ('footL', 'footR'), 1); old = g.sole; ball = np.mean([(old(k, i, 0, .06) @ t) for k in 'LR' for i in range(g.n)])
        def at(k, i, *_): p = q.pose(g.M[i]); return p.mean(0) * X + n * ((p @ n).max() + .014) + t * (ball + .10)
        g.sole = at; gear(g); g.sole = old
    return g_
new('ali-seated-calf-press', 'Seated Calf Press', legpress, 'ca', a=6, recline=-28, lie_=62, hip=(0, .52, -.45), keys=[dict(ft=(.10, *(V(0, .1045, .9945) * .845)[1:]), fp=-108), dict(ft=(.10, *(V(0, .1045, .9945) * .875)[1:]), fp=-62)], plates=False, sec=3.0); ALL[-1]['gear'] = calf_plate(ALL[-1]['gear'])
# --- trunk
new('ali-oblique-crunch', 'Oblique Crunch', floor, 'ob co.7', alt(dict(bend=0), dict(bend=34, lean=-86, twist=30, nod=10)), 5.0, ALT, {**FEET, **HEAD})
def circle(t):
    """Straight legs on a big circle in front of the body. t: 0 down, 90 to one side, 180 up at the bar."""
    a = np.radians(t); s, up = np.sin(a), -np.cos(a); return dict(hf=84 + 66 * up, haL=52 * s, haR=-52 * s, pside=26 * s, side=-10 * s, lean=-16 - 16 * (up + 1), bend=6 + 6 * (up + 1), bar=(.70 - .05 * (up + 1), .06 + .09 * (up + 1)))
new('ali-hanging-windmill', 'Hanging Windmill', ex, 'ob co.95 hf.6 la.4 fa.4', [circle(t) for t in range(0, 360, 45)], 4.8, None, {'pin': (0, H, 0), 'gw': .165, 'th': OV, 'el': (1, -.7, -.1), 'kb': 5, 'ap': 26}, flow=True, arm='bar', barf='sh', root='pin', at='hands', leg='fk', lf='w', rig='grip', gear=rack, camera=(.55, .10, 1))
new('ali-side-plank-hip-dip', 'Side Plank Hip Dip', sidep, 'ob co.8 ab.6 g.4', [dict(pside=82, side=-27, uL=(-.08, -1, 0)), dict(pside=73, side=6, uL=(.09, -1, 0))], 3.2, REP, UPARM)
def armchair(g):
    y = g.grip('R', 0)[1]; x = g.grip('R', 0)[0]; z = g.grip('R', 0)[2]; b = z - .34; f = z + .14; s_ = .42 * g.S
    g.box([0, s_, (b + f) / 2], [2 * x - .06, .05, f - b], WOOD, .015); g.slab([0, .92 * g.S, b + .02], V(0, .12, 1), (2 * x - .06, .46, .035), WOOD, .015)
    for s in (-1, 1):
        g.beam([s * x, y - .02, b], [s * x, y - .02, f], .055, .04, WOOD); g.beam([s * x, 0, f - .03], [s * x, y - .03, f - .03], .045, color=WOOD); g.beam([s * x, 0, b], [s * x, 1.14 * g.S, b - .02], .045, color=WOOD)
new('ali-armchair-leg-raise', 'Armrest Leg Raise', ex, 'co hf.8 tr.4', [dict(hf=62, kb=92), dict(hf=112, kb=116, bend=12, lean=-5)], 3.0, REP, {**DIP, 'h': (.285, .74, 0), 'hip': (0, .840, 0), 'lean': 0, 'ap': 20}, **{**DK, 'gear': armchair})
new('ali-neck-routine', 'Neck Flexion and Extension', ex, 'ne tp.4', [dict(nod=0), dict(nod=40), dict(nod=0), dict(nod=-36)], 5.0, [0, .25, .5, .75], {**SEATB, 'lean': 1, 'u': (.16, -1, .30), 'el': (.5, -.1, -1), 'eb': 48, 'tw': 170}, flow=True, root='fix', rig='palm', gear=bench_seat, camera=(1, .16, .5))
