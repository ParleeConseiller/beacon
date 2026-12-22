import { describe, expect, it } from 'vitest';
import { decideWindowOpen, isSameService } from './link-policy';

describe('isSameService', () => {
  it.each([
    ['https://discord.com/x', 'https://discord.com/app', true],
    ['https://www.messenger.com/groupcall', 'https://www.messenger.com', true],
    ['https://meet.google.com/abc', 'https://calendar.google.com', true],
    ['https://teams.live.com/', 'https://teams.microsoft.com', true],
    ['https://chatgpt.com/', 'https://chat.openai.com', true],
    ['https://evil-discord.com/', 'https://discord.com/app', false],
    ['https://discord.com.evil.net/', 'https://discord.com/app', false],
    ['https://a.co.uk/', 'https://b.co.uk/', false],
    ['http://discord.com/', 'https://discord.com/app', false],
    ['http://localhost:3000/a', 'http://localhost:3000', true],
    ['not a url', 'https://discord.com', false],
  ])('%s vs %s -> %s', (a, b, expected) => {
    expect(isSameService(a, b)).toBe(expected);
  });
});

describe('decideWindowOpen', () => {
  const open = (url: string, disposition = 'foreground-tab') =>
    decideWindowOpen({ url, disposition, serviceUrl: 'https://web.whatsapp.com' });

  it.each([
    ['https://example.com/article', 'external'],
    ['mailto:someone@example.com', 'external'],
    ['tel:+525555555555', 'external'],
    ['https://web.whatsapp.com/call', 'popup'],
    ['https://accounts.google.com/o/oauth2', 'popup'],
    ['about:blank', 'popup'],
    ['blob:https://web.whatsapp.com/1234', 'popup'],
    ['blob:https://evil.example/1234', 'block'],
    ['file:///C:/Windows/System32/calc.exe', 'block'],
    ['javascript:alert(1)', 'block'],
    ['ms-msdt:/id', 'block'],
    ['nonsense', 'block'],
  ])('link to %s -> %s', (url, expected) => {
    expect(open(url)).toBe(expected);
  });

  it('keeps sized popups in Beacon but still blocks unsafe schemes', () => {
    expect(open('https://sso.example.com/login', 'new-window')).toBe('popup');
    expect(open('file:///C:/x', 'new-window')).toBe('block');
  });
});
