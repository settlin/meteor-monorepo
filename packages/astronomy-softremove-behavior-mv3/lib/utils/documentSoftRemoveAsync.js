import triggerBeforeSoftRemove from "./triggerBeforeSoftRemove";
import triggerAfterSoftRemove from "./triggerAfterSoftRemove";
import { dispatchTriggerAsync } from "./dispatchTrigger";
import { Meteor } from "meteor/meteor";

const documentSoftRemoveAsync = async function(args = {}) {
  const { doc, simulation = true, trusted = false } = args;

  // Stop execution, if we are not on the server, when the "simulation" flag is
  // not set.
  if (!simulation && !Meteor.isServer) {
    return;
  }

  const Class = doc.constructor;
  const Collection = Class.getCollection();

  // Remove only when document has the "_id" field (it's persisted).
  if (Class.isNew(doc) || !doc._id) {
    return 0;
  }

  // Check if a class is secured.
  if (Class.isSecured("softRemove") && Meteor.isServer && !trusted) {
    throw new Meteor.Error(403, "Soft removing from the client is not allowed");
  }

  // Trigger before events.
  await triggerBeforeSoftRemove(doc, trusted, dispatchTriggerAsync);

  // Prepare selector.
  const selector = {
    _id: doc._id
  };
  // Prepare modifier.
  const modifier = await doc.getModifierAsync();
  if (!modifier.$set) modifier.$set = {};

  const behavior = Class.getBehavior("softremove")[0];
  modifier.$set[behavior.options.removedFieldName] = true;
  if (behavior.options.hasRemovedAtField) {
    modifier.$set[behavior.options.removedAtFieldName] = new Date();
  }
  // Remove a document.
  const result = await Collection.updateAsync(selector, modifier);

  // Trigger after events.
  await triggerAfterSoftRemove(doc, trusted, dispatchTriggerAsync);

  return result;
};

export default documentSoftRemoveAsync;
