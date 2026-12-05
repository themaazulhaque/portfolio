'use server';

import { revalidateSite } from '@/lib/revalidate';
import { connectDB } from '@/lib/db';
import { About } from '@/lib/models';
import { AboutSchema, getValidationErrorMessage } from '@/lib/validations';
import { auditLog } from '@/lib/audit';
import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import type { IAbout } from '@/lib/models';

async function requireAdmin(): Promise<void> {
  const session = await getSession();
  if (!session) redirect('/admin/login');
}

interface ActionState {
  error?: string;
  success?: boolean;
}

/** Reads the single About document, or null when it has never been saved. */
export async function getAbout(): Promise<Record<string, unknown> | null> {
  await requireAdmin();
  try {
    await connectDB();
    const item = await About.findOne().lean();
    return item ? (JSON.parse(JSON.stringify(item)) as Record<string, unknown>) : null;
  } catch (error) {
    console.error('[about] failed to load About content', error);
    return null;
  }
}

function readAboutForm(formData: FormData) {
  const paragraphsRaw = formData.get('paragraphs');
  const paragraphs = Array.isArray(paragraphsRaw)
    ? (paragraphsRaw as unknown[]).map((p) => String(p ?? '')).filter((p) => p.trim().length > 0)
    : String(paragraphsRaw ?? '')
        .split('\n')
        .map((p) => p.trim())
        .filter((p) => p.length > 0);

  return {
    kicker: (formData.get('kicker') as string) || '',
    ghostWord: (formData.get('ghostWord') as string) || '',
    heading: (formData.get('heading') as string) || '',
    statementLead: (formData.get('statementLead') as string) || '',
    statementAccent: (formData.get('statementAccent') as string) || '',
    statementTail: (formData.get('statementTail') as string) || '',
    paragraphs,
    focus: (formData.get('focus') as string) || '',
    portrait: (formData.get('portrait') as string) || '',
    portraitAlt: (formData.get('portraitAlt') as string) || '',
    portraitCaption: (formData.get('portraitCaption') as string) || '',
    published: formData.get('published') === 'true' || formData.get('published') === 'on',
  };
}

export async function updateAbout(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = AboutSchema.safeParse(readAboutForm(formData));
  if (!parsed.success) return { error: getValidationErrorMessage(parsed.error) };

  try {
    await connectDB();
    const exists = await About.findOne();
    if (exists) {
      // Single-document section: update whichever document exists rather than
      // creating a second one, so the public page never reads stale data.
      await About.updateOne({ _id: exists._id }, parsed.data as Partial<IAbout>);
      await auditLog({ action: 'UPDATE', resource: 'about', resourceId: String(exists._id) });
    } else {
      const created = await About.create(parsed.data as Partial<IAbout>);
      await auditLog({ action: 'CREATE', resource: 'about', resourceId: created._id.toString() });
    }
    revalidateSite();
    return { success: true };
  } catch (error) {
    console.error('[about] update failed', error);
    return { error: 'Failed to save About content.' };
  }
}