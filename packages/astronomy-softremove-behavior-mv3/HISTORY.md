# 4.0.0

- **Breaking:** requires `settlin:astronomy@3.0.0` and Meteor 2.16 or 3.0.4+.
- Added `doc.softRemoveAsync()` and `doc.softRestoreAsync()`. They wait for async `beforeSoftRemove`, `afterSoftRemove`, `beforeSoftRestore` and `afterSoftRestore` handlers. Use them on Meteor 3.
- **Behaviour change:** fixed the registration of the `/Astronomy/softRemove` and `/Astronomy/softRestore` Meteor methods, which 3.0.0 never registered. A client can now soft remove and restore documents of a class that is not secured for `softRemove` / `softRestore`. Check the `secured` option of your classes.
- On a Meteor 3 server, the methods behind the sync client calls use the async writes.
- The Meteor methods ignore a `trusted` flag sent by the client.

# 1.0.1 (2015-11-05)

- Fix wrong selector creation in the `beforeFind` event
