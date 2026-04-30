// MeetMind AI — components/TodoBoard.jsx
import React, { useState, useEffect } from 'react';
import { api } from '../api/client.js';
import { buildCalendarUrl } from '../utils/calendarUrl.js';
import toast from 'react-hot-toast';
import './TodoBoard.css';

const statusCols = ['open', 'done'];

export default function TodoBoard({ meetId, isOrganiser }) {
  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newTask, setNewTask] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editFields, setEditFields] = useState({});

  useEffect(() => {
    api.getTodos(meetId)
      .then(setTodos)
      .catch(err => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [meetId]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!newTask.trim()) return;
    try {
      const todo = await api.createTodo(meetId, { task: newTask.trim(), status: 'open' });
      setTodos(prev => [todo, ...prev]);
      setNewTask('');
      toast.success('Todo created');
    } catch (err) { toast.error(err.message); }
  }

  async function handleStatusToggle(todo) {
    const newStatus = todo.status === 'open' ? 'done' : 'open';
    try {
      const updated = await api.updateTodo(todo._id, { status: newStatus });
      setTodos(prev => prev.map(t => t._id === todo._id ? updated : t));
    } catch (err) { toast.error(err.message); }
  }

  async function handleSaveEdit(todoId) {
    try {
      const updated = await api.updateTodo(todoId, editFields);
      setTodos(prev => prev.map(t => t._id === todoId ? updated : t));
      setEditingId(null);
      toast.success('Todo updated');
    } catch (err) { toast.error(err.message); }
  }

  async function handleDelete(todoId) {
    if (!confirm('Delete this todo?')) return;
    try {
      await api.deleteTodo(todoId);
      setTodos(prev => prev.filter(t => t._id !== todoId));
      toast.success('Todo deleted');
    } catch (err) { toast.error(err.message); }
  }

  const open = todos.filter(t => t.status === 'open');
  const done = todos.filter(t => t.status === 'done');

  return (
    <div className="todo-board">
      {/* Create form */}
      {isOrganiser && (
        <form className="todo-create-form card" onSubmit={handleCreate}>
          <input
            className="input"
            placeholder="+ Add a task..."
            value={newTask}
            onChange={e => setNewTask(e.target.value)}
          />
          <button className="btn btn-primary" type="submit">Add</button>
        </form>
      )}

      {/* Kanban Columns */}
      <div className="todo-columns">
        {/* Open */}
        <div className="todo-column">
          <div className="col-header">
            <h2 className="col-title">📌 Open <span className="col-count">{open.length}</span></h2>
          </div>
          <div className="todo-list">
            {loading && [1,2,3].map(i => <div key={i} className="skeleton todo-skeleton" />)}
            {!loading && open.length === 0 && (
              <div className="col-empty">No open todos 🎉</div>
            )}
            {open.map(todo => (
              <TodoCard
                key={todo._id}
                todo={todo}
                isOrganiser={isOrganiser}
                editing={editingId === todo._id}
                editFields={editFields}
                onEditStart={() => { setEditingId(todo._id); setEditFields({ task: todo.task, assigneeName: todo.assigneeName || '', deadline: todo.deadline ? todo.deadline.slice(0,10) : '' }); }}
                onEditChange={(k, v) => setEditFields(f => ({ ...f, [k]: v }))}
                onEditSave={() => handleSaveEdit(todo._id)}
                onEditCancel={() => setEditingId(null)}
                onStatusToggle={() => handleStatusToggle(todo)}
                onDelete={() => handleDelete(todo._id)}
              />
            ))}
          </div>
        </div>

        {/* Done */}
        <div className="todo-column">
          <div className="col-header">
            <h2 className="col-title">✅ Done <span className="col-count">{done.length}</span></h2>
          </div>
          <div className="todo-list">
            {!loading && done.length === 0 && (
              <div className="col-empty">No completed todos yet</div>
            )}
            {done.map(todo => (
              <TodoCard
                key={todo._id}
                todo={todo}
                isOrganiser={isOrganiser}
                editing={false}
                onStatusToggle={() => handleStatusToggle(todo)}
                onDelete={() => handleDelete(todo._id)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function TodoCard({ todo, isOrganiser, editing, editFields = {}, onEditStart, onEditChange, onEditSave, onEditCancel, onStatusToggle, onDelete }) {
  const isOverdue = todo.deadline && new Date(todo.deadline) < new Date() && todo.status === 'open';
  const calUrl = buildCalendarUrl(todo.task, todo.deadline?.slice(0,10), todo.sourceQuote);

  return (
    <div className={`todo-card ${todo.status === 'done' ? 'todo-done' : ''} ${isOverdue ? 'todo-overdue' : ''}`}>
      {editing ? (
        <div className="todo-edit-form">
          <input className="input input-sm" value={editFields.task || ''} onChange={e => onEditChange('task', e.target.value)} placeholder="Task" />
          <input className="input input-sm" value={editFields.assigneeName || ''} onChange={e => onEditChange('assigneeName', e.target.value)} placeholder="Assignee" />
          <input className="input input-sm" type="date" value={editFields.deadline || ''} onChange={e => onEditChange('deadline', e.target.value)} />
          <div className="flex gap-1">
            <button className="btn btn-primary btn-sm" onClick={onEditSave}>Save</button>
            <button className="btn btn-secondary btn-sm" onClick={onEditCancel}>Cancel</button>
          </div>
        </div>
      ) : (
        <>
          <div className="todo-card-main">
            <input
              type="checkbox"
              className="todo-checkbox"
              checked={todo.status === 'done'}
              onChange={onStatusToggle}
              title={todo.status === 'done' ? 'Mark as open' : 'Mark as done'}
            />
            <div className="todo-content">
              <p className="todo-task">{todo.task}</p>
              <div className="todo-meta">
                {todo.assigneeName && (
                  <span className="todo-assignee">👤 {todo.assigneeName}</span>
                )}
                {todo.deadline && (
                  <span className={`todo-deadline ${isOverdue ? 'overdue' : ''}`}>
                    📅 {new Date(todo.deadline).toLocaleDateString()}
                    {isOverdue && ' (overdue)'}
                  </span>
                )}
                {todo.createdByAI && <span className="badge badge-ai">✦ AI</span>}
                {todo.confidence && todo.confidence !== 'high' && (
                  <span className={`confidence-dot ${todo.confidence}`} title={`Confidence: ${todo.confidence}`} />
                )}
              </div>
              {todo.sourceQuote && (
                <p className="todo-source">"{todo.sourceQuote.slice(0, 80)}…"</p>
              )}
            </div>
          </div>

          <div className="todo-actions">
            {todo.deadline && (
              <a className="btn btn-secondary btn-sm" href={calUrl} target="_blank" rel="noreferrer" title="Add to Google Calendar">
                📅
              </a>
            )}
            {isOrganiser && (
              <>
                <button className="btn btn-secondary btn-sm" onClick={onEditStart} title="Edit">✏</button>
                <button className="btn btn-danger btn-sm" onClick={onDelete} title="Delete">🗑</button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
