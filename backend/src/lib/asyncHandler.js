// Express 4 does not catch errors thrown inside async route functions.
// Wrapping a route with this sends those errors to the error handler in app.js.
export default function asyncHandler(fn) {
  return function (req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
