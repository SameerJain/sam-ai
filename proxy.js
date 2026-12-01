import { NextResponse } from "next/server";
import { SITE_HOST } from "./lib/site";

// Failsafe: any *.vercel.app host that isn't the real site (deployment URLs,
// preview builds, stale tabs, back button) gets bounced to the real one, since
// previews have no env vars and chat silently breaks there.
export default function proxy(req) {
  const host = req.headers.get("host") ?? "";
  if (host === SITE_HOST || !host.endsWith(".vercel.app")) return;
  return NextResponse.redirect(
    new URL(`${req.nextUrl.pathname}${req.nextUrl.search}`, `https://${SITE_HOST}`),
    308
  );
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|pfp.jpg).*)"],
};
