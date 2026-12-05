'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { updateAbout } from '@/app/actions/about';
import { MediaPicker } from '@/app/admin/components/media-picker';

interface IAbout {
  kicker?: string;
  ghostWord?: string;
  heading?: string;
  statementLead?: string;
  statementAccent?: string;
  statementTail?: string;
  paragraphs?: string[];
  focus?: string;
  portrait?: string;
  portraitAlt?: string;
  portraitCaption?: string;
  published?: boolean;
}

interface Props {
  item?: IAbout | null;
}

const DEFAULTS: Required<Pick<IAbout, 'kicker' | 'ghostWord' | 'heading' | 'statementLead' | 'statementAccent' | 'statementTail' | 'focus' | 'portraitCaption'>> = {
  kicker: 'Profile',
  ghostWord: 'PROFILE',
  heading: 'About',
  statementLead: 'Maazul is a software and AI engineer who',
  statementAccent: 'designs, builds, and ships',
  statementTail: 'products that move fast and feel quiet.',
  focus: 'AI Products · Web platforms',
  portraitCaption: 'Portrait · Frame 150',
};

const init = {};

export function AboutForm({ item }: Props) {
  const router = useRouter();
  const [state, action, pending] = useActionState(updateAbout, init);
  const [published, setPublished] = useState(item?.published ?? true);
  const paragraphs = item?.paragraphs?.filter(Boolean) ?? [];
  const [paragraphsRaw, setParagraphsRaw] = useState(paragraphs.join('\n') || '');

  useEffect(() => {
    if (!state.success) return;
    const timeout = window.setTimeout(() => router.push('/admin/dashboard/about'), 600);
    return () => window.clearTimeout(timeout);
  }, [router, state.success]);

  return (
    <form action={action}>
      {state.error && <div className="alert alert-error" role="alert">{state.error}</div>}
      {state.success && <div className="alert alert-success">About content saved!</div>}

      {/* PORTRAIT */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><span className="card-title">Profile Image</span></div>
        <div className="card-body">
          <MediaPicker
            name="portrait"
            label="Portrait image"
            value={item?.portrait}
            hint="Shown in the About section. Keep it portrait-shaped for the best result."
          />
          <div className="field">
            <label htmlFor="about-portrait-alt">Alternative text</label>
            <input
              id="about-portrait-alt"
              name="portraitAlt"
              defaultValue={item?.portraitAlt ?? ''}
              placeholder="Maazul Haque — portrait"
              maxLength={200}
            />
          </div>
          <div className="field">
            <label htmlFor="about-portrait-caption">Caption</label>
            <input
              id="about-portrait-caption"
              name="portraitCaption"
              defaultValue={item?.portraitCaption ?? DEFAULTS.portraitCaption}
              placeholder="Portrait · Frame 150"
              maxLength={200}
            />
          </div>
        </div>
      </div>

      {/* HEADINGS */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><span className="card-title">Section Headings</span></div>
        <div className="card-body">
          <div className="form-grid">
            <div className="field">
              <label htmlFor="about-kicker">Kicker</label>
              <input
                id="about-kicker"
                name="kicker"
                defaultValue={item?.kicker ?? DEFAULTS.kicker}
                placeholder="Profile"
                maxLength={60}
              />
            </div>
            <div className="field">
              <label htmlFor="about-heading">Heading</label>
              <input
                id="about-heading"
                name="heading"
                defaultValue={item?.heading ?? DEFAULTS.heading}
                placeholder="About"
                maxLength={120}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="about-ghost">Oversized background word</label>
            <input
              id="about-ghost"
              name="ghostWord"
              defaultValue={item?.ghostWord ?? DEFAULTS.ghostWord}
              placeholder="PROFILE"
              maxLength={60}
            />
          </div>
        </div>
      </div>

      {/* STATEMENT */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><span className="card-title">Statement</span></div>
        <div className="card-body">
          <p style={{ fontSize: 13, color: 'var(--text-3)', marginTop: 0, marginBottom: 12 }}>
            The middle line is rendered in the display serif as a highlight.
          </p>
          <div className="field">
            <label htmlFor="about-lead">First line</label>
            <input
              id="about-lead"
              name="statementLead"
              defaultValue={item?.statementLead ?? DEFAULTS.statementLead}
              maxLength={400}
            />
          </div>
          <div className="field">
            <label htmlFor="about-accent">Highlighted line</label>
            <input
              id="about-accent"
              name="statementAccent"
              defaultValue={item?.statementAccent ?? DEFAULTS.statementAccent}
              maxLength={200}
            />
          </div>
          <div className="field">
            <label htmlFor="about-tail">Last line</label>
            <input
              id="about-tail"
              name="statementTail"
              defaultValue={item?.statementTail ?? DEFAULTS.statementTail}
              maxLength={400}
            />
          </div>
        </div>
      </div>

      {/* DETAIL LIST */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header">
          <span className="card-title">Details</span>
        </div>
        <div className="card-body">
          <div className="field">
            <label htmlFor="about-focus">Focus</label>
            <input
              id="about-focus"
              name="focus"
              defaultValue={item?.focus ?? DEFAULTS.focus}
              placeholder="AI Products · Web platforms"
              maxLength={200}
            />
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-3)', margin: 0 }}>
            Location and availability come from Settings → Personal Info.
          </p>
        </div>
      </div>

      {/* PARAGRAPHS */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><span className="card-title">Paragraphs</span></div>
        <div className="card-body">
          <div className="field">
            <label htmlFor="about-paragraphs">Supporting paragraphs (one per line)</label>
            <textarea
              id="about-paragraphs"
              name="paragraphs"
              rows={5}
              value={paragraphsRaw}
              onChange={(e) => setParagraphsRaw(e.target.value)}
              placeholder={'He works where interface meets intelligence…'}
            />
          </div>
        </div>
      </div>

      {/* PUBLISHING */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body">
          <div className="field" style={{ maxWidth: 260 }}>
            <label htmlFor="about-published">Visibility</label>
            <label className="toggle" htmlFor="about-published">
              <input
                id="about-published"
                type="checkbox"
                name="published"
                value="true"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
              />
              <span className="toggle-track" aria-hidden="true" />
              <span style={{ marginLeft: 8, color: 'var(--text-2)' }}>
                {published ? 'Visible' : 'Hidden'}
              </span>
            </label>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'Saving…' : 'Save Changes'}
        </button>
        <Link href="/admin/dashboard" className="btn btn-secondary">
          Cancel
        </Link>
      </div>
    </form>
  );
}