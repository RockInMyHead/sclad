import { toast } from 'sonner';
import {
  getPrintFieldValue,
  resolvePrintTemplate,
  type PrintObjectData,
  type PrintTemplate,
} from '@/lib/printTemplates';
import { isBrowserUsbPrinterSupported, printBrowserUsbQrLabel, getBrowserUsbPrinterName } from '@/lib/browserUsbPrinter';
import { isBrowserSerialPrinterSupported, printSerialQrLabel, getBrowserSerialPrinterName } from '@/lib/browserSerialPrinter';
import {
  LOCAL_PRINTER_NAME_STORAGE_KEY,
  RAW_PRINTER_IP_STORAGE_KEY,
  RAW_PRINTER_PORT_STORAGE_KEY,
  printLocalPrinterImage,
  printRawNetworkTspl,
} from '@/lib/localPrinter';
import { buildTsplLabel } from '@/lib/tsplLabel';

export function downloadQrSvg(container: HTMLDivElement | null, fileBaseName: string) {
  const svg = container?.querySelector('svg');
  if (!svg) {
    toast.error('QR-код не готов к скачиванию');
    return;
  }

  const source = new XMLSerializer().serializeToString(svg);
  const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeQrFileName(fileBaseName)}.svg`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function printQrSvg(container: HTMLDivElement | null, title: string, value: string) {
  const qrMarkup = container?.innerHTML;
  if (!qrMarkup) {
    toast.error('QR-код не готов к печати');
    return;
  }

  const printWindow = window.open('', '_blank', 'width=720,height=900');
  if (!printWindow) {
    toast.error('Разрешите всплывающие окна для печати');
    return;
  }

  printWindow.document.write(`
    <!doctype html>
    <html lang="ru">
      <head>
        <meta charset="utf-8" />
        <title>Печать QR</title>
        <style>
          body {
            margin: 0;
            padding: 24px;
            font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
            color: #111827;
          }
          .sheet {
            max-width: 420px;
            margin: 0 auto;
            border: 1px solid #e5e7eb;
            border-radius: 12px;
            padding: 20px;
          }
          .title {
            font-size: 18px;
            margin: 0 0 12px;
            word-break: break-word;
          }
          .qr-wrap {
            display: flex;
            justify-content: center;
            margin-bottom: 16px;
          }
          .value {
            font-size: 13px;
            word-break: break-word;
            color: #374151;
          }
          @media print {
            body { padding: 0; }
            .sheet {
              border: none;
              border-radius: 0;
              max-width: none;
              margin: 0;
            }
          }
        </style>
      </head>
      <body>
        <div class="sheet">
          <h1 class="title">${escapeHtml(title)}</h1>
          <div class="qr-wrap">${qrMarkup}</div>
          <div class="value">${escapeHtml(value)}</div>
        </div>
      </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
  printWindow.close();
}

export async function printQrSvgDirect(
  container: HTMLDivElement | null,
  title: string,
  value: string,
  token?: string | null,
  printData?: PrintObjectData,
  template?: PrintTemplate,
): Promise<boolean> {
  const svg = container?.querySelector('svg');
  if (!svg) {
    toast.error('QR-код не готов к печати');
    return false;
  }
  if (!token) {
    toast.error('Нужно войти в систему для прямой печати');
    return false;
  }

  try {
    // 1. Уже подключённые устройства — без диалогов
    if (getBrowserSerialPrinterName()) {
      const serialPrinted = await printSerialQrLabel(title, value);
      if (serialPrinted) return true;
    }

    if (getBrowserUsbPrinterName()) {
      const browserUsbPrinted = await printBrowserUsbQrLabel(title, value);
      if (browserUsbPrinted) return true;
    }

    // 2. Тихие fallback'и (без диалогов выбора устройства)
    const rawPrinted = await tryRawNetworkQrPrint(title, value);
    if (rawPrinted) return true;

    const imageData = printData
      ? await renderTemplateLabelPng(svg, printData, template || resolvePrintTemplate())
      : await renderQrLabelPng(svg, title, value);
    const localPrinted = await tryLocalQrPrintAgent(title, value, imageData);
    if (localPrinted) return true;

    // 3. С диалогом — Serial первым (портативные принтеры)
    if (isBrowserSerialPrinterSupported()) {
      const serialPrinted = await printSerialQrLabel(title, value);
      if (serialPrinted) return true;
    }

    // 4. С диалогом — WebUSB (редко работает у портативных)
    if (isBrowserUsbPrinterSupported()) {
      const browserUsbPrinted = await printBrowserUsbQrLabel(title, value);
      if (browserUsbPrinted) return true;
    }

    throw new Error('Локальный агент печати не отвечает');
  } catch (e) {
    throw e;
  }
}

async function tryRawNetworkQrPrint(title: string, value: string): Promise<boolean> {
  const ip = window.localStorage.getItem(RAW_PRINTER_IP_STORAGE_KEY)?.trim();
  if (!ip) return false;
  const port = Number(window.localStorage.getItem(RAW_PRINTER_PORT_STORAGE_KEY) || 9100);
  const command = buildTsplLabel({
    title: title || 'Open-Factory.ru',
    subtitle: 'QR',
    qrValue: value,
    footer: 'open-factory.ru',
  });
  try {
    const result = await printRawNetworkTspl(ip, command, title, Number.isFinite(port) ? port : 9100);
    toast.success(`QR sent to RAW printer: ${result.printer}`);
    return true;
  } catch {
    return false;
  }
}

export async function printQrTemplateFallback(
  container: HTMLDivElement | null,
  title: string,
  value: string,
  printData: PrintObjectData,
  template?: PrintTemplate,
) {
  const svg = container?.querySelector('svg');
  if (!svg) {
    printQrSvg(container, title, value);
    return;
  }
  try {
    const imageData = await renderTemplateLabelPng(svg, printData, template || resolvePrintTemplate());
    const printWindow = window.open('', '_blank', 'width=720,height=900');
    if (!printWindow) {
      toast.error('Разрешите всплывающие окна для печати');
      return;
    }
    printWindow.document.write(`
      <!doctype html>
      <html lang="ru">
        <head>
          <meta charset="utf-8" />
          <title>Печать QR</title>
          <style>
            body { margin: 0; padding: 24px; font-family: system-ui, sans-serif; }
            img { display: block; max-width: 100%; height: auto; margin: 0 auto; }
            @media print { body { padding: 0; } img { width: 100%; } }
          </style>
        </head>
        <body><img src="${imageData}" alt="${escapeHtml(title)}" /></body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    printWindow.close();
  } catch {
    printQrSvg(container, title, value);
  }
}

async function tryLocalQrPrintAgent(title: string, value: string, imageData: string): Promise<boolean> {
  const printer = window.localStorage.getItem(LOCAL_PRINTER_NAME_STORAGE_KEY)?.trim() || undefined;
  try {
    const data = await printLocalPrinterImage(imageData, title || value, printer);
    toast.success(`QR отправлен на локальный принтер${data.printer ? `: ${data.printer}` : ''}`);
    return true;
  } catch {
    return false;
  }
}

function safeQrFileName(value: string) {
  const normalized = value.trim().replace(/[^a-zA-Z0-9а-яА-ЯёЁ._-]+/g, '_').replace(/^_+|_+$/g, '');
  return normalized || 'qr-code';
}

async function renderQrLabelPng(svg: SVGSVGElement, title: string, value: string): Promise<string> {
  const scale = 3;
  const width = 600;
  const height = 300;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas недоступен для подготовки печати');

  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#111827';
  ctx.font = '900 24px system-ui, -apple-system, Segoe UI, sans-serif';
  wrapCanvasText(ctx, title || 'QR', 230, 54, 346, 28, 2);

  const source = new XMLSerializer().serializeToString(svg);
  const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    const qrSize = 180;
    const qrX = 22;
    const qrY = 60;
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, qrX - 8, qrY - 8, qrSize + 16, qrSize + 16, 10);
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.drawImage(img, qrX, qrY, qrSize, qrSize);
  } finally {
    URL.revokeObjectURL(url);
  }

  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(216, 36);
  ctx.lineTo(216, 264);
  ctx.stroke();

  ctx.fillStyle = '#374151';
  ctx.font = '800 20px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  wrapCanvasText(ctx, value || '', 230, 168, 346, 24, 3);

  ctx.fillStyle = '#64748b';
  ctx.font = '800 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillText('open-factory.ru', 230, 260);

  return canvas.toDataURL('image/png');
}

export async function renderTemplateLabelPng(
  svg: SVGSVGElement,
  data: PrintObjectData,
  template: PrintTemplate,
): Promise<string> {
  const pxPerMm = 8;
  const scale = 3;
  const width = Math.max(1, Math.round(template.paperWidthMm * pxPerMm));
  const height = Math.max(1, Math.round(template.paperHeightMm * pxPerMm));
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas недоступен для подготовки печати');

  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const source = new XMLSerializer().serializeToString(svg);
  const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  let qrImage: HTMLImageElement | null = null;
  try {
    qrImage = await loadImage(url);
  } finally {
    URL.revokeObjectURL(url);
  }

  const toPx = (mm: number) => mm * pxPerMm;
  for (const element of template.elements) {
    const x = toPx(element.x);
    const y = toPx(element.y);
    const w = toPx(element.width);
    const h = toPx(element.height);

    if (element.kind === 'rect') {
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      roundRect(ctx, x, y, w, h, Math.min(8, h / 4));
      ctx.fill();
      ctx.stroke();
      continue;
    }

    if (element.kind === 'qr') {
      if (!qrImage) continue;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, w, h);
      ctx.drawImage(qrImage, x, y, w, h);
      continue;
    }

    const text = element.kind === 'field' && element.fieldKey
      ? getPrintFieldValue(data, element.fieldKey)
      : element.text || '';
    ctx.fillStyle = '#0f172a';
    ctx.textBaseline = 'top';
    ctx.textAlign = element.align;
    ctx.font = `${element.fontWeight} ${Math.max(8, element.fontSize * pxPerMm * 0.72)}px system-ui, -apple-system, Segoe UI, sans-serif`;
    const textX = element.align === 'center' ? x + w / 2 : element.align === 'right' ? x + w : x;
    wrapCanvasText(ctx, text, textX, y, w, Math.max(9, element.fontSize * pxPerMm * 0.9), Math.max(1, Math.floor(h / Math.max(5, element.fontSize * pxPerMm * 0.8))), element.align);
  }

  return canvas.toDataURL('image/png');
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Не удалось подготовить QR к печати'));
    img.src = src;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
  align: CanvasTextAlign = 'left',
) {
  const normalized = String(text || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return;
  const words = normalized.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    if (lines.length >= maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  lines.slice(0, maxLines).forEach((row, index) => {
    const suffix = index === maxLines - 1 && lines.length === maxLines && words.join(' ').length > row.length ? '…' : '';
    ctx.textAlign = align;
    ctx.fillText(`${row}${suffix}`, x, y + index * lineHeight);
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
