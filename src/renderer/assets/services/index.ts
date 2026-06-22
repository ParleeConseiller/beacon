import whatsapp from './whatsapp.svg';
import telegram from './telegram.svg';
import gmail from './gmail.svg';
import googleMessages from './google-messages.svg';
import messenger from './messenger.svg';
import googleCalendar from './google-calendar.svg';
import chatgpt from './chatgpt.svg';
import slack from './slack.svg';
import discord from './discord.svg';
import signal from './signal.svg';
import instagram from './instagram.svg';
import x from './x.svg';
import linkedin from './linkedin.svg';
import outlook from './outlook.svg';
import teams from './teams.svg';

/** Maps a ServiceConfig.icon id to its bundled SVG asset URL. */
export const SERVICE_ICONS: Record<string, string> = {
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
