import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import AuthModal from './components/AuthModal.jsx';
import TodoStats from './components/TodoStats.jsx';
import TodoList from './components/TodoList.jsx';
import TodoModal from './components/TodoModal.jsx';
import { authAPI, todosAPI, logout } from './services/api.js';

// Reusable Protected Route Wrapper for authenticated routes
function ProtectedRoute({ user, children }) {
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

// Reusable Public Route Wrapper to prevent authenticated users from reaching login
function PublicRoute({ user, children }) {
  if (user) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function Dashboard({ user, onLogout }) {
  const [todos, setTodos] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [todoToEdit, setTodoToEdit] = useState(null);

  const fetchTodos = async () => {
    try {
      const todoList = await todosAPI.getTodos();
      setTodos(todoList || []);
    } catch (err) {
      console.error('Failed to load todos:', err);
      setTodos([]);
    }
  };

  useEffect(() => {
    fetchTodos();
  }, []);

  const handleToggleComplete = async (todo) => {
    try {
      await todosAPI.updateTodo(todo.id, {
        ...todo,
        complete: !todo.complete,
      });
      setTodos((prev) =>
        prev.map((item) => (item.id === todo.id ? { ...item, complete: !todo.complete } : item))
      );
    } catch (err) {
      alert(`Error updating task: ${err.message}`);
    }
  };

  const handleSaveTodo = async (todoData) => {
    if (todoToEdit) {
      await todosAPI.updateTodo(todoToEdit.id, todoData);
    } else {
      await todosAPI.createTodo(todoData);
    }
    await fetchTodos();
  };

  const handleDeleteTodo = async (id) => {
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    try {
      await todosAPI.deleteTodo(id);
      setTodos((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      alert(`Error deleting task: ${err.message}`);
    }
  };

  return (
    <div className="app-layout">
      <Navbar user={user} onLogout={onLogout} />

      <main className="dashboard-container">
        <TodoStats todos={todos} />

        <TodoList
          todos={todos}
          onToggleComplete={handleToggleComplete}
          onEdit={(todo) => { setTodoToEdit(todo); setIsModalOpen(true); }}
          onDelete={handleDeleteTodo}
          onOpenCreateModal={() => { setTodoToEdit(null); setIsModalOpen(true); }}
        />
      </main>

      <TodoModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveTodo}
        todoToEdit={todoToEdit}
      />
    </div>
  );
}

function AppRoutes() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const checkSession = async () => {
    setLoading(true);
    try {
      await todosAPI.getTodos();
      setUser({ username: 'User' });
    } catch (err) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkSession();

    const handleUnauthorized = () => {
      setUser(null);
      navigate('/login');
    };
    window.addEventListener('auth-unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth-unauthorized', handleUnauthorized);
  }, []);

  const handleAuthSuccess = (userData) => {
    setUser(userData || { username: 'User' });
    navigate('/dashboard');
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    navigate('/login');
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', color: '#94a3b8' }}>
          <div className="brand-icon" style={{ margin: '0 auto 1rem', width: '48px', height: '48px' }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/>
              <path d="m9 12 2 2 4-4"/>
            </svg>
          </div>
          <p>Loading TaskPulse...</p>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      {/* Public Routes (Accessible only when logged out) */}
      <Route
        path="/login"
        element={
          <PublicRoute user={user}>
            <AuthModal onAuthSuccess={handleAuthSuccess} />
          </PublicRoute>
        }
      />

      {/* Protected Routes (Accessible only when logged in) */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute user={user}>
            <Dashboard user={user} onLogout={handleLogout} />
          </ProtectedRoute>
        }
      />

      {/* Catch-all fallback */}
      <Route path="*" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
