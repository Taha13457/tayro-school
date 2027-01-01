
const Database = require("better-sqlite3");
const path = require("path");

// =====================================
// DATABASE CONNECTION
// =====================================

const db = new Database(
    path.join(__dirname, "tayro-school.db")
);

// Database settings
db.pragma("foreign_keys = ON");
db.pragma("journal_mode = WAL");
db.pragma("busy_timeout = 5000");

// =====================================
// USERS TABLE
// =====================================

db.exec(`
    CREATE TABLE IF NOT EXISTS users (
                                         id INTEGER PRIMARY KEY AUTOINCREMENT,
                                         name TEXT NOT NULL,
                                         email TEXT NOT NULL UNIQUE,
                                         password TEXT NOT NULL,
                                         created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
`);

// =====================================
// SUBJECTS TABLE
// =====================================

db.exec(`
    CREATE TABLE IF NOT EXISTS subjects (
                                            id INTEGER PRIMARY KEY AUTOINCREMENT,
                                            user_id INTEGER NOT NULL,
                                            name TEXT NOT NULL,
                                            description TEXT DEFAULT '',
                                            color TEXT DEFAULT '#16a34a',
                                            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

                                            FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
        );
`);

// Check subject columns
const subjectColumns = db.prepare(
    "PRAGMA table_info(subjects)"
).all();

if (!subjectColumns.some(column => column.name === "description")) {
    db.exec(`
        ALTER TABLE subjects
            ADD COLUMN description TEXT DEFAULT '';
    `);
}

// =====================================
// SUBJECT FILES TABLE
// =====================================

db.exec(`
    CREATE TABLE IF NOT EXISTS subject_files (
                                                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                                                 user_id INTEGER NOT NULL,
                                                 subject_id INTEGER NOT NULL,
                                                 original_name TEXT NOT NULL,
                                                 stored_name TEXT NOT NULL UNIQUE,
                                                 mime_type TEXT NOT NULL,
                                                 file_size INTEGER NOT NULL,
                                                 created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

                                                 FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

        FOREIGN KEY (subject_id)
        REFERENCES subjects(id)
        ON DELETE CASCADE
        );
`);

// =====================================
// STUDY TASKS TABLE
// =====================================

db.exec(`
    CREATE TABLE IF NOT EXISTS study_tasks (
                                               id INTEGER PRIMARY KEY AUTOINCREMENT,
                                               user_id INTEGER NOT NULL,
                                               subject_id INTEGER,
                                               title TEXT NOT NULL,
                                               description TEXT DEFAULT '',
                                               study_date TEXT,
                                               duration INTEGER DEFAULT 30,
                                               completed INTEGER DEFAULT 0,
                                               created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

                                               FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

        FOREIGN KEY (subject_id)
        REFERENCES subjects(id)
        ON DELETE SET NULL
        );
`);

// =====================================
// ADVANCED STUDY TASK COLUMNS
// =====================================

const taskColumns = db.prepare(
    "PRAGMA table_info(study_tasks)"
).all();

const requiredTaskColumns = [
    ["start_time", "TEXT"],
    ["end_time", "TEXT"],
    ["chapter", "TEXT DEFAULT ''"],
    ["topic", "TEXT DEFAULT ''"],
    ["page_start", "INTEGER"],
    ["page_end", "INTEGER"],
    ["priority", "TEXT DEFAULT 'normal'"],
    ["scheduling_mode", "TEXT DEFAULT 'manual'"],
    ["notes", "TEXT DEFAULT ''"]
];

for (const [columnName, columnType] of requiredTaskColumns) {
    if (!taskColumns.some(column => column.name === columnName)) {
        db.exec(`
            ALTER TABLE study_tasks
            ADD COLUMN ${columnName} ${columnType};
        `);
    }
}

// =====================================
// INDEXES
// =====================================

db.exec(`
    CREATE INDEX IF NOT EXISTS idx_subjects_user
    ON subjects(user_id);

    CREATE INDEX IF NOT EXISTS idx_tasks_user
    ON study_tasks(user_id);

    CREATE INDEX IF NOT EXISTS idx_tasks_subject
    ON study_tasks(subject_id);

    CREATE INDEX IF NOT EXISTS idx_tasks_date
    ON study_tasks(study_date);

    CREATE INDEX IF NOT EXISTS idx_tasks_user_date
    ON study_tasks(user_id, study_date);

    CREATE INDEX IF NOT EXISTS idx_files_user
    ON subject_files(user_id);

    CREATE INDEX IF NOT EXISTS idx_files_subject
    ON subject_files(subject_id);
`);

// =====================================
// DATABASE STATUS
// =====================================

console.log("=================================");
console.log("TAYRO SCHOOL DATABASE");
console.log("=================================");
console.log("Users table: READY");
console.log("Subjects table: READY");
console.log("Subject files table: READY");
console.log("Study tasks table: READY");
console.log("Advanced task columns: READY");
console.log("Database indexes: READY");
console.log("Database initialized successfully!");
console.log("=================================");

module.exports = db;
