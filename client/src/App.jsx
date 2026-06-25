import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import {
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Moon,
  Pencil,
  Plus,
  Sun,
  Trash2,
  UserRoundCheck,
  Users,
  X,
} from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const statuses = ["todo", "in_progress", "completed"];
const emptyTask = { title: "", description: "", assignedToId: "", priority: "medium", dueDate: "" };
const AuthContext = createContext(null);
const ThemeContext = createContext(null);

async function apiRequest(path, options = {}) {
  const token = localStorage.getItem("task_manager_token");
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Request failed.");
  return data;
}

function formatStatus(status) {
  return { todo: "To do", in_progress: "In progress", completed: "Completed" }[status];
}

function priorityClass(priority) {
  return {
    low: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    medium: "bg-amber/20 text-amber-700 dark:text-amber",
    high: "bg-coral/15 text-coral",
  }[priority];
}

function ThemeProvider({ children }) {
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("task_manager_theme") === "dark");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem("task_manager_theme", darkMode ? "dark" : "light");
  }, [darkMode]);
  return <ThemeContext.Provider value={{ darkMode, setDarkMode }}>{children}</ThemeContext.Provider>;
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem("task_manager_user");
    return stored ? JSON.parse(stored) : null;
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("task_manager_token")));

  useEffect(() => {
    async function hydrateSession() {
      if (!localStorage.getItem("task_manager_token")) return setLoading(false);
      try {
        const data = await apiRequest("/api/auth/me");
        setUser(data.user);
        localStorage.setItem("task_manager_user", JSON.stringify(data.user));
      } catch {
        localStorage.removeItem("task_manager_token");
        localStorage.removeItem("task_manager_user");
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    hydrateSession();
  }, []);

  async function finishAuth(path, payload) {
    const data = await apiRequest(path, { method: "POST", body: JSON.stringify(payload) });
    localStorage.setItem("task_manager_token", data.token);
    localStorage.setItem("task_manager_user", JSON.stringify(data.user));
    setUser(data.user);
  }

  const value = {
    user,
    loading,
    login: (email, password) => finishAuth("/api/auth/login", { email, password }),
    signup: (payload) => finishAuth("/api/auth/signup", payload),
    logout: () => {
      localStorage.removeItem("task_manager_token");
      localStorage.removeItem("task_manager_user");
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function useAuth() {
  return useContext(AuthContext);
}

function useTheme() {
  return useContext(ThemeContext);
}

function AuthPage() {
  const { login, signup } = useAuth();
  const { darkMode, setDarkMode } = useTheme();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "user" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      mode === "login" ? await login(form.email, form.password) : await signup(form);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-ink dark:bg-slate-950 dark:text-white">
      <div className="grid min-h-screen lg:grid-cols-[1.1fr_0.9fr]">
        <section className="hidden bg-ink text-white lg:block">
          <div className="flex h-full flex-col justify-between p-10">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-mint">TaskFlow</p>
              <h1 className="mt-5 max-w-2xl text-5xl font-bold leading-tight">Coordinate work, protect access, and keep every task change visible.</h1>
            </div>
            <div className="grid gap-4">
              {["Manager-led assignment", "User status updates", "Realtime activity feed"].map((item) => (
                <div key={item} className="flex items-center gap-3 rounded-md border border-white/15 p-4">
                  <CheckCircle2 className="text-mint" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center px-4 py-10">
          <div className="w-full max-w-md">
            <div className="mb-8 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wide text-mint">TaskFlow</p>
                <h2 className="mt-2 text-3xl font-bold">{mode === "login" ? "Welcome back" : "Create account"}</h2>
              </div>
              <button onClick={() => setDarkMode(!darkMode)} className="rounded-md border border-slate-200 px-3 py-2 text-sm dark:border-slate-700">
                {darkMode ? "Light" : "Dark"}
              </button>
            </div>

            <div className="mb-5 grid grid-cols-2 rounded-md bg-slate-200 p-1 dark:bg-slate-800">
              {["login", "signup"].map((item) => (
                <button key={item} onClick={() => setMode(item)} className={`rounded px-4 py-2 text-sm font-semibold capitalize ${mode === item ? "bg-white shadow-sm dark:bg-slate-950" : "text-slate-600 dark:text-slate-300"}`}>
                  {item}
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="space-y-4">
              {mode === "signup" && <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" className="w-full rounded-md border border-slate-200 bg-white px-4 py-3 outline-none focus:border-mint dark:border-slate-700 dark:bg-slate-900" />}
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Email" className="w-full rounded-md border border-slate-200 bg-white px-4 py-3 outline-none focus:border-mint dark:border-slate-700 dark:bg-slate-900" />
              <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Password" className="w-full rounded-md border border-slate-200 bg-white px-4 py-3 outline-none focus:border-mint dark:border-slate-700 dark:bg-slate-900" />
              {mode === "signup" && (
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full rounded-md border border-slate-200 bg-white px-4 py-3 outline-none focus:border-mint dark:border-slate-700 dark:bg-slate-900">
                  <option value="user">User</option>
                  <option value="manager">Manager</option>
                </select>
              )}
              {error && <p className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
              <button disabled={busy} className="w-full rounded-md bg-mint px-4 py-3 font-bold text-white transition hover:bg-emerald-600 disabled:opacity-60">
                {busy ? "Working..." : mode === "login" ? "Log in" : "Sign up"}
              </button>
            </form>
            <div className="mt-5 rounded-md border border-slate-200 bg-white/70 p-4 text-sm dark:border-slate-700 dark:bg-slate-900/70">
              <p className="mb-3 font-semibold text-slate-700 dark:text-slate-200">Demo accounts</p>
              <div className="grid gap-2 text-slate-600 dark:text-slate-300 sm:grid-cols-2">
                <div className="rounded bg-slate-100 p-3 dark:bg-slate-950">
                  <p className="font-semibold text-mint">Manager</p>
                  <p className="break-all">manager@example.com</p>
                  <p>password123</p>
                </div>
                <div className="rounded bg-slate-100 p-3 dark:bg-slate-950">
                  <p className="font-semibold text-mint">User</p>
                  <p className="break-all">user@example.com</p>
                  <p>password123</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Layout({ currentPage, setCurrentPage, children }) {
  const { user, logout } = useAuth();
  const { darkMode, setDarkMode } = useTheme();
  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "tasks", label: "Tasks", icon: ClipboardList },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-ink dark:bg-slate-950 dark:text-slate-100">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-slate-200 bg-white px-4 py-5 dark:border-slate-800 dark:bg-slate-900 lg:block">
        <div className="mb-8 flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-md bg-mint text-white"><Users size={22} /></div>
          <div><p className="text-base font-bold">TaskFlow</p><p className="text-xs text-slate-500 dark:text-slate-400">Collaborative workspace</p></div>
        </div>
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return <button key={item.id} onClick={() => setCurrentPage(item.id)} className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium transition ${active ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}><Icon size={18} />{item.label}</button>;
          })}
        </nav>
      </aside>

      <main className="lg:pl-64">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-sm text-slate-500 dark:text-slate-400">Signed in as {user?.role}</p><h1 className="text-xl font-bold sm:text-2xl">{user?.name}</h1></div>
            <div className="flex items-center gap-2">
              <div className="flex rounded-md border border-slate-200 p-1 dark:border-slate-700 lg:hidden">
                {navItems.map((item) => <button key={item.id} onClick={() => setCurrentPage(item.id)} className={`rounded px-3 py-1.5 text-sm ${currentPage === item.id ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950" : ""}`}>{item.label}</button>)}
              </div>
              <button title="Toggle dark mode" onClick={() => setDarkMode(!darkMode)} className="grid h-10 w-10 place-items-center rounded-md border border-slate-200 dark:border-slate-700">{darkMode ? <Sun size={18} /> : <Moon size={18} />}</button>
              <button title="Log out" onClick={logout} className="grid h-10 w-10 place-items-center rounded-md bg-coral text-white"><LogOut size={18} /></button>
            </div>
          </div>
        </header>
        <div className="p-4 sm:p-6">{children}</div>
      </main>
    </div>
  );
}

function Dashboard({ tasks, user }) {
  const assigned = tasks.filter((task) => task.assignedToId === user.id);
  const created = tasks.filter((task) => task.createdById === user.id);
  const completed = assigned.filter((task) => task.status === "completed").length;
  const stats = [
    { label: "Assigned to me", value: assigned.length, icon: UserRoundCheck, tone: "bg-mint/15 text-emerald-700 dark:text-mint" },
    { label: "Open tasks", value: assigned.length - completed, icon: ListChecks, tone: "bg-coral/15 text-coral" },
    { label: "Completed", value: completed, icon: CheckCircle2, tone: "bg-slate-900/10 text-slate-900 dark:bg-white/10 dark:text-white" },
    { label: "Due soon", value: assigned.filter((task) => task.dueDate && task.status !== "completed").length, icon: CalendarClock, tone: "bg-amber/20 text-amber-700 dark:text-amber" },
  ];

  const rows = (items) => items.slice(0, 6).map((task) => (
    <div key={task.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 py-3 last:border-0 dark:border-slate-800">
      <div><p className="font-semibold">{task.title}</p><p className="text-sm text-slate-500 dark:text-slate-400">{formatStatus(task.status)} · {task.priority} priority</p></div>
      {task.dueDate && <span className="rounded bg-amber/20 px-2 py-1 text-xs font-semibold text-amber-700 dark:text-amber">{task.dueDate}</span>}
    </div>
  ));

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return <div key={stat.label} className="rounded-md border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><div className={`mb-4 grid h-10 w-10 place-items-center rounded-md ${stat.tone}`}><Icon size={20} /></div><p className="text-3xl font-bold">{stat.value}</p><p className="text-sm text-slate-500 dark:text-slate-400">{stat.label}</p></div>;
        })}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-md border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><h2 className="text-lg font-bold">Tasks assigned to me</h2><div className="mt-3">{assigned.length ? rows(assigned) : <p className="py-6 text-sm text-slate-500">No assigned tasks yet.</p>}</div></section>
        {user.role === "manager" && <section className="rounded-md border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><h2 className="text-lg font-bold">Tasks created by me</h2><div className="mt-3">{created.length ? rows(created) : <p className="py-6 text-sm text-slate-500">No created tasks yet.</p>}</div></section>}
      </div>
    </div>
  );
}

function TasksPage({ tasks, setTasks, user }) {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(emptyTask);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user.role === "manager") apiRequest("/api/users").then((data) => setUsers(data.users)).catch((err) => setError(err.message));
  }, [user.role]);

  const grouped = useMemo(() => statuses.reduce((acc, status) => ({ ...acc, [status]: tasks.filter((task) => task.status === status) }), {}), [tasks]);

  function resetForm() {
    setEditingId(null);
    setForm(emptyTask);
  }

  async function saveTask(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await apiRequest(editingId ? `/api/tasks/${editingId}` : "/api/tasks", { method: editingId ? "PATCH" : "POST", body: JSON.stringify(form) });
      setTasks((current) => current.some((task) => task.id === data.task.id) ? current.map((task) => task.id === data.task.id ? data.task : task) : [data.task, ...current]);
      resetForm();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(task, status) {
    if (task.status === status) return;
    const data = await apiRequest(`/api/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    setTasks((current) => current.map((item) => (item.id === data.task.id ? data.task : item)));
  }

  async function deleteTask(taskId) {
    await apiRequest(`/api/tasks/${taskId}`, { method: "DELETE" });
    setTasks((current) => current.filter((task) => task.id !== taskId));
  }

  function startEdit(task) {
    setEditingId(task.id);
    setForm({ title: task.title, description: task.description || "", assignedToId: task.assignedToId, priority: task.priority, dueDate: task.dueDate || "" });
  }

  return (
    <div className={user.role === "manager" ? "grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]" : "grid gap-6"}>
      {user.role === "manager" && (
        <section className="rounded-md border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">{editingId ? "Edit task" : "Create task"}</h2>{editingId && <button title="Cancel edit" onClick={resetForm} className="grid h-9 w-9 place-items-center rounded-md border border-slate-200 dark:border-slate-700"><X size={17} /></button>}</div>
          <form onSubmit={saveTask} className="space-y-3">
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Task title" className="w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-mint dark:border-slate-700 dark:bg-slate-950" />
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description" rows="4" className="w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-mint dark:border-slate-700 dark:bg-slate-950" />
            <select value={form.assignedToId} onChange={(e) => setForm({ ...form, assignedToId: e.target.value })} className="w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-mint dark:border-slate-700 dark:bg-slate-950">
              <option value="">Assign to</option>
              {users.map((member) => <option key={member.id} value={member.id}>{member.name} ({member.role})</option>)}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="rounded-md border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-mint dark:border-slate-700 dark:bg-slate-950"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select>
              <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="rounded-md border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-mint dark:border-slate-700 dark:bg-slate-950" />
            </div>
            {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
            <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-md bg-mint px-4 py-2.5 font-bold text-white disabled:opacity-60">{editingId ? <Check size={17} /> : <Plus size={17} />}{busy ? "Saving..." : editingId ? "Save changes" : "Create task"}</button>
          </form>
        </section>
      )}

      <section className="min-w-0 w-full">
        <div className="grid w-full gap-4 md:grid-cols-3">
          {statuses.map((status) => (
            <div key={status} onDragOver={(e) => e.preventDefault()} onDrop={(e) => updateStatus(JSON.parse(e.dataTransfer.getData("application/json")), status).catch((err) => setError(err.message))} className="min-h-[420px] min-w-0 rounded-md border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between"><h3 className="font-bold">{formatStatus(status)}</h3><span className="rounded bg-slate-100 px-2 py-1 text-xs font-bold dark:bg-slate-800">{grouped[status].length}</span></div>
              <div className="space-y-3">
                {grouped[status].map((task) => (
                  <article key={task.id} draggable onDragStart={(e) => e.dataTransfer.setData("application/json", JSON.stringify(task))} className="rounded-md border border-slate-200 bg-slate-50 p-4 shadow-sm dark:border-slate-700 dark:bg-slate-950">
                    <div className="mb-3 flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1"><h4 className="break-words font-bold">{task.title}</h4><p className="mt-1 line-clamp-3 break-words text-sm text-slate-500 dark:text-slate-400">{task.description || "No description."}</p></div><span className={`shrink-0 rounded px-2 py-1 text-xs font-bold ${priorityClass(task.priority)}`}>{task.priority}</span></div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400"><span>{task.assignee?.name || "Unassigned"}</span><span>{task.dueDate || "No due date"}</span></div>
                    <div className="mt-4 flex items-center gap-2">
                      {status !== "completed" && <button title="Mark completed" onClick={() => updateStatus(task, "completed").catch((err) => setError(err.message))} className="grid h-9 w-9 place-items-center rounded-md bg-mint text-white"><Check size={17} /></button>}
                      {user.role === "manager" && <><button title="Edit task" onClick={() => startEdit(task)} className="grid h-9 w-9 place-items-center rounded-md border border-slate-200 dark:border-slate-700"><Pencil size={16} /></button><button title="Delete task" onClick={() => deleteTask(task.id).catch((err) => setError(err.message))} className="grid h-9 w-9 place-items-center rounded-md bg-coral text-white"><Trash2 size={16} /></button></>}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function AppContent() {
  const { user, loading } = useAuth();
  const [currentPage, setCurrentPage] = useState("dashboard");
  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    apiRequest("/api/tasks?page=1&limit=50").then((data) => {
      setTasks(data.tasks);
      setPagination(data.pagination);
    }).catch((err) => setError(err.message));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const socket = io(API_URL, { transports: ["websocket"] });
    socket.on("task:changed", (event) => {
      setTasks((current) => {
        if (event.action === "deleted") return current.filter((task) => task.id !== event.taskId);
        const visible = user.role === "manager" || event.task.assignedToId === user.id || event.task.createdById === user.id;
        if (!visible) return current;
        return current.some((task) => task.id === event.task.id) ? current.map((task) => task.id === event.task.id ? event.task : task) : [event.task, ...current];
      });
    });
    return () => socket.disconnect();
  }, [user]);

  if (loading) return <div className="grid min-h-screen place-items-center bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-300">Loading session...</div>;
  if (!user) return <AuthPage />;

  return (
    <Layout currentPage={currentPage} setCurrentPage={setCurrentPage}>
      {error && <p className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">{error}</p>}
      {pagination && pagination.total > pagination.limit && <p className="mb-4 rounded-md border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">Showing first {pagination.limit} of {pagination.total} tasks.</p>}
      {currentPage === "dashboard" ? <Dashboard tasks={tasks} user={user} /> : <TasksPage tasks={tasks} setTasks={setTasks} user={user} />}
    </Layout>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}
