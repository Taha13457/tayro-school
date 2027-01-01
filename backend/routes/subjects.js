const express = require("express");
const db = require("../database");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authMiddleware);

// دریافت درس‌های کاربر
router.get("/", (req, res) => {
    const subjects = db.prepare(`
        SELECT id, name, description, color, created_at
        FROM subjects
        WHERE user_id = ?
        ORDER BY id DESC
    `).all(req.user.id);

    res.json({
        success: true,
        subjects
    });
});

// افزودن درس
router.post("/", (req, res) => {
    const { name, description } = req.body;

    if (!name || !name.trim()) {
        return res.status(400).json({
            success: false,
            message: "نام درس الزامی است."
        });
    }

    const result = db.prepare(`
        INSERT INTO subjects (user_id, name, description)
        VALUES (?, ?, ?)
    `).run(
        req.user.id,
        name.trim(),
        (description || "").trim()
    );

    const subject = db.prepare(`
        SELECT id, name, description, color
        FROM subjects
        WHERE id = ? AND user_id = ?
    `).get(result.lastInsertRowid, req.user.id);

    res.status(201).json({
        success: true,
        subject
    });
});

// حذف درس
router.delete("/:id", (req, res) => {
    const result = db.prepare(`
        DELETE FROM subjects
        WHERE id = ? AND user_id = ?
    `).run(req.params.id, req.user.id);

    if (result.changes === 0) {
        return res.status(404).json({
            success: false,
            message: "درس پیدا نشد."
        });
    }

    res.json({
        success: true,
        message: "درس حذف شد."
    });
});

module.exports = router;