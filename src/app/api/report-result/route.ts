import { NextResponse } from "next/server";

// A platform token authenticates a player, not the result of a match.
// Legacy browser-origin reports must not create ranked results or XP.
// Signed server connectors continue to use their separate trusted routes.
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};
export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}
export async function POST(_request: Request) {
  // Preserve the legacy success response so a completed match can close.
  // No body, identity, score or outcome from this route is persisted.
  return NextResponse.json({ok:true,skipped:"unverified_result"}, {headers:CORS_HEADERS});
}
