# Meteor Vermongo

Implementing Vermongo:
https://github.com/thiloplanz/v7files/wiki/Vermongo

Github:
Forked from
https://github.com/micktaiwan/meteor-vermongo/

AtmosphereJS:
https://atmospherejs.com/settlin/vermongo

Report bugs or suggestions:
https://github.com/settlin/monorepo/issues

## Currently provides

* automatic versioning of collection documents, including removal
* helper to access old versions of documents
* option for automatic timestamping
* option for automatic userId logging
* option for ignoring some updated fields


## Usage


```javascript
    Requirements = new Mongo.Collection('requirements').vermongo({timestamps: true, userId: 'modifierId', ignoredFields: ['rank']});

    Template.requirements.onCreated(function() {

      var id = Requirements.insert({title: "new insert with default value"});
      Requirements.update({_id: id}, {$set:{title: "updated with new value !"}});

    });

    Template.requirements.helpers({

      requirements: function() {
        return Requirements.find();
      },

    });
```


```html
    <body>
      <h1>Welcome to Meteor!</h1>

      <button class="js-new">New</button>
      {{> requirements}}

    </body>

    <template name="requirements">
      <ul>
        {{#each requirements}}
        {{> req }}
        {{/each}}
      </ul>
    </template>

    <template name="req">
      <li>{{title}} - {{modifiedAt}} - version: {{_version}}</li>
      <ul>
        {{#each versions}}
        {{> version }}
        {{/each}}
      </ul>
    </template>

    <template name="version">
      <li>{{title}} - {{modifiedAt}} - version: {{_version}}</li>
    </template>
```

## Meteor 2 and Meteor 3

The package works on Meteor 2.x and 3.x. It needs `matb33:collection-hooks` 1.x on Meteor 2 and 2.x
on Meteor 3; `vermongo()` throws if the installed pair does not match, because writes would not be versioned.

```
meteor add matb33:collection-hooks@2.1.0   # Meteor 3
```

On Meteor 3:

* only the async methods (`insertAsync`, `updateAsync`, `removeAsync`) run the hooks, on the server and
  on the client. Client calls to `insert`, `update` and `remove` are still versioned by the server, but the
  optimistic local result has no vermongo fields, and local (unmanaged) collections on the client are
  only versioned through the async methods.
* the `versions` helper and `getVersionCollection().find()` return cursors: use `fetchAsync()` on the server.

`upsert` never creates a version, on either Meteor release.

A new collection *"mycollection.vermongo"* will be created for each versioned collection and will store old document versions.
You can use another collection by passing it as the `collectionName` option to the vermongo function.

A collection helper *"versions"* is created to access old versions of the document.

On document removal, the current version is saved into the vermongo collection, and then a dummy new version is added with a special flag (as a column "_deleted" that equals to true).

## TODO

* Unit tests :)
* undo helper
