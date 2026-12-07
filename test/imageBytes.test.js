import { mkdtempSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

import { IMAGE_TYPE_MESSAGE, imageMimeType } from '../src/lib/imageBytes.js';
import { createSuggestion } from '../src/services/suggestionService.js';
import { ValidationError } from '../src/lib/customErrors.js';

const PNG = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d
]);
const SCRIPT = Buffer.from('<?php echo "no"; ?>\nnot an image!!');

test('imageMimeType rejects scripts and svg', () => {
    assert.equal(imageMimeType(PNG), 'image/png');
    assert.equal(imageMimeType(SCRIPT), null);
    assert.equal(imageMimeType(Buffer.from('<svg></svg>')), null);
});

test('a non-image screenshot rejects the suggestion and deletes the temp file', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'suggestion-bytes-'));
    const file = path.join(dir, 'shell.php');
    writeFileSync(file, SCRIPT);
    try {
        await assert.rejects(
            () => createSuggestion({
                name: 'Security Test',
                email: 'nisarga@cse.iitk.ac.in',
                category: 'Website Feedback',
                message: 'Authorized VAPT test - no file variant.',
                screenshotPath: file
            }),
            (err) => {
                assert.ok(err instanceof ValidationError);
                assert.equal(err.statusCode, 400);
                assert.equal(err.errors[0].message, IMAGE_TYPE_MESSAGE);
                return true;
            }
        );
        assert.equal(existsSync(file), false);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});

test('a valid image with an invalid message is refused and the temp file is deleted', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'suggestion-bytes-'));
    const file = path.join(dir, 'shot.png');
    writeFileSync(file, PNG);
    try {
        await assert.rejects(
            () => createSuggestion({
                category: 'Website Feedback',
                message: 'short',
                screenshotPath: file
            }),
            (err) => err instanceof ValidationError
        );
        assert.equal(existsSync(file), false);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});
