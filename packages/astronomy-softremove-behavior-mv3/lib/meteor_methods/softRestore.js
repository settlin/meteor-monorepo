import { check, Match } from "meteor/check";
import classSoftRestore from "../utils/classSoftRestore";

const softRestore = function(args) {
  check(args, Match.Any);

  // The arguments come from the client, so they are never trusted.
  return classSoftRestore({ ...args, trusted: false });
};

export default softRestore;
