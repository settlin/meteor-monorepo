import { dispatchTrigger } from "./dispatchTrigger";

// Trigger the "beforeSoftRemove" event handlers. With the async dispatcher, the
// returned promise has to be awaited.
const triggerBeforeSoftRemove = function(doc, trusted, dispatch = dispatchTrigger) {
  return dispatch(doc, "beforeSoftRemove", {
      cancelable: true,
    propagates: true,
    trusted: trusted
  });
};

export default triggerBeforeSoftRemove;
