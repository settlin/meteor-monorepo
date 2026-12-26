// Astronomy does not export its trigger dispatchers from the main module. They
// throw the "prevented" error when a cancelable event was refused, and the
// async one waits for each handler that returns a promise.
export {
  dispatchTrigger,
  dispatchTriggerAsync
} from "meteor/settlin:astronomy/lib/modules/events/utils/dispatch_trigger.js";
