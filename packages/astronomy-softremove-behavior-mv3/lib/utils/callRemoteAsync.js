import { Module } from "meteor/settlin:astronomy";
const callMeteorMethod = Module.modules.storage.utils.callMeteorMethod;

// Calls a Meteor method and resolves with the result from the server.
const callRemoteAsync = function(Class, methodName, args) {
  return new Promise((resolve, reject) => {
    callMeteorMethod(Class, methodName, [args], (error, result) =>
      error ? reject(error) : resolve(result)
    );
  });
};

export default callRemoteAsync;
