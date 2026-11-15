import 'server-only';
import qrcode from 'qrcode-generator';

/** A QR code as an inline SVG (made on the server; no script reaches the browser). */
export function qrSvg(text: string): string {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  return q.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
}
