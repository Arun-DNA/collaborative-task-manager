# Collaborative Task Manager

A full-stack task manager with JWT authentication, role-based access control, task activity logs, realtime updates, pagination-ready task lists, dark mode, and drag-and-drop status changes.

## Tech Stack

- Frontend: React, Vite, Tailwind CSS, React Context API, Socket.io client
- Backend: Node.js, Express, Mongoose, MongoDB, JWT, Socket.io
- Security: bcrypt password hashing, JWT sessions, RBAC middleware, Helmet, CORS, rate limiting

## Features

- Signup/login with JWT-based session storage
- Manager and user roles
- Managers can create, assign, edit, and delete tasks
- Users can view assigned tasks and update task status
- Dashboard shows assigned tasks and manager-created tasks
- Task page supports create/edit/delete, completion, and drag-and-drop status changes
- Activity logs are stored for task creation, updates, status changes, and deletion
- Realtime task refresh through WebSockets
- API pagination for task lists
- Dark mode toggle persisted in local storage

## Simple File Structure

The project is intentionally compact:

```text
server/src/server.js   # API, MongoDB models, auth, RBAC, tasks, logs, Socket.io
server/src/seed.js     # Demo users and demo tasks
client/src/App.jsx     # Full React app UI, auth state, dark mode, task board
client/src/main.jsx    # React entry point
client/src/index.css   # Tailwind and base styles
```

## Run Locally

1. Install dependencies:

```bash
npm run install:all
```

2. Start MongoDB:

```bash
docker compose up -d
```

3. Configure the API:

```bash
copy server\.env.example server\.env
```

Update `JWT_SECRET` in `server/.env` before using this outside local development. The default MongoDB URI is:

```env
MONGODB_URI=mongodb://localhost:27017/taskmanager
```

4. Seed demo accounts:

```bash
npm run seed --prefix server
```

5. Start the app:

```bash
npm run dev
```

The React app runs at `http://localhost:5173` and the API runs at `http://localhost:5000`.

Demo accounts after seeding:

- Manager: `manager@example.com` / `password123`
- User: `user@example.com` / `password123`

## API Overview

- `POST /api/auth/signup` creates an account and returns a token
- `POST /api/auth/login` returns a token
- `GET /api/auth/me` returns the current user
- `GET /api/users` lists assignable users for managers
- `GET /api/tasks?page=1&limit=12` lists visible tasks
- `GET /api/tasks/:id` returns a task with activity logs
- `POST /api/tasks` creates a task, manager only
- `PATCH /api/tasks/:id` edits a task or updates status
- `DELETE /api/tasks/:id` deletes a manager-owned task

## Role Rules

- Manager: can create tasks, assign them to users, edit tasks, delete tasks, and update task status.
- User: can view assigned tasks and update their assigned task status.

## AI Model Documentation

No AI feature is implemented in this application. AI was used only as a development assistant to generate and organize the code in this repository. The application does not call an AI model, store model prompts, or process user data with an AI service.

## Demo Walkthrough Write-Up

For a 5-minute demo, show:

1. Signup/login and explain JWT session handling.
2. Manager dashboard with assigned and created task lists.
3. Manager task creation, assignment, editing, deletion, and drag-and-drop status change.
4. User login showing restricted access and status-only task updates.
5. Dark mode and realtime update behavior with two browser windows.
6. Backend overview: RBAC middleware, Mongoose models, activity logs, and rate limiting.
