
export const opKey = (op) => (op.targetId ? `del:${op.targetId}` : `ins:${op.id}`);

export const isValidOp = (op) =>
  Boolean(op && typeof op === "object" && (op.id || op.targetId)); // adjust to your op shape
