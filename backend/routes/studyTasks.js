
const express = require("express");
const router = express.Router();

const db = require("../database");
const authMiddleware = require("../middleware/authMiddleware");

router.use(authMiddleware);

// =====================================
// HELPERS
// =====================================

function isValidDate(date) {
    return /^\d{4}-\d{2}-\d{2}$/.test(date || "") &&
        !Number.isNaN(Date.parse(`${date}T00:00:00`));
}

function isValidTime(time) {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(time || "");
}

function timeToMinutes(time) {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
}

function minutesToTime(minutes) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;

    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function validPriority(priority) {
    return ["low", "normal", "high"].includes(priority);
}

function checkSubject(subjectId, userId) {
    if (subjectId === undefined || subjectId === null || subjectId === "") {
        return true;
    }

    const subject = db.prepare(`
        SELECT id FROM subjects
        WHERE id = ? AND user_id = ?
    `).get(subjectId, userId);

    return Boolean(subject);
}

function hasOverlap(userId, date, startTime, endTime, excludeId = null) {
    if (!startTime || !endTime) return false;

    const tasks = db.prepare(`
        SELECT id, start_time, end_time
        FROM study_tasks
        WHERE user_id = ?
          AND study_date = ?
          AND start_time IS NOT NULL
          AND end_time IS NOT NULL
          AND id != COALESCE(?, -1)
    `).all(userId, date, excludeId);

    const newStart = timeToMinutes(startTime);
    const newEnd = timeToMinutes(endTime);

    return tasks.some(task => {
        const oldStart = timeToMinutes(task.start_time);
        const oldEnd = timeToMinutes(task.end_time);

        return newStart < oldEnd && newEnd > oldStart;
    });
}

function getTask(taskId, userId) {
    return db.prepare(`
        SELECT *
        FROM study_tasks
        WHERE id = ? AND user_id = ?
    `).get(taskId, userId);
}

// =====================================
// GET DAILY TASKS
// GET /api/study-tasks?date=2027-01-01
// =====================================

router.get("/", (req, res) => {
    try {
        const { date, from, to } = req.query;
        const userId = req.user.id;

        let tasks;

        if (from || to) {
            if (!isValidDate(from) || !isValidDate(to) || from > to) {
                return res.status(400).json({
                    success: false,
                    message: "بازه تاریخ معتبر نیست."
                });
            }

            tasks = db.prepare(`
                SELECT *
                FROM study_tasks
                WHERE user_id = ?
                  AND study_date BETWEEN ? AND ?
                ORDER BY study_date ASC, start_time ASC, id ASC
            `).all(userId, from, to);
        } else {
            if (!isValidDate(date)) {
                return res.status(400).json({
                    success: false,
                    message: "تاریخ معتبر ارسال کن."
                });
            }

            tasks = db.prepare(`
                SELECT *
                FROM study_tasks
                WHERE user_id = ?
                  AND study_date = ?
                ORDER BY start_time ASC, id ASC
            `).all(userId, date);
        }

        return res.json({
            success: true,
            tasks
        });

    } catch (error) {
        console.error("GET STUDY TASKS:", error);

        return res.status(500).json({
            success: false,
            message: "دریافت برنامه‌ها با خطا مواجه شد."
        });
    }
});

// =====================================
// CREATE TASK
// POST /api/study-tasks
// =====================================

router.post("/", (req, res) => {
    try {
        const userId = req.user.id;

        const {
            subject_id,
            title,
            description = "",
            study_date,
            duration,
            start_time = null,
            end_time = null,
            chapter = "",
            topic = "",
            page_start = null,
            page_end = null,
            priority = "normal",
            scheduling_mode = "manual",
            notes = ""
        } = req.body;

        if (!title || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: "عنوان برنامه را وارد کن."
            });
        }

        if (!isValidDate(study_date)) {
            return res.status(400).json({
                success: false,
                message: "تاریخ برنامه معتبر نیست."
            });
        }

        const taskDuration = Number(duration);

        if (!Number.isInteger(taskDuration) || taskDuration < 1 || taskDuration > 1440) {
            return res.status(400).json({
                success: false,
                message: "مدت مطالعه باید بین ۱ تا ۱۴۴۰ دقیقه باشد."
            });
        }

        if (!validPriority(priority)) {
            return res.status(400).json({
                success: false,
                message: "اولویت برنامه معتبر نیست."
            });
        }

        if (!["manual", "smart"].includes(scheduling_mode)) {
            return res.status(400).json({
                success: false,
                message: "نوع زمان‌بندی معتبر نیست."
            });
        }

        if (!checkSubject(subject_id, userId)) {
            return res.status(403).json({
                success: false,
                message: "درس انتخاب‌شده متعلق به حساب کاربری تو نیست."
            });
        }

        let finalEndTime = end_time;

        if (start_time || end_time) {
            if (!isValidTime(start_time) || !isValidTime(end_time)) {
                return res.status(400).json({
                    success: false,
                    message: "ساعت شروع و پایان را درست وارد کن."
                });
            }

            const start = timeToMinutes(start_time);
            const end = timeToMinutes(end_time);

            if (end <= start || end - start !== taskDuration) {
                return res.status(400).json({
                    success: false,
                    message: "ساعت پایان باید با مدت مطالعه هماهنگ باشد."
                });
            }

            if (hasOverlap(userId, study_date, start_time, finalEndTime)) {
                return res.status(409).json({
                    success: false,
                    message: "این ساعت با یکی از برنامه‌های قبلی تداخل دارد."
                });
            }
        }

        const result = db.prepare(`
            INSERT INTO study_tasks (
                user_id,
                subject_id,
                title,
                description,
                study_date,
                duration,
                start_time,
                end_time,
                chapter,
                topic,
                page_start,
                page_end,
                priority,
                scheduling_mode,
                notes
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            userId,
            subject_id || null,
            title.trim(),
            description,
            study_date,
            taskDuration,
            start_time,
            finalEndTime,
            chapter,
            topic,
            page_start || null,
            page_end || null,
            priority,
            scheduling_mode,
            notes
        );

        return res.status(201).json({
            success: true,
            message: "برنامه با موفقیت ثبت شد.",
            task: getTask(result.lastInsertRowid, userId)
        });

    } catch (error) {
        console.error("CREATE STUDY TASK:", error);

        return res.status(500).json({
            success: false,
            message: "ثبت برنامه با خطا مواجه شد."
        });
    }
});

// =====================================
// UPDATE TASK
// PUT /api/study-tasks/:taskId
// =====================================

router.put("/:taskId", (req, res) => {
    try {
        const userId = req.user.id;
        const taskId = Number(req.params.taskId);

        const oldTask = getTask(taskId, userId);

        if (!oldTask) {
            return res.status(404).json({
                success: false,
                message: "برنامه پیدا نشد."
            });
        }

        const data = {
            subject_id: req.body.subject_id !== undefined ? req.body.subject_id : oldTask.subject_id,
            title: req.body.title !== undefined ? req.body.title : oldTask.title,
            description: req.body.description !== undefined ? req.body.description : oldTask.description,
            study_date: req.body.study_date !== undefined ? req.body.study_date : oldTask.study_date,
            duration: req.body.duration !== undefined ? Number(req.body.duration) : oldTask.duration,
            start_time: req.body.start_time !== undefined ? req.body.start_time : oldTask.start_time,
            end_time: req.body.end_time !== undefined ? req.body.end_time : oldTask.end_time,
            chapter: req.body.chapter !== undefined ? req.body.chapter : oldTask.chapter,
            topic: req.body.topic !== undefined ? req.body.topic : oldTask.topic,
            page_start: req.body.page_start !== undefined ? req.body.page_start : oldTask.page_start,
            page_end: req.body.page_end !== undefined ? req.body.page_end : oldTask.page_end,
            priority: req.body.priority !== undefined ? req.body.priority : oldTask.priority,
            scheduling_mode: req.body.scheduling_mode !== undefined ? req.body.scheduling_mode : oldTask.scheduling_mode,
            notes: req.body.notes !== undefined ? req.body.notes : oldTask.notes
        };

        if (!data.title || !data.title.trim() ||
            !isValidDate(data.study_date) ||
            !Number.isInteger(data.duration) ||
            data.duration < 1 || data.duration > 1440 ||
            !validPriority(data.priority) ||
            !["manual", "smart"].includes(data.scheduling_mode)) {
            return res.status(400).json({
                success: false,
                message: "اطلاعات برنامه معتبر نیست."
            });
        }

        if (!checkSubject(data.subject_id, userId)) {
            return res.status(403).json({
                success: false,
                message: "درس انتخاب‌شده معتبر نیست."
            });
        }

        if (data.start_time || data.end_time) {
            if (!isValidTime(data.start_time) || !isValidTime(data.end_time)) {
                return res.status(400).json({
                    success: false,
                    message: "ساعت شروع یا پایان معتبر نیست."
                });
            }

            const start = timeToMinutes(data.start_time);
            const end = timeToMinutes(data.end_time);

            if (end <= start || end - start !== data.duration) {
                return res.status(400).json({
                    success: false,
                    message: "مدت برنامه با ساعت شروع و پایان هماهنگ نیست."
                });
            }

            if (hasOverlap(userId, data.study_date, data.start_time, data.end_time, taskId)) {
                return res.status(409).json({
                    success: false,
                    message: "این ساعت با برنامه دیگری تداخل دارد."
                });
            }
        }

        db.prepare(`
            UPDATE study_tasks
            SET subject_id = ?,
                title = ?,
                description = ?,
                study_date = ?,
                duration = ?,
                start_time = ?,
                end_time = ?,
                chapter = ?,
                topic = ?,
                page_start = ?,
                page_end = ?,
                priority = ?,
                scheduling_mode = ?,
                notes = ?
            WHERE id = ? AND user_id = ?
        `).run(
            data.subject_id || null,
            data.title.trim(),
            data.description,
            data.study_date,
            data.duration,
            data.start_time,
            data.end_time,
            data.chapter,
            data.topic,
            data.page_start || null,
            data.page_end || null,
            data.priority,
            data.scheduling_mode,
            data.notes,
            taskId,
            userId
        );

        return res.json({
            success: true,
            message: "برنامه ویرایش شد.",
            task: getTask(taskId, userId)
        });

    } catch (error) {
        console.error("UPDATE STUDY TASK:", error);

        return res.status(500).json({
            success: false,
            message: "ویرایش برنامه با خطا مواجه شد."
        });
    }
});

// =====================================
// COMPLETE / UNCOMPLETE TASK
// PATCH /api/study-tasks/:taskId/complete
// =====================================

router.patch("/:taskId/complete", (req, res) => {
    try {
        const userId = req.user.id;
        const taskId = Number(req.params.taskId);

        const task = getTask(taskId, userId);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "برنامه پیدا نشد."
            });
        }

        const completed = req.body.completed === undefined
            ? (task.completed ? 0 : 1)
            : (req.body.completed ? 1 : 0);

        db.prepare(`
            UPDATE study_tasks
            SET completed = ?
            WHERE id = ? AND user_id = ?
        `).run(completed, taskId, userId);

        return res.json({
            success: true,
            message: completed ? "آفرین! برنامه انجام شد." : "وضعیت برنامه تغییر کرد.",
            task: getTask(taskId, userId)
        });

    } catch (error) {
        console.error("COMPLETE STUDY TASK:", error);

        return res.status(500).json({
            success: false,
            message: "تغییر وضعیت برنامه انجام نشد."
        });
    }
});

// =====================================
// DELETE TASK
// DELETE /api/study-tasks/:taskId
// =====================================

router.delete("/:taskId", (req, res) => {
    try {
        const userId = req.user.id;
        const taskId = Number(req.params.taskId);

        const result = db.prepare(`
            DELETE FROM study_tasks
            WHERE id = ? AND user_id = ?
        `).run(taskId, userId);

        if (!result.changes) {
            return res.status(404).json({
                success: false,
                message: "برنامه پیدا نشد."
            });
        }

        return res.json({
            success: true,
            message: "برنامه حذف شد."
        });

    } catch (error) {
        console.error("DELETE STUDY TASK:", error);

        return res.status(500).json({
            success: false,
            message: "حذف برنامه با خطا مواجه شد."
        });
    }
});

// =====================================
// SMART SCHEDULE
// POST /api/study-tasks/smart-schedule
// =====================================

router.post("/smart-schedule", (req, res) => {
    try {
        const userId = req.user.id;

        const {
            study_date,
            start_time,
            end_time,
            break_minutes = 10,
            tasks
        } = req.body;

        if (!isValidDate(study_date) ||
            !isValidTime(start_time) ||
            !isValidTime(end_time)) {
            return res.status(400).json({
                success: false,
                message: "تاریخ یا بازه زمانی معتبر نیست."
            });
        }

        const dayStart = timeToMinutes(start_time);
        const dayEnd = timeToMinutes(end_time);
        const breakDuration = Number(break_minutes);

        if (dayEnd <= dayStart ||
            !Number.isInteger(breakDuration) ||
            breakDuration < 0 || breakDuration > 120) {
            return res.status(400).json({
                success: false,
                message: "بازه زمانی یا مدت استراحت معتبر نیست."
            });
        }

        if (!Array.isArray(tasks) || tasks.length === 0 || tasks.length > 30) {
            return res.status(400).json({
                success: false,
                message: "حداقل یک برنامه و حداکثر ۳۰ برنامه ارسال کن."
            });
        }

        const preparedTasks = tasks.map((task, index) => ({
            ...task,
            order: index,
            duration: Number(task.duration),
            priority: task.priority || "normal"
        }));

        for (const task of preparedTasks) {
            if (!task.title || !task.title.trim() ||
                !Number.isInteger(task.duration) ||
                task.duration < 1 || task.duration > 1440 ||
                !validPriority(task.priority) ||
                !checkSubject(task.subject_id, userId)) {
                return res.status(400).json({
                    success: false,
                    message: "یکی از برنامه‌ها اطلاعات نامعتبر دارد."
                });
            }
        }

        const priorityOrder = { high: 0, normal: 1, low: 2 };

        preparedTasks.sort((a, b) =>
            priorityOrder[a.priority] - priorityOrder[b.priority] ||
            a.order - b.order
        );

        const existingTasks = db.prepare(`
            SELECT start_time, end_time
            FROM study_tasks
            WHERE user_id = ?
              AND study_date = ?
              AND start_time IS NOT NULL
              AND end_time IS NOT NULL
        `).all(userId, study_date);

        const occupied = existingTasks.map(task => ({
            start: timeToMinutes(task.start_time),
            end: timeToMinutes(task.end_time)
        }));

        const scheduled = [];
        let cursor = dayStart;

        for (const task of preparedTasks) {
            let found = false;

            while (cursor + task.duration <= dayEnd) {
                const finish = cursor + task.duration;

                const conflict = occupied.find(slot =>
                    cursor < slot.end && finish > slot.start
                );

                if (conflict) {
                    cursor = conflict.end;
                    continue;
                }

                scheduled.push({
                    ...task,
                    start_time: minutesToTime(cursor),
                    end_time: minutesToTime(finish)
                });

                occupied.push({
                    start: cursor,
                    end: finish
                });

                cursor = finish + breakDuration;
                found = true;
                break;
            }

            if (!found) {
                return res.status(400).json({
                    success: false,
                    message: `زمان کافی برای برنامه «${task.title}» وجود ندارد. برنامه‌ای ثبت نشد.`
                });
            }
        }

        const insertTasks = db.transaction(() => {
            const insert = db.prepare(`
                INSERT INTO study_tasks (
                    user_id,
                    subject_id,
                    title,
                    description,
                    study_date,
                    duration,
                    start_time,
                    end_time,
                    chapter,
                    topic,
                    page_start,
                    page_end,
                    priority,
                    scheduling_mode,
                    notes
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);

            const ids = [];

            for (const task of scheduled) {
                const result = insert.run(
                    userId,
                    task.subject_id || null,
                    task.title.trim(),
                    task.description || "",
                    study_date,
                    task.duration,
                    task.start_time,
                    task.end_time,
                    task.chapter || "",
                    task.topic || "",
                    task.page_start || null,
                    task.page_end || null,
                    task.priority,
                    "smart",
                    task.notes || ""
                );

                ids.push(result.lastInsertRowid);
            }

            return ids;
        });

        const ids = insertTasks();

        const createdTasks = ids.map(id => getTask(id, userId));

        return res.status(201).json({
            success: true,
            message: "برنامه روزانه هوشمند ساخته شد.",
            tasks: createdTasks
        });

    } catch (error) {
        console.error("SMART SCHEDULE:", error);

        return res.status(500).json({
            success: false,
            message: "ساخت برنامه هوشمند با خطا مواجه شد."
        });
    }
});

module.exports = router;
