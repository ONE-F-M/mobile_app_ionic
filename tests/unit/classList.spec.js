import { describe, expect, it } from 'vitest';

import { classList } from '@/utils/classList';

describe('classList', () => {
  it('joins truthy class names and skips falsy ones', () => {
    expect(classList('a', false, 'b')).toBe('a b');
  });

  it('returns an empty string when called with no arguments', () => {
    expect(classList()).toBe('');
  });
});
