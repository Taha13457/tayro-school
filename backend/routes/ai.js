
const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authMiddleware);

router.post("/chat", async (req, res) => {
    try {
        const { message } = req.body;

        if (!message || typeof message !== "string" || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: "پیام نمی‌تواند خالی باشد."
            });
        }

        if (message.length > 4000) {
            return res.status(400).json({
                success: false,
                message: "پیام بیش از حد طولانی است."
            });
        }

        const token = process.env.CLOUDFLARE_API_TOKEN;
        const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;

        if (!token || !accountId) {
            return res.status(500).json({
                success: false,
                message: "تنظیمات هوش مصنوعی کامل نیست."
            });
        }

        console.log("TAYRO AI: Sending request...");

        const response = await fetch(
            `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/meta/llama-3.1-8b-instruct`,
            {
                method: "POST",
                signal: AbortSignal.timeout(20000),
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    prompt: `You are TAYRO AI, a helpful Persian educational assistant.
Answer in clear and simple Persian.
Help students understand lessons step by step.
Be accurate, friendly and age-appropriate.

Student message:
${message.trim()}`
                })
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            console.error("Cloudflare error:", data.errors);

            return res.status(502).json({
                success: false,
                message: "ارتباط با هوش مصنوعی برقرار نشد."
            });
        }

        console.log("TAYRO AI: Response received.");

        return res.json({
            success: true,
            reply: data.result.response
        });

    } catch (error) {
        console.error("TAYRO AI error:", error.message);

        return res.status(500).json({
            success: false,
            message: error.name === "TimeoutError"
                ? "زمان پاسخ‌گویی هوش مصنوعی تمام شد."
                : "خطایی در پردازش پیام رخ داد."
        });
    }
});

module.exports = router;
