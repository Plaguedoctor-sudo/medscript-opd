import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { toast } from '@/components/ui/toast';

describe('Prescription Print Suppression & Notification Zeroization', () => {
  it('toast manager provides a dismissAll method', () => {
    expect(typeof toast.dismissAll).toBe('function');
  });

  it('globals.css includes exhaustive print suppression selectors for portals and toasts', () => {
    const cssPath = path.resolve(process.cwd(), 'src/app/globals.css');
    const cssContent = fs.readFileSync(cssPath, 'utf8');

    expect(cssContent).toContain('[data-base-ui-portal]');
    expect(cssContent).toContain('[data-slot^="toast"]');
    expect(cssContent).toContain('[role="region"][aria-label="Notifications"]');
    expect(cssContent).toContain('display: none !important');
    expect(cssContent).toContain('visibility: hidden !important');
  });

  it('preview.tsx includes print suppression styles and dismissAll triggers', () => {
    const previewPath = path.resolve(process.cwd(), 'src/app/prescription/[id]/preview.tsx');
    const previewContent = fs.readFileSync(previewPath, 'utf8');

    expect(previewContent).toContain('toast.dismissAll?.()');
    expect(previewContent).toContain("addEventListener('beforeprint'");
    expect(previewContent).toContain('[data-base-ui-portal]');
    expect(previewContent).toContain('[data-slot^="toast"]');
  });

  it('form.tsx uses synchronized action tracking for Save & Print to omit saved notification', () => {
    const formPath = path.resolve(process.cwd(), 'src/app/prescription/new/form.tsx');
    const formContent = fs.readFileSync(formPath, 'utf8');

    expect(formContent).toContain('saveActionRef');
    expect(formContent).toContain("data-action=\"print\"");
    expect(formContent).toContain("activeAction !== 'print'");
    expect(formContent).toContain("activeAction === 'print'");
  });
});
