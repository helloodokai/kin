// What a space takes long to work out is worked out on a thread of its own (beside-work.js). kin's flock is drawn on the
// page's thread, and it stood still for as long as anything else was being done there.
"use strict";

const Beside = (() => {
  let work = null, asks = 0;
  const waiting = new Map();
  function over(why) {
    if (work) work.terminate();
    const left = [...waiting.values()]; work = null; waiting.clear();
    for (const { no } of left) no(new Error(why));
  }
  function begin() {
    work = new Worker("beside-work.js");
    work.onmessage = ({ data: { n, out, wrong } }) => { const { ok, no } = waiting.get(n); waiting.delete(n); if (wrong === undefined) ok(out); else no(new Error(wrong)); };
    work.onerror = (e) => over(e.message || "it could not be worked out");
  }
  // what: one of WORK in beside-work.js. What it is given is copied, but a picture, which is handed over; so is all that comes back
  const ask = (what, given) => new Promise((ok, no) => { if (!work) begin(); waiting.set(++asks, { ok, no }); work.postMessage({ n: asks, what, given }, given instanceof ImageBitmap ? [given] : []); });
  // the space it was for is gone, and all it was working on with it
  return { ask, leave: () => over("it is not wanted any more") };
})();
