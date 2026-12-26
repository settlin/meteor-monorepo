import { Meteor } from "meteor/meteor";
import { check, Match } from "meteor/check";
import classSoftRestore from "../utils/classSoftRestore";
import classSoftRestoreAsync from "../utils/classSoftRestoreAsync";

// Not an async function: Meteor only rolls back the writes a client stub makes
// before it returns, so the simulation has to write synchronously.
const softRestoreAsync = function(args) {
  check(args, Match.Any);

  // The arguments come from the client, so they are never trusted.
  const untrusted = { ...args, trusted: false };

  if (Meteor.isClient) {
    return classSoftRestore(untrusted);
  }

  return classSoftRestoreAsync(untrusted);
};

export default softRestoreAsync;
