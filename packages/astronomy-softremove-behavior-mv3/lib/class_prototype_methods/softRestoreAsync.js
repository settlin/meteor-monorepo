import { Module } from "meteor/settlin:astronomy";
import documentSoftRestoreAsync from "../utils/documentSoftRestoreAsync";
import callRemoteAsync from "../utils/callRemoteAsync";
const isRemote = Module.modules.storage.utils.isRemote;

const softRestoreAsync = async function(args = {}) {
  const doc = this;
  const Class = doc.constructor;
  const { simulation = true } = args;

  // If we are dealing with a remote collection and we are not on the server.
  if (isRemote(Class)) {
    return callRemoteAsync(Class, "/Astronomy/softRestoreAsync", {
      className: Class.getName(),
      selector: {
        _id: doc._id
      },
      simulation
    });
  }

  // We are on the server or the collection is local.
  return documentSoftRestoreAsync({
    doc,
    simulation,
    trusted: true
  });
};

export default softRestoreAsync;
