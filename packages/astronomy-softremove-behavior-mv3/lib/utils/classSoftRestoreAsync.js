import { Meteor } from "meteor/meteor";
import { Class as AstroClass, Module } from "meteor/settlin:astronomy";
import documentSoftRestoreAsync from "./documentSoftRestoreAsync";
const throwIfSelectorIsNotId =
  Module.modules.storage.utils.throwIfSelectorIsNotId;

const classSoftRestoreAsync = async function(args = {}) {
  const { className, selector, simulation = true, trusted = false } = args;

  // Stop execution, if we are not on the server, when the "simulation" flag is
  // not set.
  if (!simulation && !Meteor.isServer) {
    return;
  }

  // Throw exception if we are trying to perform an operation on more than one
  // document at once and it's not trusted call.
  if (!trusted) {
    throwIfSelectorIsNotId(selector, "softRestore");
  }

  const Class = AstroClass.get(className);
  // Get all documents matching selector.
  const docs = await Class.find(selector, {
    disableEvents: true
  }).fetchAsync();
  // Prepare result of the method execution.
  let result = 0;

  for (const doc of docs) {
    // Update a document.
    result += await documentSoftRestoreAsync({
      doc,
      simulation,
      trusted
    });
  }

  return result;
};

export default classSoftRestoreAsync;
