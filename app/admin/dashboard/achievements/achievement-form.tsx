'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createAchievement, updateAchievement } from '@/app/actions/achievements';
import { MediaPicker } from '@/app/admin/components/media-picker';
import type { AdminAchievement } from '@/lib/types';

interface Props {
  item?: AdminAchievement | null;
  itemId?: string;
}

interface FormState {
  error?: string;
  success?: boolean;
}

const init: FormState = {};

export function AchievementForm({ item, itemId }: Props) {
  const router = useRouter();
  const bound = itemId ? updateAchievement.bind(null, itemId) : createAchievement;
  const [state, action, pending] = useActionState(bound, init);
  const [published, setPublished] = useState(item?.published ?? true);

  useEffect(() => {
    if (!state.success) return;
    const timeout = window.setTimeout(() => router.push('/admin/dashboard/achievements'), 500);
    return () => window.clearTimeout(timeout);
  }, [router, state.success]);

  return (
    <form action={action}>
      {state.error && <div className="alert alert-error" role="alert">{state.error}</div>}
      {state.success && <div className="alert alert-success">Saved!</div>}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body">
          <div className="form-grid">
            <div className="field">
              <label htmlFor="ach-title">Title *</label>
              <input
                id="ach-title"
                name="title"
                defaultValue={item?.title}
                placeholder="e.g. AWS Certified Solutions Architect"
                required
                maxLength={160}
              />
            </div>
            <div className="field">
              <label htmlFor="ach-issuer">Issuer</label>
              <input
                id="ach-issuer"
                name="issuer"
                defaultValue={item?.issuer}
                placeholder="e.g. Amazon Web Services"
                maxLength={160}
              />
            </div>
            <div className="field">
              <label htmlFor="ach-category">Category</label>
              <input
                id="ach-category"
                name="category"
                defaultValue={item?.category}
                placeholder="Certification, Award, Milestone…"
                maxLength={80}
              />
            </div>
            <div className="field">
              <label htmlFor="ach-date">Issue date</label>
              <input
                id="ach-date"
                name="issueDate"
                defaultValue={item?.issueDate}
                placeholder="2025 or Mar 2025"
                maxLength={40}
              />
            </div>
            <div className="field">
              <label htmlFor="ach-credential-id">Credential ID</label>
              <input
                id="ach-credential-id"
                name="credentialId"
                defaultValue={item?.credentialId}
                placeholder="Optional verification ID"
                maxLength={160}
              />
            </div>
            <div className="field">
              <label htmlFor="ach-credential-url">Credential URL</label>
              <input
                id="ach-credential-url"
                name="credentialUrl"
                type="url"
                defaultValue={item?.credentialUrl}
                placeholder="https://…"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="ach-description">Description</label>
            <textarea
              id="ach-description"
              name="description"
              defaultValue={item?.description}
              rows={3}
              maxLength={2000}
              placeholder="Short context shown with the achievement."
            />
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header">
          <span className="card-title">Media</span>
        </div>
        <div className="card-body">
          <div className="form-grid">
            <MediaPicker
              name="image"
              label="Badge / certificate image"
              hint="Square or landscape badge works best."
              value={item?.image}
              accept="image/*"
            />
            <MediaPicker
              name="pdfUrl"
              label="Certificate PDF (optional)"
              hint="Upload the certificate document if available."
              value={item?.pdfUrl}
              accept="application/pdf,.pdf"
            />
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body">
          <div className="form-grid">
            <div className="field" style={{ maxWidth: 160 }}>
              <label htmlFor="ach-order">Order</label>
              <input id="ach-order" type="number" name="order" defaultValue={item?.order ?? 0} />
            </div>
            <div className="field" style={{ maxWidth: 220 }}>
              <label htmlFor="ach-published">Visibility</label>
              <label className="toggle" htmlFor="ach-published">
                <input
                  id="ach-published"
                  type="checkbox"
                  name="published"
                  value="true"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                />
                <span className="toggle-track" aria-hidden="true" />
                <span style={{ marginLeft: 8, color: 'var(--text-2)' }}>
                  {published ? 'Published' : 'Hidden'}
                </span>
              </label>
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'Saving…' : 'Save'}
        </button>
        <Link href="/admin/dashboard/achievements" className="btn btn-secondary">
          Cancel
        </Link>
      </div>
    </form>
  );
}
