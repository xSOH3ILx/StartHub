import { expect, it } from 'vitest';
import { getBundledBrand } from './favicon.service';

it('maps only exact known hosts to local artwork', () => {
  expect(getBundledBrand('https://www.GITHUB.com/org')).toBe('/brands/github.svg');
  expect(getBundledBrand('https://github.com.example.org')).toBeNull();
  expect(getBundledBrand('https://example.org/github.com')).toBeNull();
  expect(getBundledBrand('')).toBeNull();
});
