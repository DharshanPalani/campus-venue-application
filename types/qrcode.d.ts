/**
 * Minimal ambient types for the `qrcode` package.
 *
 * The package ships no TypeScript definitions and `@types/qrcode` is not a
 * dependency, so the small surface used by lib/pdf/booking-pass.ts is declared
 * here. If `@types/qrcode` is ever installed, delete this file to avoid
 * duplicate declarations.
 */
declare module "qrcode" {
  export interface QRCodeToBufferOptions {
    type?: "png" | "svg" | "utf8";
    width?: number;
    margin?: number;
    scale?: number;
    errorCorrectionLevel?: "L" | "M" | "Q" | "H";
    color?: { dark?: string; light?: string };
  }

  export function toBuffer(text: string, options?: QRCodeToBufferOptions): Promise<Buffer>;
  export function toDataURL(text: string, options?: QRCodeToBufferOptions): Promise<string>;
  export function toString(text: string, options?: QRCodeToBufferOptions): Promise<string>;

  const QRCode: {
    toBuffer: typeof toBuffer;
    toDataURL: typeof toDataURL;
    toString: typeof toString;
  };
  export default QRCode;
}
