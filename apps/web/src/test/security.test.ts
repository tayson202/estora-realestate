import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { resolveApiUrl } from '@/lib/api';

describe('ESTORA Frontend Security & Blueprint Audit', () => {
  const originalWindow = globalThis.window;
  const originalApiUrl = process.env.API_URL;

  afterEach(() => {
    if (originalApiUrl === undefined) {
      delete process.env.API_URL;
    } else {
      process.env.API_URL = originalApiUrl;
    }
    if (originalWindow !== undefined) {
      globalThis.window = originalWindow;
    }
  });

  it('enforces enterprise HTTP security headers in next.config.ts', () => {
    const config = fs.readFileSync(path.resolve(process.cwd(), 'next.config.ts'), 'utf8');
    expect(config).toContain('poweredByHeader: false');
    expect(config).toContain('X-Frame-Options');
    expect(config).toContain('X-Content-Type-Options');
    expect(config).toContain('Strict-Transport-Security');
    expect(config).toContain('Content-Security-Policy');
  });

  it('uses same-origin /api/v1 in browser and Vercel API_URL binding on server runtime', () => {
    expect(resolveApiUrl('/properties?page=1')).toBe('/api/v1/properties?page=1');

    // Simulate server function runtime with injected Vercel Services API_URL binding
    // @ts-expect-error -- simulate Node/server runtime without DOM window
    delete globalThis.window;
    process.env.API_URL = 'https://api-internal.vercel.internal';
    expect(resolveApiUrl('/properties?page=1')).toBe(
      'https://api-internal.vercel.internal/api/v1/properties?page=1',
    );
  });

  it('never stores passwords in client auth state or exposes server secrets in frontend', () => {
    const stores = fs.readFileSync(path.resolve(process.cwd(), 'src/lib/stores.ts'), 'utf8');
    expect(stores).not.toContain('passwordHash');
    expect(stores).not.toContain('JWT_SECRET');
    expect(stores).not.toContain('OPENAI_API_KEY');
  });

  it('renders modals via React createPortal to avoid stacking context clipping', () => {
    const ds = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ui/DesignSystem.tsx'),
      'utf8',
    );
    expect(ds).toContain('createPortal');
    expect(ds).toContain('aria-modal="true"');
  });
});
