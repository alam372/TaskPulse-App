import React, { useState } from 'react';
import { Search, Plus, Edit2, Trash2, ClipboardList, Sparkles } from 'lucide-react';

export default function TodoList({
  todos,
  onToggleComplete,
  onEdit,
  onDelete,
  onOpenCreateModal,
  onOpenAiModal,
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // 'all', 'pending', 'completed'
  const [priorityFilter, setPriorityFilter] = useState('all');

  const filteredTodos = todos.filter((todo) => {
    const matchesSearch =
      todo.title.toLowerCase().includes(search.toLowerCase()) ||
      (todo.description && todo.description.toLowerCase().includes(search.toLowerCase()));

    const matchesStatus =
      filter === 'all'
        ? true
        : filter === 'completed'
        ? todo.complete
        : !todo.complete;

    const matchesPriority =
      priorityFilter === 'all'
        ? true
        : priorityFilter === 'high'
        ? todo.priority >= 4
        : priorityFilter === 'medium'
        ? todo.priority === 3
        : todo.priority <= 2;

    return matchesSearch && matchesStatus && matchesPriority;
  });

  const getPriorityLabel = (priority) => {
    if (priority >= 4) return { label: 'High', className: 'priority-high' };
    if (priority === 3) return { label: 'Medium', className: 'priority-medium' };
    return { label: 'Low', className: 'priority-low' };
  };

  return (
    <div>
      <div className="toolbar">
        <div className="search-box">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <select
            className="form-control"
            style={{ width: 'auto', padding: '0.5rem 0.9rem', fontSize: '0.88rem' }}
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="all">All Priorities</option>
            <option value="high">High Priority (4-5)</option>
            <option value="medium">Medium Priority (3)</option>
            <option value="low">Low Priority (1-2)</option>
          </select>

          <div className="filter-tabs">
            <button
              className={`tab-btn ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              All
            </button>
            <button
              className={`tab-btn ${filter === 'pending' ? 'active' : ''}`}
              onClick={() => setFilter('pending')}
            >
              Pending
            </button>
            <button
              className={`tab-btn ${filter === 'completed' ? 'active' : ''}`}
              onClick={() => setFilter('completed')}
            >
              Completed
            </button>
          </div>

          <button onClick={onOpenAiModal} className="btn btn-ai">
            <Sparkles size={18} />
            <span>AI Generate</span>
          </button>

          <button onClick={onOpenCreateModal} className="btn btn-primary">
            <Plus size={18} />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {filteredTodos.length === 0 ? (
        <div className="glass-panel empty-state">
          <div className="empty-icon">
            <ClipboardList size={48} />
          </div>
          <h3 style={{ fontSize: '1.2rem', color: '#f8fafc', marginBottom: '0.5rem' }}>No tasks found</h3>
          <p style={{ fontSize: '0.9rem' }}>
            {search || filter !== 'all' || priorityFilter !== 'all'
              ? 'Try adjusting your filters or search terms.'
              : 'Click "New Task" above to create your first task!'}
          </p>
        </div>
      ) : (
        <div className="todo-list">
          {filteredTodos.map((todo) => {
            const priorityBadge = getPriorityLabel(todo.priority);
            return (
              <div
                key={todo.id}
                className={`glass-card todo-card ${todo.complete ? 'completed' : ''}`}
              >
                <label className="custom-checkbox">
                  <input
                    type="checkbox"
                    checked={todo.complete}
                    onChange={() => onToggleComplete(todo)}
                  />
                  <span className="checkmark"></span>
                </label>

                <div className="todo-body">
                  <div className="todo-header-row">
                    <span className="todo-title">{todo.title}</span>
                    <span className={`priority-badge ${priorityBadge.className}`}>
                      Priority {todo.priority} • {priorityBadge.label}
                    </span>
                  </div>
                  {todo.description && (
                    <p className="todo-desc">{todo.description}</p>
                  )}
                </div>

                <div className="todo-actions">
                  <button
                    onClick={() => onEdit(todo)}
                    className="btn-icon"
                    title="Edit Task"
                  >
                    <Edit2 size={16} />
                  </button>
                  <button
                    onClick={() => onDelete(todo.id)}
                    className="btn-icon"
                    style={{ color: '#f43f5e' }}
                    title="Delete Task"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
