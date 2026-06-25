const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
require("dotenv").config();

const userSchema = new mongoose.Schema(
  {
    name: String,
    email: { type: String, unique: true, lowercase: true },
    passwordHash: String,
    role: { type: String, enum: ["manager", "user"], default: "user" },
  },
  { timestamps: true }
);

const taskSchema = new mongoose.Schema(
  {
    title: String,
    description: String,
    status: { type: String, enum: ["todo", "in_progress", "completed"], default: "todo" },
    priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    dueDate: Date,
    createdById: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    assignedToId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const activityLogSchema = new mongoose.Schema(
  {
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: "Task" },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    action: String,
    metadata: Object,
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);
const Task = mongoose.model("Task", taskSchema);
const ActivityLog = mongoose.model("ActivityLog", activityLogSchema);

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://localhost:27017/taskmanager");
  await Promise.all([User.deleteMany({}), Task.deleteMany({}), ActivityLog.deleteMany({})]);

  const passwordHash = await bcrypt.hash("password123", 12);
  const manager = await User.create({ name: "Maya Manager", email: "manager@example.com", passwordHash, role: "manager" });
  const user = await User.create({ name: "Uma User", email: "user@example.com", passwordHash, role: "user" });

  const tasks = await Task.insertMany([
    {
      title: "Prepare sprint handoff",
      description: "Summarize open product items and owners before the Friday sync.",
      status: "in_progress",
      priority: "high",
      dueDate: "2026-06-30",
      createdById: manager.id,
      assignedToId: user.id,
    },
    {
      title: "Review onboarding checklist",
      description: "Confirm the checklist covers access, docs, and first-week rituals.",
      status: "todo",
      priority: "medium",
      dueDate: "2026-07-03",
      createdById: manager.id,
      assignedToId: user.id,
    },
  ]);

  await ActivityLog.insertMany(tasks.map((task) => ({ taskId: task.id, actorId: manager.id, action: "created", metadata: { seeded: true } })));

  console.log("Seeded demo users:");
  console.log("Manager: manager@example.com / password123");
  console.log("User: user@example.com / password123");
  await mongoose.disconnect();
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
