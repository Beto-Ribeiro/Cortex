import '@testing-library/jest-dom';
import { beforeEach, vi } from 'vitest';

vi.mock('@stylexjs/stylex', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@stylexjs/stylex')>();
  return {
    ...actual,
    create: <T extends Record<string, unknown>>(styles: T): T => styles,
  };
});

Object.defineProperty(window, 'scrollTo', {
  value: () => {},
  writable: true,
});

beforeEach(() => {
  localStorage.clear();
});
