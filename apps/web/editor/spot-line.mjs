// Where something was painted, in one line (editor/spots.mjs says what it means). On its own because the
// wording, and so this, also reaches the browser, where that file's node imports can't go.
export const SPOT = /^(before|after|instead) (\d{1,2}) ([a-z][\w-]{0,40}) ([\w.-]{1,160})$/;

export const readSpot = (text) => {
  const found = typeof text === "string" ? text.match(SPOT) : null;
  return found && { how: found[1], up: Number(found[2]), section: found[3], key: found[4] };
};
