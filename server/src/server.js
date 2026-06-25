const http = require("http");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { Server } = require("socket.io");
require("dotenv").config();

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["manager", "user"], default: "user" },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

userSchema.pre("save", async function hashPassword(next) {
  if (this.isModified("passwordHash")) this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
  next();
});

userSchema.methods.verifyPassword = function verifyPassword(password) {
  return bcrypt.compare(password, this.passwordHash);
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return { id: this.id, name: this.name, email: this.email, role: this.role };
};

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: null },
    status: { type: String, enum: ["todo", "in_progress", "completed"], default: "todo" },
    priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    dueDate: { type: Date, default: null },
    createdById: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    assignedToId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.createdById = String(ret.createdById);
        ret.assignedToId = String(ret.assignedToId);
        if (ret.dueDate) ret.dueDate = ret.dueDate.toISOString().slice(0, 10);
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

taskSchema.virtual("creator", { ref: "User", localField: "createdById", foreignField: "_id", justOne: true });
taskSchema.virtual("assignee", { ref: "User", localField: "assignedToId", foreignField: "_id", justOne: true });

const activityLogSchema = new mongoose.Schema(
  {
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: "Task", required: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, required: true },
    metadata: { type: Object, default: {} },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

const User = mongoose.model("User", userSchema);
const Task = mongoose.model("Task", taskSchema);
const ActivityLog = mongoose.model("ActivityLog", activityLogSchema);

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" },
});

app.set("io", io);
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 250, standardHeaders: true, legacyHeaders: false }));

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

async function authenticate(req, res, next) {
  try {
    const token = req.headers.authorization?.startsWith("Bearer ") ? req.headers.authorization.slice(7) : null;
    if (!token) return res.status(401).json({ message: "Authentication required." });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ message: "Invalid session." });

    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token." });
  }
}

function requireManager(req, res, next) {
  if (req.user.role !== "manager") return res.status(403).json({ message: "Manager access required." });
  next();
}

function canReadTask(user, task) {
  return user.role === "manager" || String(task.assignedToId) === user.id || String(task.createdById) === user.id;
}

function canUpdateStatus(user, task) {
  return user.role === "manager" || String(task.assignedToId) === user.id;
}

async function logActivity(taskId, actorId, action, metadata = {}) {
  return ActivityLog.create({ taskId, actorId, action, metadata });
}

const taskUserFields = [
  { path: "creator", select: "name email role" },
  { path: "assignee", select: "name email role" },
];

const normalizeTask = (task) => task.toJSON();
const findTaskWithUsers = (id) => Task.findById(id).populate(taskUserFields);

app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.post("/api/auth/signup", async (req, res, next) => {
  try {
    const { name, email, password, role = "user" } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: "Name, email, and password are required." });
    if (!["manager", "user"].includes(role)) return res.status(400).json({ message: "Invalid role." });
    if (await User.findOne({ email: email.toLowerCase() })) return res.status(409).json({ message: "Email already exists." });

    const user = await User.create({ name, email: email.toLowerCase(), passwordHash: password, role });
    res.status(201).json({ token: signToken(user), user: user.toSafeJSON() });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    const user = await User.findOne({ email: String(req.body.email || "").toLowerCase() });
    if (!user || !(await user.verifyPassword(req.body.password || ""))) {
      return res.status(401).json({ message: "Invalid email or password." });
    }
    res.json({ token: signToken(user), user: user.toSafeJSON() });
  } catch (error) {
    next(error);
  }
});

app.get("/api/auth/me", authenticate, (req, res) => res.json({ user: req.user.toSafeJSON() }));

app.get("/api/users", authenticate, requireManager, async (_req, res, next) => {
  try {
    const users = await User.find({}, "name email role").sort({ name: 1 });
    res.json({ users: users.map((user) => user.toSafeJSON()) });
  } catch (error) {
    next(error);
  }
});

app.get("/api/tasks", authenticate, async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page || "1", 10), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || "12", 10), 1), 50);
    const where = req.user.role === "manager" ? {} : { assignedToId: req.user.id };
    if (["todo", "in_progress", "completed"].includes(req.query.status)) where.status = req.query.status;

    const [total, tasks] = await Promise.all([
      Task.countDocuments(where),
      Task.find(where).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate(taskUserFields),
    ]);

    res.json({ tasks: tasks.map(normalizeTask), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    next(error);
  }
});

app.get("/api/tasks/:id", authenticate, async (req, res, next) => {
  try {
    const task = await findTaskWithUsers(req.params.id);
    if (!task || !canReadTask(req.user, task)) return res.status(404).json({ message: "Task not found." });

    const logs = await ActivityLog.find({ taskId: task.id }).sort({ createdAt: -1 }).populate({ path: "actorId", select: "name email role" });
    const activityLogs = logs.map((log) => ({ ...log.toJSON(), actor: log.actorId?.toSafeJSON?.() || null }));
    res.json({ task: { ...normalizeTask(task), activityLogs } });
  } catch (error) {
    next(error);
  }
});

app.post("/api/tasks", authenticate, requireManager, async (req, res, next) => {
  try {
    const { title, description, assignedToId, priority, dueDate } = req.body;
    if (!title || !assignedToId) return res.status(400).json({ message: "Title and assignee are required." });
    if (!(await User.findById(assignedToId))) return res.status(400).json({ message: "Assigned user does not exist." });

    const task = await Task.create({
      title,
      description: description || null,
      assignedToId,
      priority,
      dueDate: dueDate || null,
      createdById: req.user.id,
    });

    await logActivity(task.id, req.user.id, "created", { assignedToId });
    const payload = normalizeTask(await findTaskWithUsers(task.id));
    io.emit("task:changed", { action: "created", task: payload });
    res.status(201).json({ task: payload });
  } catch (error) {
    next(error);
  }
});

app.patch("/api/tasks/:id", authenticate, async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task || !canReadTask(req.user, task)) return res.status(404).json({ message: "Task not found." });

    const allowed = {};
    if (req.user.role === "manager") {
      ["title", "description", "assignedToId", "priority", "dueDate"].forEach((field) => {
        if (field in req.body) allowed[field] = req.body[field];
      });
    }

    if ("status" in req.body) {
      if (!canUpdateStatus(req.user, task)) return res.status(403).json({ message: "You cannot update this task status." });
      if (!["todo", "in_progress", "completed"].includes(req.body.status)) return res.status(400).json({ message: "Invalid status." });
      allowed.status = req.body.status;
    }

    if (!Object.keys(allowed).length) return res.status(400).json({ message: "No permitted changes were supplied." });
    if ("title" in allowed && !allowed.title) return res.status(400).json({ message: "Title cannot be empty." });
    if (allowed.description === "") allowed.description = null;
    if (allowed.dueDate === "") allowed.dueDate = null;
    if (allowed.assignedToId && !(await User.findById(allowed.assignedToId))) {
      return res.status(400).json({ message: "Assigned user does not exist." });
    }

    const before = task.toJSON();
    task.set(allowed);
    await task.save();
    await logActivity(task.id, req.user.id, allowed.status && Object.keys(allowed).length === 1 ? "status_updated" : "updated", { before, after: allowed });

    const payload = normalizeTask(await findTaskWithUsers(task.id));
    io.emit("task:changed", { action: "updated", task: payload });
    res.json({ task: payload });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/tasks/:id", authenticate, requireManager, async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found." });
    await logActivity(task.id, req.user.id, "deleted", { title: task.title });
    await task.deleteOne();
    io.emit("task:changed", { action: "deleted", taskId: req.params.id });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

app.use((req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.path}` }));
app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ message: error.message || "Something went wrong." });
});

io.on("connection", (socket) => socket.emit("connected", { socketId: socket.id }));

async function start() {
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://localhost:27017/taskmanager");
  server.listen(process.env.PORT || 5000, () => console.log(`API listening on http://localhost:${process.env.PORT || 5000}`));
}

start().catch((error) => {
  console.error("Failed to start API", error);
  process.exit(1);
});
