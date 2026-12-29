import React, { useState, useEffect } from 'react';
import { X, Sparkles, Loader2, ArrowLeft, RefreshCw, Plus } from 'lucide-react';
import { worksAPI } from '../services/api.js';

export default function AiTaskModal({ isOpen, onClose, onAddTasks, workId, workTitle }) {
  const [description, setDescription] = useState('');
  const [generatedTasks, setGeneratedTasks] = useState([]);
  const [selectedIndices, setSelectedIndices] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setDescription('');
      setGeneratedTasks([]);
      setSelectedIndices(new Set());
      setLoading(false);
      setSaving(false);
      setError('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const hasResults = generatedTasks.length > 0;
  const allSelected = hasResults && selectedIndices.size === generatedTasks.length;

  const getPriorityBadge = (priority) => {
    if (priority >= 4) return { label: 'High', className: 'priority-high' };
    if (priority === 3) return { label: 'Medium', className: 'priority-medium' };
    return { label: 'Low', className: 'priority-low' };
  };

  const handleGenerate = async (e) => {
    if (e) e.preventDefault();
    const trimmed = description.trim();
    if (!trimmed) return;

    setLoading(true);
    setError('');
    try {
      const result = await worksAPI.generateTasks(workId, trimmed);
      const tasks = Array.isArray(result?.tasks) ? result.tasks : [];
      if (tasks.length === 0) {
        setError('The LLM did not return any tasks. Try adding more detail to your description.');
        return;
      }
      setGeneratedTasks(tasks);
      setSelectedIndices(new Set(tasks.map((_, index) => index)));
    } catch (err) {
      setError(err.message || 'Failed to generate tasks.');
    } finally {
      setLoading(false);
    }
  };

  const toggleTask = (index) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIndices(new Set());
    } else {
      setSelectedIndices(new Set(generatedTasks.map((_, index) => index)));
    }
  };

  const handleAddSelected = async () => {
    const tasksToAdd = generatedTasks.filter((_, index) => selectedIndices.has(index));
    if (tasksToAdd.length === 0) return;

    setSaving(true);
    setError('');
    try {
      await onAddTasks(tasksToAdd);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save selected tasks.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="glass-panel modal-content modal-content-wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title ai-modal-title">
            <Sparkles size={20} className="ai-sparkle-icon" />
            <span>{hasResults ? 'Select Generated Tasks' : 'Generate Tasks with AI'}</span>
          </h2>
          <button onClick={onClose} className="close-btn" disabled={loading || saving}>
            <X size={20} />
          </button>
        </div>

        {error && (
          <div className="alert-banner alert-danger">
            <span>{error}</span>
          </div>
        )}

        {!hasResults ? (
          <form onSubmit={handleGenerate}>
            <div className="form-group">
              <label htmlFor="ai-task-description">Describe your goal or project</label>
              <textarea
                id="ai-task-description"
                className="form-control"
                placeholder="e.g. Plan a weekend launch for my portfolio site including design polish, SEO tags, mobile testing, and deploying to production."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={5}
                required
                minLength={1}
                disabled={loading}
              />
              <p className="ai-helper-text">
                {workTitle
                  ? `Tasks will be generated specifically for "${workTitle}" and you can choose which ones to add.`
                  : 'The LLM will break your description into structured tasks with priorities so you can pick which ones to add.'}
              </p>
            </div>

            <div className="ai-modal-footer">
              <button
                type="button"
                onClick={onClose}
                className="btn btn-secondary"
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-ai"
                disabled={loading || !description.trim()}
              >
                {loading ? (
                  <>
                    <Loader2 size={18} className="spin" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={18} />
                    <span>Generate Tasks</span>
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <div>
            <div className="ai-selection-bar">
              <span className="ai-selection-count">
                {selectedIndices.size} of {generatedTasks.length} tasks selected
              </span>
              <div className="ai-selection-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={toggleAll}
                  disabled={loading || saving}
                >
                  {allSelected ? 'Deselect All' : 'Select All'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleGenerate()}
                  disabled={loading || saving}
                >
                  {loading ? (
                    <Loader2 size={14} className="spin" />
                  ) : (
                    <RefreshCw size={14} />
                  )}
                  <span>Regenerate</span>
                </button>
              </div>
            </div>

            <div className="ai-task-list">
              {generatedTasks.map((task, index) => {
                const isSelected = selectedIndices.has(index);
                const priorityBadge = getPriorityBadge(task.priority);
                return (
                  <label
                    key={`${task.title}-${index}`}
                    className={`glass-card ai-task-card ${isSelected ? 'selected' : 'excluded'}`}
                  >
                    <div className="custom-checkbox">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleTask(index)}
                        disabled={saving}
                      />
                      <span className="checkmark"></span>
                    </div>

                    <div className="todo-body">
                      <div className="todo-header-row ai-task-header">
                        <span className="todo-title">{task.title}</span>
                        <span className={`priority-badge ${priorityBadge.className}`}>
                          Priority {task.priority} • {priorityBadge.label}
                        </span>
                      </div>
                      <p className="todo-desc">{task.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="ai-modal-footer ai-modal-footer-split">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setGeneratedTasks([]);
                  setSelectedIndices(new Set());
                  setError('');
                }}
                disabled={loading || saving}
              >
                <ArrowLeft size={16} />
                <span>Edit Description</span>
              </button>

              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn btn-secondary"
                  disabled={loading || saving}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleAddSelected}
                  disabled={loading || saving || selectedIndices.size === 0}
                >
                  {saving ? (
                    <>
                      <Loader2 size={16} className="spin" />
                      <span>Adding...</span>
                    </>
                  ) : (
                    <>
                      <Plus size={16} />
                      <span>Add Selected ({selectedIndices.size})</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
