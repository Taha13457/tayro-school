const jwt = require("jsonwebtoken");

function authMiddleware(req, res, next) {
    const header = req.headers.authorization;

    if (!header || !header.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "ابتدا وارد حساب کاربری شو."
        });
    }

    const token = header.split(" ")[1];

    try {
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        req.user = decoded;
        next();

    } catch {
        return res.status(401).json({
            success: false,
            message: "نشست ورود معتبر نیست."
        });
    }
}

module.exports = authMiddleware;