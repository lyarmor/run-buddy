export type ImportErrorCode =
  | 'EMPTY_INPUT'
  | 'INVALID_BASE64'
  | 'TRUNCATED_JSON'
  | 'INVALID_JSON'
  | 'MISSING_REQUIRED_FIELDS'
  | 'INVALID_VALUES';

export class ImportError extends Error {
  readonly code: ImportErrorCode;

  constructor(code: ImportErrorCode, message: string) {
    super(message);
    this.name = 'ImportError';
    this.code = code;
  }
}

export function encodeBase64Url(input: string | object): string {
  const text = typeof input === 'string' ? input : JSON.stringify(input);
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeBase64Url(token: string): string {
  let raw = (token ?? '').trim();
  if (!raw) {
    throw new ImportError('EMPTY_INPUT', '未检测到导入数据，请重新从快捷指令打开或使用剪贴板导入。');
  }

  if (/%[0-9A-Fa-f]{2}/.test(raw)) {
    try {
      raw = decodeURIComponent(raw);
    } catch {
      // Continue with raw string if percent-decoding fails
    }
  }

  const sanitized = raw.replace(/[\s\r\n]+/g, '').replace(/-/g, '+').replace(/_/g, '/');

  if (!sanitized || sanitized.length % 4 === 1 || !/^[A-Za-z0-9+/]*={0,2}$/.test(sanitized)) {
    throw new ImportError(
      'INVALID_BASE64',
      'URL 中的跑步数据编码无效或已被截断，请改用「剪贴板一键导入」。'
    );
  }

  const padLen = (4 - (sanitized.length % 4)) % 4;
  const padded = sanitized + '='.repeat(padLen);

  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new ImportError(
      'INVALID_BASE64',
      '数据解码失败（可能因 URL 过长被截断或包含非法字符），请改用「剪贴板一键导入」。'
    );
  }
}
