import e from 'express';
import multer from 'multer';
import suggestion from '../controllers/suggestion.js';
import { ValidationError } from '../lib/customErrors.js';
import { IMAGE_TYPE_MESSAGE } from '../lib/imageBytes.js';

const upload = multer({
    dest: 'tmp/',
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
    fileFilter: (_req, file, cb) => {
        const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new ValidationError('Validation failed', [{ field: 'screenshot', message: IMAGE_TYPE_MESSAGE }]));
        }
    },
});

const router = e.Router();

router.post('/', upload.single('screenshot'), suggestion.submit);

export default router;
