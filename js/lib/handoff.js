let pending = null;

export function setHandoff(payload) {
  pending = payload;
}

export function takeHandoff() {
  const value = pending;
  pending = null;
  return value;
}
