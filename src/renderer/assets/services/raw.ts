import whatsapp from './whatsapp.svg?raw';
import telegram from './telegram.svg?raw';
import gmail from './gmail.svg?raw';
import googleMessages from './google-messages.svg?raw';
import messenger from './messenger.svg?raw';
import googleCalendar from './google-calendar.svg?raw';
import chatgpt from './chatgpt.svg?raw';
import slack from './slack.svg?raw';
import discord from './discord.svg?raw';
import signal from './signal.svg?raw';
import instagram from './instagram.svg?raw';
import x from './x.svg?raw';
import linkedin from './linkedin.svg?raw';
import outlook from './outlook.svg?raw';
import teams from './teams.svg?raw';

/** Raw SVG markup (not a URL) for each service icon, rendered inline via ServiceIcon.tsx so the
 *  `var(--service-icon-border/internal, currentColor)` references inside each file can actually
 *  pick up CSS set on the host page — an <img src> can't reach inside an isolated SVG document. */
export const SERVICE_ICONS_RAW: Record<string, string> = {
  whatsapp,
  telegram,
  gmail,
  'google-messages': googleMessages,
  messenger,
  'google-calendar': googleCalendar,
  chatgpt,
  slack,
  discord,
  signal,
  instagram,
  x,
  linkedin,
  outlook,
  teams,
};
