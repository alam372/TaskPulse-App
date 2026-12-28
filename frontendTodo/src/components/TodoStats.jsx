import React from 'react';
import { ListTodo, Clock, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function TodoStats({ todos }) {
  const validTodos = (todos || []).filter((t) => t && typeof t === 'object');
  const total = validTodos.length;
  const pending = validTodos.filter((t) => !t.complete).length;
  const completed = validTodos.filter((t) => Boolean(t.complete)).length;
  const highPriority = validTodos.filter((t) => Number(t.priority) >= 4).length;

  return (
    <div className="stats-grid">
      <div className="glass-panel stat-card">
        <div className="stat-icon-wrapper stat-icon-primary">
          <ListTodo size={22} />
        </div>
        <div className="stat-info">
          <div className="stat-value">{total}</div>
          <div className="stat-label">Total Tasks</div>
        </div>
      </div>

      <div className="glass-panel stat-card">
        <div className="stat-icon-wrapper stat-icon-warning">
          <Clock size={22} />
        </div>
        <div className="stat-info">
          <div className="stat-value">{pending}</div>
          <div className="stat-label">In Progress</div>
        </div>
      </div>

      <div className="glass-panel stat-card">
        <div className="stat-icon-wrapper stat-icon-success">
          <CheckCircle2 size={22} />
        </div>
        <div className="stat-info">
          <div className="stat-value">{completed}</div>
          <div className="stat-label">Completed</div>
        </div>
      </div>

      <div className="glass-panel stat-card">
        <div className="stat-icon-wrapper stat-icon-danger">
          <AlertTriangle size={22} />
        </div>
        <div className="stat-info">
          <div className="stat-value">{highPriority}</div>
          <div className="stat-label">High Priority</div>
        </div>
      </div>
    </div>
  );
}
