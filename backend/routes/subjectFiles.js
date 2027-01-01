
const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const db = require("../database");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

console.log("SUBJECT FILES ROUTER LOADED");

// مسیر ذخیره فایل‌ها
const uploadDir = path.join(__dirname, "../uploads/subjects");

fs.mkdirSync(uploadDir, { recursive: true });

const MAX_FILE_SIZE = 20 * 1024 * 1024;

// =====================================
// مسیر آزمایشی برای بررسی اتصال Router
// =====================================

router.get("/test", (req, res) => {
    res.json({
        success: true,
        message: "Subject files router is working!"
    });
});

// =====================================
// تنظیم محل ذخیره فایل
// =====================================

const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        callback(null, uploadDir);
    },

    filename: (req, file, callback) => {
        callback(null, crypto.randomUUID() + ".pdf");
    }
});

const upload = multer({
    storage,

    limits: {
        fileSize: MAX_FILE_SIZE,
        files: 1
    },

    fileFilter: (req, file, callback) => {
        const extension = path.extname(file.originalname).toLowerCase();

        if (
            extension !== ".pdf" ||
            file.mimetype !== "application/pdf"
        ) {
            return callback(new Error("فقط فایل PDF قابل آپلود است."));
        }

        callback(null, true);
    }
});

// =====================================
// بررسی مالکیت درس
// =====================================

function getOwnedSubject(subjectId, userId) {
    return db.prepare(`
        SELECT id
        FROM subjects
        WHERE id = ? AND user_id = ?
    `).get(subjectId, userId);
}

// =====================================
// دریافت فایل‌های یک درس
// =====================================

router.get("/:subjectId", authMiddleware, (req, res) => {
    try {
        const subjectId = Number(req.params.subjectId);

        if (!Number.isInteger(subjectId) || subjectId < 1) {
            return res.status(400).json({
                success: false,
                message: "شناسه درس معتبر نیست."
            });
        }

        const subject = getOwnedSubject(subjectId, req.user.id);

        if (!subject) {
            return res.status(404).json({
                success: false,
                message: "درس پیدا نشد."
            });
        }

        const files = db.prepare(`
            SELECT
                id,
                original_name,
                mime_type,
                file_size,
                created_at
            FROM subject_files
            WHERE subject_id = ? AND user_id = ?
            ORDER BY created_at DESC
        `).all(subjectId, req.user.id);

        return res.json({
            success: true,
            files
        });

    } catch (error) {
        console.error("Get subject files:", error);

        return res.status(500).json({
            success: false,
            message: "دریافت فایل‌ها ناموفق بود."
        });
    }
});

// =====================================
// آپلود فایل PDF
// =====================================

router.post(
    "/:subjectId",
    authMiddleware,
    (req, res, next) => {
        upload.single("file")(req, res, (error) => {
            if (error) {
                return res.status(400).json({
                    success: false,
                    message: error.code === "LIMIT_FILE_SIZE"
                        ? "حجم فایل نباید بیشتر از ۲۰ مگابایت باشد."
                        : error.message
                });
            }

            next();
        });
    },
    (req, res) => {
        let savedFile = null;

        try {
            const subjectId = Number(req.params.subjectId);

            if (!Number.isInteger(subjectId) || subjectId < 1) {
                return res.status(400).json({
                    success: false,
                    message: "شناسه درس معتبر نیست."
                });
            }

            const subject = getOwnedSubject(subjectId, req.user.id);

            if (!subject) {
                return res.status(404).json({
                    success: false,
                    message: "درس پیدا نشد."
                });
            }

            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: "فایلی انتخاب نشده است."
                });
            }

            savedFile = req.file.path;

            const result = db.prepare(`
                INSERT INTO subject_files (
                    user_id,
                    subject_id,
                    original_name,
                    stored_name,
                    mime_type,
                    file_size
                )
                VALUES (?, ?, ?, ?, ?, ?)
            `).run(
                req.user.id,
                subjectId,
                path.basename(req.file.originalname),
                req.file.filename,
                "application/pdf",
                req.file.size
            );

            return res.status(201).json({
                success: true,
                message: "فایل با موفقیت آپلود شد.",
                file: {
                    id: result.lastInsertRowid,
                    original_name: path.basename(req.file.originalname),
                    file_size: req.file.size
                }
            });

        } catch (error) {
            if (savedFile) {
                fs.unlink(savedFile, () => {});
            }

            console.error("Upload subject file:", error);

            return res.status(500).json({
                success: false,
                message: "آپلود فایل ناموفق بود."
            });
        }
    }
);

// =====================================
// مشاهده یا دانلود فایل
// =====================================

router.get("/file/:fileId/:action", authMiddleware, (req, res) => {
    try {
        const fileId = Number(req.params.fileId);
        const action = req.params.action;

        if (
            !Number.isInteger(fileId) ||
            fileId < 1 ||
            !["view", "download"].includes(action)
        ) {
            return res.status(400).json({
                success: false,
                message: "درخواست معتبر نیست."
            });
        }

        const file = db.prepare(`
            SELECT *
            FROM subject_files
            WHERE id = ? AND user_id = ?
        `).get(fileId, req.user.id);

        if (!file) {
            return res.status(404).json({
                success: false,
                message: "فایل پیدا نشد."
            });
        }

        const filePath = path.join(uploadDir, file.stored_name);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                message: "فایل روی سرور موجود نیست."
            });
        }

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("X-Content-Type-Options", "nosniff");

        res.setHeader(
            "Content-Disposition",
            `${action === "download" ? "attachment" : "inline"}; filename="document.pdf"`
        );

        return res.sendFile(filePath);

    } catch (error) {
        console.error("Read subject file:", error);

        return res.status(500).json({
            success: false,
            message: "دریافت فایل ناموفق بود."
        });
    }
});

// =====================================
// حذف فایل
// =====================================

router.delete("/file/:fileId", authMiddleware, (req, res) => {
    try {
        const fileId = Number(req.params.fileId);

        if (!Number.isInteger(fileId) || fileId < 1) {
            return res.status(400).json({
                success: false,
                message: "شناسه فایل معتبر نیست."
            });
        }

        const file = db.prepare(`
            SELECT *
            FROM subject_files
            WHERE id = ? AND user_id = ?
        `).get(fileId, req.user.id);

        if (!file) {
            return res.status(404).json({
                success: false,
                message: "فایل پیدا نشد."
            });
        }

        db.prepare(`
            DELETE FROM subject_files
            WHERE id = ? AND user_id = ?
        `).run(fileId, req.user.id);

        const filePath = path.join(uploadDir, file.stored_name);

        fs.unlink(filePath, (error) => {
            if (error && error.code !== "ENOENT") {
                console.error("File deletion error:", error);
            }
        });

        return res.json({
            success: true,
            message: "فایل حذف شد."
        });

    } catch (error) {
        console.error("Delete subject file:", error);

        return res.status(500).json({
            success: false,
            message: "حذف فایل ناموفق بود."
        });
    }
});

module.exports = router;
