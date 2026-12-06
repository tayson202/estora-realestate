import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('ESTORA Frontend Security & Blueprint Audit', () => {
  it('enforces enterprise HTTP security headers in next.config.ts', () => {
    const config = fs.readFileSync(path.resolve(process.cwd(), 'next.config.ts'), 'utf8');
    expect(config).toContain('poweredByHeader: false');
    expect(config).toContain('X-Frame-Options');
    expect(config).toContain('X-Content-Type-Options');
    expect(config).toContain('Strict-Transport-Security');
    expect(config).toContain('Content-Security-Policy');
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
