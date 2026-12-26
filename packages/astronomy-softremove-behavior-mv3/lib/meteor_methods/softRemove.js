import { Meteor } from "meteor/meteor";
import { check, Match } from "meteor/check";
import classSoftRemove from "../utils/classSoftRemove";
import classSoftRemoveAsync from "../utils/classSoftRemoveAsync";

const softRemove = function(args) {
  check(args, Match.Any);

  // The arguments come from the client, so they are never trusted.
  const untrusted = { ...args, trusted: false };

  // A Meteor 3 server has no sync collection calls. The sync version would
  // throw inside the async "forEach" of the cursor and crash the process.
  if (Meteor.isServer && Meteor.isFibersDisabled) {
    return classSoftRemoveAsync(untrusted);
  }

  return classSoftRemove(untrusted);
};

export default softRemove;
