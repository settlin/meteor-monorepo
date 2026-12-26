import { dispatchTrigger } from "./dispatchTrigger";

// Trigger the "afterSoftRestore" event handlers. With the async dispatcher, the
// returned promise has to be awaited.
const triggerAfterSoftRestore = function(doc, trusted, dispatch = dispatchTrigger) {
  return dispatch(doc, "afterSoftRestore", {
    propagates: true,
    trusted: trusted
  });
};

export default triggerAfterSoftRestore;
