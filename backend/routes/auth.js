
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../database");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

const SECRET = process.env.JWT_SECRET;

if (!SECRET) {
    throw new Error("JWT_SECRET is missing in .env file");
}

// =====================================
// ثبت‌نام کاربر
// =====================================

router.post("/register", (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "تمام فیلدها الزامی هستند."
            });
        }

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "اطلاعات واردشده معتبر نیستند."
            });
        }

        const cleanName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        if (cleanName.length < 2 || cleanName.length > 60) {
            return res.status(400).json({
                success: false,
                message: "نام باید بین ۲ تا ۶۰ کاراکتر باشد."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "فرمت ایمیل معتبر نیست."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "رمز عبور باید حداقل ۸ کاراکتر باشد."
            });
        }

        if (password.length > 128) {
            return res.status(400).json({
                success: false,
                message: "رمز عبور بیش از حد طولانی است."
            });
        }

        const existingUser = db.prepare(
            "SELECT id FROM users WHERE email = ?"
        ).get(normalizedEmail);

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "این ایمیل قبلاً ثبت شده است."
            });
        }

        const hashedPassword = bcrypt.hashSync(password, 12);

        const result = db.prepare(`
            INSERT INTO users (name, email, password)
            VALUES (?, ?, ?)
        `).run(
            cleanName,
            normalizedEmail,
            hashedPassword
        );

        const token = jwt.sign(
            { id: result.lastInsertRowid },
            SECRET,
            { expiresIn: "7d" }
        );

        res.status(201).json({
            success: true,
            message: "حساب کاربری با موفقیت ساخته شد.",
            token,
            user: {
                id: result.lastInsertRowid,
                name: cleanName,
                email: normalizedEmail
            }
        });

    } catch (error) {
        console.error("REGISTER ERROR:", error);

        res.status(500).json({
            success: false,
            message: "خطا در ثبت‌نام. دوباره تلاش کن."
        });
    }
});

// =====================================
// ورود کاربر
// =====================================

router.post("/login", (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "ایمیل و رمز عبور الزامی هستند."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const user = db.prepare(`
            SELECT id, name, email, password
            FROM users
            WHERE email = ?
        `).get(normalizedEmail);

        if (!user || !bcrypt.compareSync(password, user.password)) {
            return res.status(401).json({
                success: false,
                message: "ایمیل یا رمز عبور اشتباه است."
            });
        }

        const token = jwt.sign(
            { id: user.id },
            SECRET,
            { expiresIn: "7d" }
        );

        res.json({
            success: true,
            message: "ورود موفقیت‌آمیز بود.",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        console.error("LOGIN ERROR:", error);

        res.status(500).json({
            success: false,
            message: "خطا در ورود. دوباره تلاش کن."
        });
    }
});

// =====================================
// دریافت اطلاعات کاربر واردشده
// =====================================

router.get("/me", authMiddleware, (req, res) => {
    try {
        const user = db.prepare(`
            SELECT id, name, email, created_at
            FROM users
            WHERE id = ?
        `).get(req.user.id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "کاربر پیدا نشد."
            });
        }

        res.json({
            success: true,
            user
        });

    } catch (error) {
        console.error("USER PROFILE ERROR:", error);

        res.status(500).json({
            success: false,
            message: "خطا در دریافت اطلاعات حساب."
        });
    }
});

module.exports = router;
