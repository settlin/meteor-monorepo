import { dispatchTrigger } from "./dispatchTrigger";

// Trigger the "beforeSoftRestore" event handlers. With the async dispatcher, the
// returned promise has to be awaited.
const triggerBeforeSoftRestore = function(doc, trusted, dispatch = dispatchTrigger) {
  return dispatch(doc, "beforeSoftRestore", {
      cancelable: true,
    propagates: true,
    trusted: trusted
  });
};

export default triggerBeforeSoftRestore;
