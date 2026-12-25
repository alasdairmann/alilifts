"""Builds the clips of moves.py inside a checkout of talktofit-3d-exercises.

    python3 tools/guides/build.py <checkout> [id ...]

Writes data/clips/<id>-male.bin and the equipment they use into the checkout, and moves.json next to this file."""
import json, os, shutil, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
HERE = Path(__file__).resolve().parent; ROOT = Path(sys.argv[1]).resolve(); SET = ROOT / 'motions/sets/z_alilifts.py'
os.environ['GOOD'] = '1'      # only the right form, no mistakes
shutil.copy(HERE / 'moves.py', SET); sys.path.insert(0, str(ROOT / 'motions'))
import build, lib      # noqa: E402  the library's own

def main():
    mine = [i for i, e in enumerate(lib.ALL) if e['id'].startswith('ali-')]; pick = [i for i in mine if not sys.argv[2:] or lib.ALL[i]['id'] in sys.argv[2:]]
    for name in {lib.ALL[i]['prop'] for i in pick} - {None}: lib.HELD[name]().save(build.DATA / 'equipment', name)
    with ProcessPoolExecutor(4) as pool:
        for line in pool.map(build.build, [(i, 'male') for i in pick]): print(line)
    (HERE / 'moves.json').write_text(json.dumps([dict(id=e['id'], name=e['name'], muscles=[dict(name=m, share=s) for m, s in e['muscles']], frames=round(e['seconds'] * build.FPS), fps=build.FPS) for e in (lib.ALL[i] for i in mine)], indent=1) + '\n')

if __name__ == '__main__': main()
