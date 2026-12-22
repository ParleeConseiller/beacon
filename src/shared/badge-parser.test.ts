import { describe, expect, it } from 'vitest';
import { parseBadgeCount } from './badge-parser';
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
