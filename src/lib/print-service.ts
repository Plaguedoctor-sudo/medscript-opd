'use client';

import { toast } from '@/components/ui/toast';
import { useEffect } from 'react';

export interface PrintOptions {
  title?: string;
  pageSize?: 'A4' | 'A5' | 'letter';
  orientation?: 'portrait' | 'landscape';
  margin?: string;
  bodyClass?: string;
  extraCss?: string;
  onBeforePrint?: () => void;
  onAfterPrint?: () => void;
}

/**
 * Extracts all active stylesheet links and inline style blocks from the host document.
 */
export function extractHostStyles(): { links: string[]; inlineStyles: string[] } {
  if (typeof document === 'undefined') {
    return { links: [], inlineStyles: [] };
  }

  const links: string[] = [];
  const inlineStyles: string[] = [];

  const linkElements = document.querySelectorAll('link[rel="stylesheet"]');
  linkElements.forEach((link) => {
    const href = link.getAttribute('href');
    if (href) {
      links.push(link.outerHTML);
    }
  });

  const styleElements = document.querySelectorAll('style');
  styleElements.forEach((style) => {
    if (style.textContent) {
      inlineStyles.push(style.textContent);
    }
  });

  return { links, inlineStyles };
}

/**
 * Institutional-grade clinical document print engine.
 * Mounts a sterile clone into a top-level root portal (`#__medscript_print_portal`)
 * while activating `body.medscript-printing-mode`.
 *
 * This completely isolates the print output from the entire application layout:
 * - The entire background application tree (`body > div`) is 100% suppressed with `display: none !important`.
 * - Navigation bars, sidebars, patient summary cards, backdrops, and other modals are eliminated.
 * - Only the certificate, indent, or medical record is printed.
 */
export async function printElement(
  elementOrId: string | HTMLElement,
  options: PrintOptions = {}
): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  // Dismiss any onscreen notifications (toasts, snackbars)
  toast.dismissAll?.();
  options.onBeforePrint?.();

  // Locate the target element
  const targetEl =
    typeof elementOrId === 'string'
      ? document.getElementById(elementOrId)
      : elementOrId;

  if (!targetEl) {
    console.warn(`[printElement] Target element '${elementOrId}' not found. Falling back to native print.`);
    window.print();
    return false;
  }

  // Remove any stale print portal and dynamic @page stylesheet
  const existingPortal = document.getElementById('__medscript_print_portal');
  if (existingPortal && existingPortal.parentNode) {
    existingPortal.parentNode.removeChild(existingPortal);
  }
  const existingPageStyle = document.getElementById('__medscript_print_page_style');
  if (existingPageStyle && existingPageStyle.parentNode) {
    existingPageStyle.parentNode.removeChild(existingPageStyle);
  }

  // Inject dynamic @page size/margin overrides when requested (guarded for minimal test DOM mocks)
  let dynamicPageStyle: HTMLStyleElement | null = null;
  if (
    document.head &&
    typeof document.head.appendChild === 'function' &&
    (options.pageSize || options.orientation || options.margin || options.extraCss)
  ) {
    const styleEl = document.createElement('style') as HTMLStyleElement;
    if (styleEl && typeof styleEl === 'object') {
      styleEl.id = '__medscript_print_page_style';
      const pageDeclarations: string[] = [];
      if (options.pageSize || options.orientation) {
        pageDeclarations.push(`size: ${options.pageSize || 'A4'} ${options.orientation || 'portrait'};`);
      }
      if (options.margin) {
        pageDeclarations.push(`margin: ${options.margin};`);
      }
      styleEl.textContent = `@media print { ${
        pageDeclarations.length > 0 ? `@page { ${pageDeclarations.join(' ')} }` : ''
      } ${options.extraCss || ''} }`;
      document.head.appendChild(styleEl);
      dynamicPageStyle = styleEl;
    }
  }

  // Create deep clone of target element
  const clone = targetEl.cloneNode(true) as HTMLElement;

  // Strip buttons and print-hidden elements from print clone
  clone.querySelectorAll('.print-hidden, .print\\:hidden, button, [role="button"]').forEach((el) => {
    el.remove();
  });

  // Ensure clone styling is suitable for letterhead print
  clone.classList.remove('max-h-[92vh]', 'max-h-[90vh]', 'overflow-y-auto', 'overflow-hidden', 'hidden');
  clone.style.display = 'block';
  clone.style.boxShadow = 'none';
  clone.style.border = 'none';

  // Create isolated portal attached directly to body
  const portal = document.createElement('div');
  portal.id = '__medscript_print_portal';
  portal.className = `medscript-print-active-portal ${options.bodyClass || ''}`;
  portal.setAttribute('data-printable-portal', 'true');
  portal.appendChild(clone);

  // Set document title temporarily for clean print/PDF naming
  const originalTitle = document.title;
  if (options.title) {
    document.title = options.title;
  }

  document.body.appendChild(portal);
  document.body.classList.add('medscript-printing-mode');

  // Cleanup handler
  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;

    document.body.classList.remove('medscript-printing-mode');
    if (portal.parentNode) {
      portal.parentNode.removeChild(portal);
    }
    if (dynamicPageStyle && dynamicPageStyle.parentNode) {
      dynamicPageStyle.parentNode.removeChild(dynamicPageStyle);
    }
    document.title = originalTitle;
    options.onAfterPrint?.();
  };

  window.addEventListener('afterprint', cleanup, { once: true });

  // Trigger print directly
  window.print();

  // Fallback cleanup in case afterprint does not fire
  setTimeout(cleanup, 2500);

  return true;
}

/**
 * Prints raw HTML using the portal print engine.
 */
export async function printHtml(html: string, options: PrintOptions = {}): Promise<boolean> {
  if (typeof document === 'undefined') return false;

  const tempContainer = document.createElement('div');
  tempContainer.innerHTML = html;
  tempContainer.style.display = 'none';
  document.body.appendChild(tempContainer);

  const result = await printElement(tempContainer, options);
  if (tempContainer.parentNode) {
    tempContainer.parentNode.removeChild(tempContainer);
  }
  return result;
}

/**
 * React hook to intercept keyboard Ctrl+P / Cmd+P while a printable modal or view is active.
 * Routes the print action directly to the isolated print engine, suppressing accidental
 * background page printing.
 */
export function usePrintShortcut(onPrint: () => void, isEnabled: boolean = true) {
  useEffect(() => {
    if (!isEnabled || typeof window === 'undefined') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        e.stopPropagation();
        onPrint();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onPrint, isEnabled]);
}
