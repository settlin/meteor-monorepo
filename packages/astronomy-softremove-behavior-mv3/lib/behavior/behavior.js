import { Module, Behavior, Event } from "meteor/settlin:astronomy";
import beforeFind from "../class_events/beforeFind";
import softRemove from "../class_prototype_methods/softRemove";
import softRestore from "../class_prototype_methods/softRestore";
import softRemoveAsync from "../class_prototype_methods/softRemoveAsync";
import softRestoreAsync from "../class_prototype_methods/softRestoreAsync";
import meteorSoftRemove from "../meteor_methods/softRemove";
import meteorSoftRestore from "../meteor_methods/softRestore";
import meteorSoftRemoveAsync from "../meteor_methods/softRemoveAsync";
import meteorSoftRestoreAsync from "../meteor_methods/softRestoreAsync";
const hasMeteorMethod = Module.modules.storage.utils.hasMeteorMethod;

Behavior.create({
  name: "softremove",
  options: {
    removedFieldName: "removed",
    hasRemovedAtField: true,
    removedAtFieldName: "removedAt"
  },
  createClassDefinition() {
    const behavior = this;

    const definition = {
      fields: {},
      events: {
        beforeFind: beforeFind.bind(behavior)
      },
      // Fix for Astronomy 2.2.4 where I've changed name of the "methods" module
      // to "helpers" module. I shouldn't do that even when changing property
      // name in schema.
      helpers: {
        softRemove,
        softRestore,
        softRemoveAsync,
        softRestoreAsync
      }
    };

    // Add a field storing a removal flag.
    definition.fields[behavior.options.removedFieldName] = {
      type: Boolean,
      default: false
    };

    if (behavior.options.hasRemovedAtField) {
      // Add a field storing a removal date.
      definition.fields[behavior.options.removedAtFieldName] = {
        type: Date,
        optional: true
      };
    }

    return definition;
  },
  apply(Class) {
    const Collection = Class.getCollection();

    // If it's a remote collection then we register methods on the connection
    // object of the collection.
    let connection = Collection._connection;
    if (connection) {
      // Prepare meteor methods to be added.
      const meteorMethods = {
        "/Astronomy/softRemove": meteorSoftRemove,
        "/Astronomy/softRestore": meteorSoftRestore,
        "/Astronomy/softRemoveAsync": meteorSoftRemoveAsync,
        "/Astronomy/softRestoreAsync": meteorSoftRestoreAsync
      };
      for (const [methodName, meteorMethod] of Object.entries(meteorMethods)) {
        // Add meteor method.
        if (!hasMeteorMethod(connection, methodName)) {
          connection.methods({ [methodName]: meteorMethod });
        }
      }
    }

    Class.extend(this.createClassDefinition(), [
      "fields",
      "events",
      "helpers",
      "methods"
    ]);
  }
});
