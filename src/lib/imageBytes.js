import { closeSync, openSync, readSync } from 'fs';

export const IMAGE_TYPE_MESSAGE = 'Only JPEG, PNG, GIF, and WebP images are allowed.';

/**
 * Identify a JPEG, PNG, GIF, or WebP from its leading bytes.
 * @param {Buffer | Uint8Array | null | undefined} buffer
 * @returns {'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp' | null}
 */
export function imageMimeType(buffer) {
    if (!buffer || buffer.length < 12) return null;
    const b = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
    if (
        b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
        b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
    ) return 'image/png';
    if (
        b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38 &&
        (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61
    ) return 'image/gif';
    if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
    return null;
}

/** Read just the file header. Returns null when the file cannot be read. */
export function imageMimeTypeAt(filePath) {
    const fd = openSync(filePath, 'r');
    try {
        const header = Buffer.alloc(16);
        const n = readSync(fd, header, 0, 16, 0);
        return imageMimeType(header.subarray(0, n));
    } finally {
        closeSync(fd);
    }
}
