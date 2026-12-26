import { Meteor } from "meteor/meteor";
import { check, Match } from "meteor/check";
import classSoftRestore from "../utils/classSoftRestore";
import classSoftRestoreAsync from "../utils/classSoftRestoreAsync";

const softRestore = function(args) {
  check(args, Match.Any);

  // The arguments come from the client, so they are never trusted.
  const untrusted = { ...args, trusted: false };

  // A Meteor 3 server has no sync collection calls. The sync version would
  // throw inside the async "forEach" of the cursor and crash the process.
  if (Meteor.isServer && Meteor.isFibersDisabled) {
    return classSoftRestoreAsync(untrusted);
  }

  return classSoftRestore(untrusted);
};

export default softRestore;
