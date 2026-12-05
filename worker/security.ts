const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

/** Browser writes must come from the exact origin serving this Worker. */
export function isSameOriginWrite(request: Request): boolean {
  if (safeMethods.has(request.method.toUpperCase())) return true;

  const targetOrigin = new URL(request.url).origin;
  const origin = request.headers.get("Origin");
  if (origin !== null) return origin === targetOrigin;

  const referer = request.headers.get("Referer");
  if (!referer) return false;
  try {
    return new URL(referer).origin === targetOrigin;
  } catch {
    return false;
  }
}

export function isJsonWrite(request: Request): boolean {
  if (safeMethods.has(request.method.toUpperCase())) return true;
  return /^application\/json(?:\s*;|$)/i.test(request.headers.get("Content-Type") ?? "");
}
