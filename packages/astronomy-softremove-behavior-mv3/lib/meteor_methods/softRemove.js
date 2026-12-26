import { check, Match } from "meteor/check";
import classSoftRemove from "../utils/classSoftRemove";

const softRemove = function(args) {
  check(args, Match.Any);

  // The arguments come from the client, so they are never trusted.
  return classSoftRemove({ ...args, trusted: false });
};

export default softRemove;
