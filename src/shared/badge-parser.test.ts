import { describe, expect, it } from 'vitest';
import { parseBadgeCount, readUnreadCount } from './badge-parser';
import { getTabServicePartition } from './session-partition';

describe('parseBadgeCount', () => {
  it.each([
    ['(3) WhatsApp', 3],
    ['(128) Inbox', 128],
    ['WhatsApp', 0],
    ['Chat (3)', 0],
    ['', 0],
  ])('%j -> %i', (title, expected) => {
    expect(parseBadgeCount(title)).toBe(expected);
  });

  it('honours a custom pattern', () => {
    expect(parseBadgeCount('Inbox (7) - Gmail', '\\((\\d+)\\)')).toBe(7);
  });

  it('returns 0 when the pattern captures nothing numeric', () => {
    expect(parseBadgeCount('Slack', 'Slack')).toBe(0);
    expect(parseBadgeCount('* Slack', '^(\\*)')).toBe(0);
  });
});

describe('readUnreadCount', () => {
  const gmail = (hash: string): string => `https://mail.google.com/mail/u/0/${hash}`;

  it.each([
    ['Inbox (3) - me@x.test - Gmail', '#inbox', 3],
    ['Recibidos (1.234) - me@x.test - Gmail', '#inbox', 1234],
    ['Inbox (1,234) - me@x.test - Gmail', '', 1234],
    ['Inbox (3) - me@x.test - Gmail', '#inbox/p2', 3],
    ['Inbox (3) - me@x.test - Gmail', '#inbox?compose=new', 3],
    ['Inbox - me@x.test - Gmail', '#inbox', 0],
    ['Meeting (5) - me@x.test - Gmail', '#inbox/FMfcgzQabc', undefined],
    ['Spam (12) - me@x.test - Gmail', '#spam', undefined],
    ['Gmail', '#inbox', undefined],
  ])('Gmail: %j at %j -> %j', (title, hash, expected) => {
    expect(readUnreadCount(title, gmail(hash))).toBe(expected);
  });

  it('reads other pages, and services with their own pattern, by title alone', () => {
    expect(readUnreadCount('(3) WhatsApp', 'https://web.whatsapp.com/')).toBe(3);
    expect(readUnreadCount('Sign in (3) - Google', 'https://accounts.google.com/')).toBe(0);
    expect(readUnreadCount('[4] x', gmail('#spam'), '^\\[(\\d+)')).toBe(4);
    expect(readUnreadCount('(2) x', '')).toBe(2);
  });
});

describe('getTabServicePartition', () => {
  it('is persistent and distinct per tab and per service', () => {
    const partitions = [
      getTabServicePartition('t1', 'gmail'),
      getTabServicePartition('t2', 'gmail'),
      getTabServicePartition('t1', 'slack'),
    ];
    expect(partitions[0]).toBe('persist:tab-t1-service-gmail');
    expect(new Set(partitions).size).toBe(3);
  });
});
