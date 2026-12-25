# 3D exercise guides

The guides play clips from [talktofit-3d-exercises](https://github.com/cihataykas/talktofit-3d-exercises) (MIT).
Exercises it does not have are written in the same motion language in `moves.py`, so they use the same body,
equipment and player. Their ids start with `ali-`.

To add or change one:

1. `git clone https://github.com/cihataykas/talktofit-3d-exercises` somewhere outside this repo. Needs Python 3.10+ and numpy.
2. Pick an id from its `data/catalog.json`, or add a line to `moves.py`.
3. Add or edit the `g(...)` line in `src/shared/guides.ts` with that id.
4. `python3 tools/guides/build.py <checkout>` builds our own clips. It prints a warning such as `FLOOR` or `REACH` when a pose goes wrong.
5. `node tools/guides/copy.mjs <checkout>` copies what the guides use into `public/moves` and writes `src/shared/moves.json`.
