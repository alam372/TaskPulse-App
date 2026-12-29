import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';

export default function WorkModal({ isOpen, onClose, onSave, workToEdit }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setTitle(workToEdit?.title || '');
      setDescription(workToEdit?.description || '');
      setError('');
    }
  }, [workToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Work title is required.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await onSave({
        title: trimmedTitle,
        description: description.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save work.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="glass-panel modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            {workToEdit ? 'Edit Work' : 'Create New Work'}
          </h2>
          <button onClick={onClose} className="close-btn" disabled={loading}>
            <X size={20} />
          </button>
        </div>

        {error && (
          <div className="alert-banner alert-danger">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="work-title">Title</label>
            <input
              id="work-title"
              type="text"
              className="form-control"
              placeholder="e.g. Portfolio Website Launch"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              minLength={1}
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="work-description">Description (Optional)</label>
            <textarea
              id="work-description"
              className="form-control"
              placeholder="Add context or goals for this work..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              disabled={loading}
            ></textarea>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
            <button type="button" onClick={onClose} className="btn btn-secondary" disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Saving...' : workToEdit ? 'Save Changes' : 'Create Work'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
