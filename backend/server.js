
const express = require("express");
const cors = require("cors");
const path = require("path");

require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;
// =====================================
// MIDDLEWARES
// =====================================

app.use(cors());
app.use(express.json({ limit: "10mb" }));

// =====================================
// DATABASE
// =====================================

require("./database");

// =====================================
// ROUTES
// =====================================

const authRoutes = require("./routes/auth");
const subjectsRoutes = require("./routes/subjects");
const aiRoutes = require("./routes/ai");
const subjectFilesRoutes = require("./routes/subjectFiles");
const studyTasksRoutes = require("./routes/studyTasks");

// =====================================
// REQUEST LOGGER
// =====================================

app.use((req, res, next) => {
    console.log("REQUEST RECEIVED:", req.method, req.url);
    next();
});

// =====================================
// API ROUTES
// =====================================

app.use("/api/auth", authRoutes);
app.use("/api/subjects", subjectsRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/subject-files", subjectFilesRoutes);
app.use("/api/study-tasks", studyTasksRoutes);

// =====================================
// DIAGNOSTIC
// =====================================

console.log("=================================");
console.log("SUBJECT FILES ROUTES:");

console.log(
    subjectFilesRoutes.stack?.map(route => ({
        path: route.route?.path,
        methods: route.route?.methods
    }))
);

console.log("=================================");
console.log("STUDY TASKS ROUTES:");

console.log(
    studyTasksRoutes.stack?.map(route => ({
        path: route.route?.path,
        methods: route.route?.methods
    }))
);

console.log("=================================");

// =====================================
// DIRECT TEST ROUTE
// =====================================

app.get("/api/subject-files-test", (req, res) => {
    console.log("DIRECT TEST ROUTE HIT");

    res.json({
        success: true,
        message: "Main server route works!"
    });
});

// =====================================
// HEALTH CHECK
// =====================================

app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "TAYRO SCHOOL backend is working!"
    });
});

// =====================================
// FRONTEND
// =====================================

app.use(express.static(
    path.join(__dirname, "../frontend")
));

// =====================================
// START SERVER
// =====================================

app.listen(PORT, "0.0.0.0", () => {
    console.log("=================================");
    console.log("TAYRO SCHOOL SERVER");
    console.log("=================================");
    console.log(`Server is running on port ${PORT}`);
});
