# EduCenter

Offline education center management system for Windows. Built with Electron, React, Vite, TypeScript and a local SQLite database (better-sqlite3). No server and no internet connection needed. All data lives in one `.db` file on the computer.

## Download

Get the Windows installer from the [latest release](https://github.com/instinctai-dev/educenter-desktop/releases/latest) (`EduCenter-Setup-<version>.exe`). Run it and open EduCenter from the Start menu.

First sign-in: `admin` / `admin123`. You are asked to change the password straight away.

## Screens

| | |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Students](docs/screenshots/students.png) |
| ![Courses](docs/screenshots/courses.png) | ![Classes](docs/screenshots/classes.png) |
| ![Teachers](docs/screenshots/teachers.png) | ![Schedule](docs/screenshots/schedule.png) |
| ![Exams](docs/screenshots/exams.png) | ![Grades](docs/screenshots/grades.png) |
| ![Payments](docs/screenshots/payments.png) | ![Reports](docs/screenshots/reports.png) |

These are real captures of the running app (Electron under Linux, seeded demo data).

## Features

- Dashboard: welcome banner, live KPIs (students, courses, teachers, today's classes with change vs. last month), enrollment chart (this year vs. last year), popular courses, recent students, today's schedule with Ongoing / Upcoming / Done state, quick actions, global search and notifications.
- Students: add, edit, delete, search, filter by status and course, enroll in several courses (seat capacity is enforced), profile with fees, payments and grades, quick payment.
- Courses and teachers: fees, capacity, duration, colors and icons, teacher assignment.
- Classes and weekly schedule: room and teacher double-booking is rejected.
- Exams and grades: create exams, enter scores per student (limited to the exam maximum), grade overview with averages and letter grades.
- Payments: record payments (cash, card, bank transfer, mobile wallet), balances per student, summary cards, 80mm receipt printing.
- Reports: revenue by month and method, grade distribution, students by status, course overview, largest unpaid balances, date range.
- Export any table or report to PDF, Excel, CSV or JSON.
- Users with roles (admin, manager, user), backup and restore of the database, demo data reset, English and Arabic (RTL), light and dark theme.

## Data

SQLite with versioned migrations (`electron/db/migrations`). The database file is `app.db` in the Electron user data folder (`%APPDATA%/EduCenter` on Windows). A first run loads demo data: 248 students, 18 courses, 12 teachers, classes, exams, grades and payments. Settings > Demo data clears it or reloads it.

## Develop

```
npm install
npm run dev          # Vite + Electron
npm run lint && npm run typecheck && npm test
npm run dist         # Windows installer into ./release (run on Windows)
```

`npm test` needs better-sqlite3 built for Node: run `npm rebuild better-sqlite3` first (CI does this). Afterwards run `npx electron-rebuild -f -w better-sqlite3` to run the app again.

## Release

Push a tag like `v1.0.0`. The `Release (Windows)` workflow builds the installer on `windows-latest` and attaches it to a GitHub Release.

Built on [desktop-app-template](https://github.com/instinctai-dev/desktop-app-template).
