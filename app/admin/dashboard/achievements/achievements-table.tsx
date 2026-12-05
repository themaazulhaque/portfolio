'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { deleteAchievement, toggleAchievementPublished } from '@/app/actions/achievements';
import type { AdminAchievement } from '@/lib/types';

function formatDate(value?: string): string {
  return value && value.trim() ? value : '—';
}

export function AchievementsTable({ initialItems }: { initialItems: AdminAchievement[] }) {
  const [items, setItems] = useState(initialItems);
  const [error, setError] = useState('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function handleDelete(item: AdminAchievement) {
    if (!confirm(`Delete “${item.title}”? This cannot be undone.`)) return;
    setError('');
    setPendingId(item._id);
    startTransition(async () => {
      const result = await deleteAchievement(item._id);
      if (result.error) {
        setError(result.error);
      } else {
        setItems((prev) => prev.filter((x) => x._id !== item._id));
      }
      setPendingId(null);
    });
  }

  function handleToggle(item: AdminAchievement) {
    const next = !item.published;
    setError('');
    setPendingId(item._id);
    setItems((prev) =>
      prev.map((x) => (x._id === item._id ? { ...x, published: next } : x))
    );
    startTransition(async () => {
      const result = await toggleAchievementPublished(item._id, next);
      if (result.error) {
        setError(result.error);
        setItems((prev) =>
          prev.map((x) => (x._id === item._id ? { ...x, published: item.published } : x))
        );
      }
      setPendingId(null);
    });
  }

  if (!items.length) {
    return (
      <div className="empty">
        <div className="empty-icon">◆</div>
        <div className="empty-text">No achievements yet</div>
        <div className="empty-hint">Add credentials, awards or milestones to show them on the site.</div>
      </div>
    );
  }

  return (
    <div>
      {error && <div className="alert alert-error" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Issuer</th>
              <th>Category</th>
              <th>Date</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item._id}>
                <td style={{ fontWeight: 600 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {item.image ? (
                      <img
                        src={item.image}
                        alt=""
                        width={40}
                        height={40}
                        style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border)' }}
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        style={{ width: 40, height: 40, borderRadius: 6, border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-3)' }}
                      >
                        ◆
                      </span>
                    )}
                    <span>{item.title}</span>
                  </div>
                </td>
                <td style={{ color: 'var(--text-2)' }}>{item.issuer || '—'}</td>
                <td style={{ color: 'var(--text-2)' }}>{item.category || '—'}</td>
                <td style={{ color: 'var(--text-2)' }}>{formatDate(item.issueDate)}</td>
                <td>
                  <button
                    type="button"
                    className={`badge ${item.published ? 'badge-green' : 'badge-gray'}`}
                    onClick={() => handleToggle(item)}
                    disabled={pendingId === item._id}
                    aria-pressed={item.published}
                    title={item.published ? 'Click to hide' : 'Click to publish'}
                    style={{ cursor: 'pointer' }}
                  >
                    {item.published ? 'Published' : 'Hidden'}
                  </button>
                </td>
                <td>
                  <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                    <Link href={`/admin/dashboard/achievements/${item._id}`} className="btn btn-ghost btn-sm">
                      Edit
                    </Link>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDelete(item)}
                      disabled={pendingId === item._id}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
