import { RateLimiter } from "../../../lib/report";
import { handleLaunch } from "../../../launcher/handler";
import { dailyCapFrom } from "../../../launcher/service";

// Per server instance, like the other limits on the site: 10 questions a minute and 100 a day per visitor, and a
// daily ceiling on Jev calls (LAUNCHER_JEV_DAILY_CAP, default 2000).
const perMinute = new RateLimiter(10, 60 * 1000);
const perDay = new RateLimiter(100, 24 * 60 * 60 * 1000);
const jevCap = dailyCapFrom(process.env);

/** The launcher preview (src/launcher). Off, a 404, unless LAUNCHER_PREVIEW=1 is set in the server environment. */
export async function POST(request: Request) {
  return handleLaunch(request, { env: process.env, perMinute, perDay, jevCap });
}
