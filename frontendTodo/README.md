# TaskPulse - Standalone React Frontend (`frontendTodo`)

Industry-standard decoupled React + Vite frontend for the FastAPI TodoApp.

## 🚀 Architecture Setup

- **Backend Location**: `../TodoApp` (FastAPI + PostgreSQL / SQLite + SQLAlchemy)
- **Frontend Location**: `./frontendTodo` (React 18 + Vite + Lucide Icons)

---

## 🛠️ How to Run

### Step 1: Start FastAPI Backend
In your terminal, navigate to the `TodoApp` directory and run:

```bash
cd c:/Users/firdo/Documents/fastapi/TodoApp
uvicorn main:app --reload --port 8000
```

- API Base URL: `http://localhost:8000`
- Interactive Docs: `http://localhost:8000/docs`

### Step 2: Start React Frontend
In a separate terminal, navigate to `frontendTodo` and run:

```bash
cd c:/Users/firdo/Documents/fastapi/frontendTodo
npm install
npm run dev
```

- React Application: `http://localhost:5173`

---

## ✨ Features
- **JWT Authentication**: Login, Registration with role selection, automatic token storage and headers injection.
- **Glassmorphic Modern UI**: Glass cards, vibrant stats dashboard, custom checkboxes, priority badges.
- **Full CRUD Todo Management**: Create, Read, Update, Delete with real-time state sync.
- **Advanced Filtering**: Instant search, status filter tabs (All, Pending, Completed), and priority filters.
