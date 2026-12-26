import { Meteor } from "meteor/meteor";
import { check, Match } from "meteor/check";
import classSoftRemove from "../utils/classSoftRemove";
import classSoftRemoveAsync from "../utils/classSoftRemoveAsync";

// Not an async function: Meteor only rolls back the writes a client stub makes
// before it returns, so the simulation has to write synchronously.
const softRemoveAsync = function(args) {
  check(args, Match.Any);

  // The arguments come from the client, so they are never trusted.
  const untrusted = { ...args, trusted: false };

  if (Meteor.isClient) {
    return classSoftRemove(untrusted);
  }

  return classSoftRemoveAsync(untrusted);
};

export default softRemoveAsync;
