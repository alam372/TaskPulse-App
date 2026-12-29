import React, { useState, useEffect, useCallback } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useParams,
} from 'react-router-dom';
import { ArrowLeft, Edit2, FolderKanban } from 'lucide-react';
import Navbar from './components/Navbar.jsx';
import AuthModal from './components/AuthModal.jsx';
import WorkList from './components/WorkList.jsx';
import WorkModal from './components/WorkModal.jsx';
import TodoStats from './components/TodoStats.jsx';
import TodoList from './components/TodoList.jsx';
import TodoModal from './components/TodoModal.jsx';
import AiTaskModal from './components/AiTaskModal.jsx';
import { authAPI, worksAPI, todosAPI, logout } from './services/api.js';

function ProtectedRoute({ user, children }) {
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function PublicRoute({ user, children }) {
  if (user) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function WorksDashboard({ user, onLogout }) {
  const [works, setWorks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isWorkModalOpen, setIsWorkModalOpen] = useState(false);
  const [workToEdit, setWorkToEdit] = useState(null);
  const navigate = useNavigate();

  const fetchWorks = useCallback(async () => {
    setLoading(true);
    try {
      const list = await worksAPI.getWorks();
      setWorks(list || []);
    } catch (err) {
      console.error('Failed to load works:', err);
      setWorks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWorks();
  }, [fetchWorks]);

  const handleSaveWork = async (workData) => {
    if (workToEdit) {
      await worksAPI.updateWork(workToEdit.id, workData);
    } else {
      await worksAPI.createWork(workData);
    }
    await fetchWorks();
  };

  const handleDeleteWork = async (work) => {
    const confirmed = window.confirm(
      `Delete "${work.title}" and all of its tasks? This action cannot be undone.`
    );
    if (!confirmed) return;

    try {
      await worksAPI.deleteWork(work.id);
      setWorks((prev) => prev.filter((item) => item.id !== work.id));
    } catch (err) {
      alert(`Error deleting work: ${err.message}`);
    }
  };

  return (
    <div className="app-layout">
      <Navbar user={user} onLogout={onLogout} />

      <main className="dashboard-container">
        {loading ? (
          <div className="glass-panel empty-state">
            <p>Loading your works...</p>
          </div>
        ) : (
          <WorkList
            works={works}
            onOpenWork={(id) => navigate(`/works/${id}`)}
            onEdit={(work) => {
              setWorkToEdit(work);
              setIsWorkModalOpen(true);
            }}
            onDelete={handleDeleteWork}
            onOpenCreateModal={() => {
              setWorkToEdit(null);
              setIsWorkModalOpen(true);
            }}
          />
        )}
      </main>

      <WorkModal
        isOpen={isWorkModalOpen}
        onClose={() => setIsWorkModalOpen(false)}
        onSave={handleSaveWork}
        workToEdit={workToEdit}
      />
    </div>
  );
}

function WorkDetail({ user, onLogout }) {
  const { workId } = useParams();
  const navigate = useNavigate();

  const [work, setWork] = useState(null);
  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [isTodoModalOpen, setIsTodoModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isWorkModalOpen, setIsWorkModalOpen] = useState(false);
  const [todoToEdit, setTodoToEdit] = useState(null);

  const fetchWorkAndTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [workData, taskList] = await Promise.all([
        worksAPI.getWork(workId),
        worksAPI.getTasks(workId),
      ]);
      setWork(workData);
      setTodos(taskList || []);
    } catch (err) {
      setError(err.message || 'Could not load this work.');
      setWork(null);
      setTodos([]);
    } finally {
      setLoading(false);
    }
  }, [workId]);

  useEffect(() => {
    fetchWorkAndTasks();
  }, [fetchWorkAndTasks]);

  const refreshTasks = async () => {
    const taskList = await worksAPI.getTasks(workId);
    setTodos(taskList || []);
  };

  const handleToggleComplete = async (todo) => {
    try {
      await todosAPI.updateTodo(todo.id, {
        ...todo,
        complete: !todo.complete,
      });
      setTodos((prev) =>
        prev.map((item) =>
          item.id === todo.id ? { ...item, complete: !todo.complete } : item
        )
      );
    } catch (err) {
      alert(`Error updating task: ${err.message}`);
    }
  };

  const handleSaveTodo = async (todoData) => {
    if (todoToEdit) {
      await todosAPI.updateTodo(todoToEdit.id, todoData);
    } else {
      await worksAPI.createTask(workId, todoData);
    }
    await refreshTasks();
  };

  const handleAddBulkTodos = async (selectedTasks) => {
    await worksAPI.createTasksBulk(workId, selectedTasks);
    await refreshTasks();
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

  const handleSaveWork = async (workData) => {
    const updated = await worksAPI.updateWork(workId, workData);
    setWork(updated);
  };

  return (
    <div className="app-layout">
      <Navbar user={user} onLogout={onLogout} />

      <main className="dashboard-container">
        <button
          type="button"
          className="btn btn-secondary back-link-btn"
          onClick={() => navigate('/dashboard')}
        >
          <ArrowLeft size={16} />
          <span>Back to Works</span>
        </button>

        {loading ? (
          <div className="glass-panel empty-state">
            <p>Loading work tasks...</p>
          </div>
        ) : error || !work ? (
          <div className="glass-panel empty-state">
            <div className="empty-icon">
              <FolderKanban size={48} />
            </div>
            <h3 style={{ fontSize: '1.2rem', color: '#f8fafc', marginBottom: '0.5rem' }}>
              Work not found
            </h3>
            <p style={{ fontSize: '0.9rem', marginBottom: '1.25rem' }}>
              {error || 'This work may have been deleted or you do not have access to it.'}
            </p>
            <button onClick={() => navigate('/dashboard')} className="btn btn-primary">
              Return to Works
            </button>
          </div>
        ) : (
          <>
            <div className="glass-panel work-detail-header">
              <div>
                <div className="work-card-title-row">
                  <div className="work-icon-badge">
                    <FolderKanban size={20} />
                  </div>
                  <h1 className="page-title">{work.title}</h1>
                </div>
                {work.description && (
                  <p className="work-detail-desc">{work.description}</p>
                )}
              </div>

              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setIsWorkModalOpen(true)}
              >
                <Edit2 size={16} />
                <span>Edit Work</span>
              </button>
            </div>

            <TodoStats todos={todos} />

            <TodoList
              todos={todos}
              onToggleComplete={handleToggleComplete}
              onEdit={(todo) => {
                setTodoToEdit(todo);
                setIsTodoModalOpen(true);
              }}
              onDelete={handleDeleteTodo}
              onOpenCreateModal={() => {
                setTodoToEdit(null);
                setIsTodoModalOpen(true);
              }}
              onOpenAiModal={() => setIsAiModalOpen(true)}
            />
          </>
        )}
      </main>

      <WorkModal
        isOpen={isWorkModalOpen}
        onClose={() => setIsWorkModalOpen(false)}
        onSave={handleSaveWork}
        workToEdit={work}
      />

      <TodoModal
        isOpen={isTodoModalOpen}
        onClose={() => setIsTodoModalOpen(false)}
        onSave={handleSaveTodo}
        todoToEdit={todoToEdit}
      />

      <AiTaskModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        onAddTasks={handleAddBulkTodos}
        workId={workId}
        workTitle={work?.title}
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
      const userData = await authAPI.me();
      setUser(userData);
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

  const handleAuthSuccess = async (userData) => {
    try {
      const profile = await authAPI.me();
      setUser(profile);
    } catch (err) {
      setUser(userData || null);
    }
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
      <Route
        path="/login"
        element={
          <PublicRoute user={user}>
            <AuthModal onAuthSuccess={handleAuthSuccess} />
          </PublicRoute>
        }
      />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute user={user}>
            <WorksDashboard user={user} onLogout={handleLogout} />
          </ProtectedRoute>
        }
      />

      <Route
        path="/works/:workId"
        element={
          <ProtectedRoute user={user}>
            <WorkDetail user={user} onLogout={handleLogout} />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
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
