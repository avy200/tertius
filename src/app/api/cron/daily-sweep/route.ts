import { NextResponse } from "next/server";
import { sweepProposalTimers } from "@/lib/tertius/proposals";
import { runTertiusMatching } from "@/lib/tertius/runner";

export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (cronSecret && auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sweep = await sweepProposalTimers();
  let matching = null;
  if (process.env.ANTHROPIC_API_KEY || process.env.AI_GATEWAY_API_KEY) {
    matching = await runTertiusMatching({ trigger: "daily_cron", bypassDebounce: true });
  }

  return NextResponse.json({ ok: true, sweep, matching });
}
