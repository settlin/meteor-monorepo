import { dispatchTrigger } from "./dispatchTrigger";

// Trigger the "afterSoftRemove" event handlers. With the async dispatcher, the
// returned promise has to be awaited.
const triggerAfterSoftRemove = function(doc, trusted, dispatch = dispatchTrigger) {
  return dispatch(doc, "afterSoftRemove", {
    propagates: true,
    trusted: trusted
  });
};

export default triggerAfterSoftRemove;
