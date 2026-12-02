import { NextResponse } from "next/server";
import { AIError } from "./claude";
import { ExtractError } from "./extract";

export function errorResponse(err: unknown) {
  if (err instanceof AIError) return NextResponse.json({ error: err.message }, { status: err.status });
  if (err instanceof ExtractError) return NextResponse.json({ error: err.message }, { status: 400 });
  console.error(err);
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}

/** Strip anything executable from a model-written SVG. It is also rendered via <img>, which never runs scripts. */
export function sanitiseSvg(svg: string): string | null {
  const m = svg.match(/<svg[\s\S]*<\/svg>/i);
  if (!m) return null;
  let out = m[0]
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, "")
    .replace(/(href\s*=\s*["'])(?!#)[^"']*(["'])/gi, "$1#$2");
  if (!/xmlns=/.test(out)) out = out.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  return out;
}
