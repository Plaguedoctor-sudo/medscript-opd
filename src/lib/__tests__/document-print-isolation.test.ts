import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { extractHostStyles, printElement, printHtml } from '@/lib/print-service';
import { toast } from '@/components/ui/toast';

describe('Document Print Isolation & Background Screen Suppression Engine', () => {
  const originalDocument = globalThis.document;
  const originalWindow = globalThis.window;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    globalThis.document = originalDocument;
    globalThis.window = originalWindow;
  });

  it('globals.css provides complete isolation for certificates and indents', () => {
    const cssPath = path.resolve(process.cwd(), 'src/app/globals.css');
    const cssContent = fs.readFileSync(cssPath, 'utf8');

    // Must still satisfy existing prescription print suppression requirements
    expect(cssContent).toContain('[data-base-ui-portal]');
    expect(cssContent).toContain('[data-slot^="toast"]');
    expect(cssContent).toContain('[role="region"][aria-label="Notifications"]');
    expect(cssContent).toContain('display: none !important');
    expect(cssContent).toContain('visibility: hidden !important');

    // Must isolate certificate, requisition indent, and printable documents from background screen
    expect(cssContent).toContain('body:has(#certificate-print-area)');
    expect(cssContent).toContain('body:has(#requisition-print-area)');
    expect(cssContent).toContain('body:has([data-printable-document="true"])');

    // Must include the robust MedScript printing portal suppression rules
    expect(cssContent).toContain('body.medscript-printing-mode > *:not(#__medscript_print_portal)');
    expect(cssContent).toContain('#__medscript_print_portal');

    // Must unblock dialog portals that contain dialog content
    expect(cssContent).toContain('[data-base-ui-portal]:has([data-slot="dialog-content"])');

    // Must suppress modal overlays/backdrops so dark transparent rects are never printed
    expect(cssContent).toContain('[data-slot="dialog-overlay"]');
  });

  it('extractHostStyles gracefully handles server-side / missing document', () => {
    // When document is undefined (SSR)
    // @ts-expect-error Mocking SSR
    delete globalThis.document;

    const res = extractHostStyles();
    expect(res).toEqual({ links: [], inlineStyles: [] });
  });

  it('extractHostStyles extracts active stylesheets and inline style blocks when document exists', () => {
    const mockLinks = [{ getAttribute: () => '/_next/static/css/app.css', outerHTML: '<link rel="stylesheet" href="/_next/static/css/app.css">' }];
    const mockStyles = [{ textContent: '.bg-blue-600 { color: blue; }' }];

    globalThis.document = {
      querySelectorAll: ((selector: string) => {
        if (selector === 'link[rel="stylesheet"]') return mockLinks;
        if (selector === 'style') return mockStyles;
        return [];
      }) as unknown,
    } as unknown as Document;

    const { links, inlineStyles } = extractHostStyles();

    expect(links.some((l) => l.includes('app.css'))).toBe(true);
    expect(inlineStyles.some((s) => s.includes('.bg-blue-600'))).toBe(true);
  });

  it('printElement triggers toast dismissAll to clear notifications before printing', async () => {
    const dismissAllSpy = vi.spyOn(toast, 'dismissAll');
    const mockWinPrint = vi.fn();

    globalThis.window = {
      print: mockWinPrint,
    } as unknown as Window & typeof globalThis;

    globalThis.document = {
      getElementById: () => null,
      querySelectorAll: () => [] as unknown as NodeListOf<Element>,
    } as unknown as Document;

    await printElement('certificate-print-area');

    expect(dismissAllSpy).toHaveBeenCalled();
  });

  it('printElement safely falls back to native print when target element is absent', async () => {
    const mockWinPrint = vi.fn();
    const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    globalThis.window = {
      print: mockWinPrint,
    } as unknown as Window & typeof globalThis;

    globalThis.document = {
      getElementById: () => null,
      querySelectorAll: () => [] as unknown as NodeListOf<Element>,
    } as unknown as Document;

    const result = await printElement('missing-doc');

    expect(result).toBe(false);
    expect(mockWinPrint).toHaveBeenCalled();
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining("Target element 'missing-doc' not found")
    );

    consoleSpy.mockRestore();
  });

  it('printElement mounts top-level portal on body and engages medscript-printing-mode', async () => {
    const mockClone = {
      outerHTML: '<div id="certificate-print-area">CERT-2026-999</div>',
      querySelectorAll: () => [],
      classList: { remove: vi.fn() },
      style: {},
      cloneNode: function () { return this; },
    };

    const mockTarget = {
      cloneNode: () => mockClone,
    };

    const mockPortal = {
      id: '',
      className: '',
      setAttribute: vi.fn(),
      appendChild: vi.fn(),
      parentNode: null as unknown,
    };

    const classList = new Set<string>();
    const mockBody = {
      classList: {
        add: (cls: string) => classList.add(cls),
        remove: (cls: string) => classList.delete(cls),
        contains: (cls: string) => classList.has(cls),
      },
      appendChild: vi.fn((el) => { el.parentNode = mockBody; }),
      removeChild: vi.fn(),
    };

    globalThis.document = {
      getElementById: (id: string) => (id === 'certificate-print-area' ? mockTarget : null),
      querySelectorAll: () => [] as unknown as NodeListOf<Element>,
      createElement: (tag: string) => (tag === 'div' ? mockPortal : {}),
      body: mockBody,
      title: 'Original Title',
    } as unknown as Document;

    const winPrint = vi.fn();
    const addEventListener = vi.fn();

    globalThis.window = {
      print: winPrint,
      addEventListener,
    } as unknown as Window & typeof globalThis;

    const printed = await printElement('certificate-print-area', {
      title: 'Medical Certificate CERT-2026-999',
    });

    expect(printed).toBe(true);
    expect(mockBody.appendChild).toHaveBeenCalled();
    expect(mockPortal.id).toBe('__medscript_print_portal');
    expect(classList.has('medscript-printing-mode')).toBe(true);
    expect(winPrint).toHaveBeenCalled();
  });

  it('ClinicalPrintStudio component file exists and exports proper component', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/print/ClinicalPrintStudio.tsx');
    expect(fs.existsSync(filePath)).toBe(true);

    const content = fs.readFileSync(filePath, 'utf8');
    expect(content).toContain('export function ClinicalPrintStudio');
    expect(content).toContain('clinical-print-studio-paper');
    expect(content).toContain('Print Document');
  });

  it('Standalone print page exists for isolated URL printing without background screen', () => {
    const filePath = path.resolve(process.cwd(), 'src/app/print/page.tsx');
    expect(fs.existsSync(filePath)).toBe(true);

    const content = fs.readFileSync(filePath, 'utf8');
    expect(content).toContain('export default function StandalonePrintPage');
    expect(content).toContain('standalone-print-document');
  });

  it('MedicalCertificateModal embeds isolated print hook, print container, and Print Studio', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/MedicalCertificateModal.tsx');
    const content = fs.readFileSync(filePath, 'utf8');

    expect(content).toContain("import { printElement, usePrintShortcut } from '@/lib/print-service';");
    expect(content).toContain("import { ClinicalPrintStudio } from '@/components/print/ClinicalPrintStudio';");
    expect(content).toContain("printElement('certificate-print-area'");
    expect(content).toContain('usePrintShortcut(handlePrint');
    expect(content).toContain('id="certificate-print-area"');
    expect(content).toContain('data-printable-document="true"');
    expect(content).toContain('Print Studio');
  });

  it('OfficialRequisitionDocumentModal embeds isolated print hook, indent container, and Print Studio', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/requisition/OfficialRequisitionDocumentModal.tsx');
    const content = fs.readFileSync(filePath, 'utf8');

    expect(content).toContain("import { printElement, usePrintShortcut } from '@/lib/print-service';");
    expect(content).toContain("import { ClinicalPrintStudio } from '@/components/print/ClinicalPrintStudio';");
    expect(content).toContain("printElement('requisition-print-area'");
    expect(content).toContain('usePrintShortcut(handlePrint');
    expect(content).toContain('id="requisition-print-area"');
    expect(content).toContain('data-printable-document="true"');
    expect(content).toContain('Print Studio');
  });

  it('OfficialDaybookPrintModal embeds isolated print hook and marks daybook container', () => {
    const filePath = path.resolve(process.cwd(), 'src/components/daybook/OfficialDaybookPrintModal.tsx');
    const content = fs.readFileSync(filePath, 'utf8');

    expect(content).toContain("import { printElement, usePrintShortcut } from '@/lib/print-service';");
    expect(content).toContain("printElement('daybook-print-area'");
    expect(content).toContain('usePrintShortcut(handlePrint');
    expect(content).toContain('id="daybook-print-area"');
    expect(content).toContain('data-printable-document="true"');
  });
});
