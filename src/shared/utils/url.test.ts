import { describe, expect, it } from 'vitest';
import {
  extractDomain,
  getInitials,
  isValidHttpUrl,
  normalizeUrl,
} from './url';

describe('normalizeUrl', () => {
  it('adds https for public hosts', () => {
    expect(normalizeUrl('github.com')).toBe('https://github.com');
  });

  it('adds http for local hosts and IPs', () => {
    expect(normalizeUrl('localhost:3000')).toBe('http://localhost:3000');
    expect(normalizeUrl('192.168.1.5:8080')).toBe('http://192.168.1.5:8080');
  });

  it('keeps explicit schemes intact', () => {
    expect(normalizeUrl('javascript:alert(1)')).toBe('javascript:alert(1)');
    expect(normalizeUrl('https://example.com/a')).toBe(
      'https://example.com/a'
    );
  });
});

describe('isValidHttpUrl', () => {
  it('accepts http and https URLs', () => {
    expect(isValidHttpUrl('https://github.com')).toBe(true);
    expect(isValidHttpUrl('http://localhost:5173/app')).toBe(true);
  });

  it('rejects non-http protocols and meaningless hosts', () => {
    expect(isValidHttpUrl('ftp://example.com')).toBe(false);
    expect(isValidHttpUrl('https://abc')).toBe(false);
    expect(isValidHttpUrl('javascript:alert(1)')).toBe(false);
  });
});

describe('extractDomain', () => {
  it('hides www and keeps port', () => {
    expect(extractDomain('https://www.github.com/openai')).toBe('github.com');
    expect(extractDomain('http://localhost:3000')).toBe('localhost:3000');
  });
});

describe('getInitials', () => {
  it('builds latin and Persian initials', () => {
    expect(getInitials('GitHub')).toBe('GI');
    expect(getInitials('سلام دنیا')).toBe('س د');
    expect(getInitials('')).toBe('?');
  });
});
