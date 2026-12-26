# Soft remove behavior for Meteor Astronomy

Forked from https://github.com/jagi/meteor-astronomy-softremove-behavior

The soft remove behavior let's you remove a document without deleting it from the collection. Instead it's marked as removed. Removed documents can be excluded from displaying in a template.

A detailed information about behavior can be found [here](http://jagi.github.io/meteor-astronomy/v2#softremove).

## Usage

```js
behaviors: {
  softremove: {}
}
```

```js
await doc.softRemoveAsync();
await doc.softRestoreAsync();
```

On the server, the sync `softRemove()` and `softRestore()` need Meteor 2: a Meteor 3 server has no sync collection calls. A client can call them against a server of either version.

A client call is refused unless the class allows it, for example with `secured: false` or `secured: { softRemove: false, softRestore: false }`.
