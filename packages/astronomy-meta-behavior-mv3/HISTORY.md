# 4.0.0

- **Breaking:** requires `settlin:astronomy@3.0.0` and Meteor 2.16 or 3.0.4+.
- The fields are set in the same way as before. With `saveAsync`, `insertAsync`, `updateAsync` and `upsertAsync` the handlers now run after any earlier async handler has finished.

# 1.1.0 (2015-10-30)

- Introduced behavior methods thanks to which you can run behavior at any moment (`Class.getBehavior('timestamp').setCreationDate(doc)` and `Class.getBehavior('timestamp').setUpdationDate(doc)`)
