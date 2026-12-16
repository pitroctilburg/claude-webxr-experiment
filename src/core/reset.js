// Reset hooks: what happens when the world starts over.

// ---------- Reset hooks: modules register what to do when the world starts over ----------
const resetHandlers = [];
const onReset = fn => resetHandlers.push(fn);
const resetWorld = () => resetHandlers.forEach(fn => fn());

export {
  onReset, resetWorld
};
