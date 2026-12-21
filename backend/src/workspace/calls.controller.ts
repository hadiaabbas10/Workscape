import { Controller, Get, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../identity/session";

@Controller("calls")
@UseGuards(AuthGuard)
export class CallsController {
  @Get("config")
  configuration() {
    const servers: {
      urls: string[];
      username?: string;
      credential?: string;
    }[] = [];
    const parse = (value: string | undefined, scheme: RegExp) =>
      (value ?? "")
        .split(",")
        .map((url) => url.trim())
        .filter((url) => scheme.test(url));
    const stun = parse(process.env.RTC_STUN_URLS, /^stuns?:/);
    const turn = parse(process.env.RTC_TURN_URLS, /^turns?:/);
    if (stun.length) servers.push({ urls: stun });
    if (
      turn.length &&
      process.env.RTC_TURN_USERNAME &&
      process.env.RTC_TURN_PASSWORD
    )
      servers.push({
        urls: turn,
        username: process.env.RTC_TURN_USERNAME,
        credential: process.env.RTC_TURN_PASSWORD,
      });
    return { iceServers: servers };
  }
}
