import { NextResponse, type NextRequest } from "next/server";

/**
 * Optional site password (HTTP basic auth) for keeping the web app private before launch.
 *
 * On only when both SITE_AUTH_USER and SITE_AUTH_PASSWORD are set; otherwise every request passes
 * through, so development and the public launch need no code change.
 *
 * It covers /api/v1 too: the browser repeats the credentials on every same-origin request, and the
 * backend reads only `Bearer` authorization (it uses its own session cookie), so sign-in still works.
 */
export async function middleware(request: NextRequest) {
  const user = process.env.SITE_AUTH_USER;
  const password = process.env.SITE_AUTH_PASSWORD;
  if (!user || !password) return NextResponse.next();

  const header = request.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    let decoded = "";
    try {
      decoded = new TextDecoder().decode(Uint8Array.from(atob(header.slice(6)), (c) => c.charCodeAt(0)));
    } catch {
      decoded = "";
    }
    const colon = decoded.indexOf(":");
    if (colon >= 0) {
      // Compare digests, both halves always, so timing reveals nothing.
      const [userOk, passwordOk] = await Promise.all([
        sameText(decoded.slice(0, colon), user),
        sameText(decoded.slice(colon + 1), password),
      ]);
      if (userOk && passwordOk) return NextResponse.next();
    }
  }
  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Hoc cung", charset="UTF-8"' },
  });
}

async function sameText(a: string, b: string): Promise<boolean> {
  const digest = async (s: string) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export const config = {
  // Everything except Next's own static files.
  matcher: ["/((?!_next/static|_next/image).*)"],
};
