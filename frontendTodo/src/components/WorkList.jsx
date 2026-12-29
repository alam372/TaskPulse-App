import React, { useState } from 'react';
import { Search, Plus, FolderKanban, Edit2, Trash2, ArrowRight } from 'lucide-react';

export default function WorkList({ works, onOpenWork, onEdit, onDelete, onOpenCreateModal }) {
  const [search, setSearch] = useState('');

  const filteredWorks = (works || []).filter((work) => {
    const query = search.toLowerCase();
    return (
      work.title.toLowerCase().includes(query) ||
      (work.description && work.description.toLowerCase().includes(query))
    );
  });

  return (
    <div>
      <div className="work-section-header">
        <div>
          <h1 className="page-title">Your Works</h1>
          <p className="page-subtitle">Select a work to view, organize, or AI-generate its tasks.</p>
        </div>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            placeholder="Search works..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <button onClick={onOpenCreateModal} className="btn btn-primary">
          <Plus size={18} />
          <span>New Work</span>
        </button>
      </div>

      {filteredWorks.length === 0 ? (
        <div className="glass-panel empty-state">
          <div className="empty-icon">
            <FolderKanban size={48} />
          </div>
          <h3 style={{ fontSize: '1.2rem', color: '#f8fafc', marginBottom: '0.5rem' }}>
            {search ? 'No matching works' : 'No works yet'}
          </h3>
          <p style={{ fontSize: '0.9rem', marginBottom: '1.25rem' }}>
            {search
              ? 'Try a different search term.'
              : 'Create your first Work to start organizing tasks inside it.'}
          </p>
          {!search && (
            <button onClick={onOpenCreateModal} className="btn btn-primary">
              <Plus size={18} />
              <span>Create First Work</span>
            </button>
          )}
        </div>
      ) : (
        <div className="work-grid">
          {filteredWorks.map((work) => {
            const total = Number(work.total_tasks || 0);
            const completed = Number(work.completed_tasks || 0);
            const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

            return (
              <div
                key={work.id}
                className="glass-card work-card"
                onClick={() => onOpenWork(work.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenWork(work.id);
                  }
                }}
              >
                <div className="work-card-header">
                  <div className="work-card-title-row">
                    <div className="work-icon-badge">
                      <FolderKanban size={20} />
                    </div>
                    <h3 className="work-card-title">{work.title}</h3>
                  </div>

                  <div className="todo-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onEdit(work)}
                      className="btn-icon"
                      title="Edit Work"
                    >
                      <Edit2 size={15} />
                    </button>
                    <button
                      onClick={() => onDelete(work)}
                      className="btn-icon"
                      style={{ color: '#f43f5e' }}
                      title="Delete Work"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <p className="work-card-desc">
                  {work.description || 'No description provided.'}
                </p>

                <div className="work-progress-block">
                  <div className="work-progress-meta">
                    <span>
                      {total === 0 ? 'No tasks yet' : `${completed}/${total} completed`}
                    </span>
                    <span className="work-progress-pct">{total > 0 ? `${percent}%` : ''}</span>
                  </div>
                  <div className="work-progress-track">
                    <div
                      className="work-progress-fill"
                      style={{ width: `${percent}%` }}
                    ></div>
                  </div>
                </div>

                <div className="work-card-footer">
                  <span className="work-open-link">
                    <span>Open tasks</span>
                    <ArrowRight size={15} />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
