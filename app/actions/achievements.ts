'use server';

import { redirect } from 'next/navigation';
import { revalidateSite } from '@/lib/revalidate';
import { connectDB } from '@/lib/db';
import { Achievement } from '@/lib/models';
import { AchievementSchema, getValidationErrorMessage } from '@/lib/validations';
import { auditLog } from '@/lib/audit';
import { getSession } from '@/lib/session';
import type { AdminAchievement } from '@/lib/types';

async function requireAdmin(): Promise<void> {
  const session = await getSession();
  if (!session) redirect('/admin/login');
}

interface ActionState {
  error?: string;
  success?: boolean;
}

function readBoolean(formData: FormData, key: string): boolean {
  const value = formData.get(key);
  return value === 'on' || value === 'true' || value === '1';
}

function readAchievementForm(formData: FormData) {
  const orderRaw = formData.get('order');
  const parsedOrder = typeof orderRaw === 'string' && orderRaw.trim() ? Number(orderRaw) : 0;
  return {
    title: formData.get('title') as string,
    issuer: (formData.get('issuer') as string) || '',
    category: (formData.get('category') as string) || '',
    issueDate: (formData.get('issueDate') as string) || '',
    credentialId: (formData.get('credentialId') as string) || '',
    credentialUrl: (formData.get('credentialUrl') as string) || '',
    description: (formData.get('description') as string) || '',
    image: (formData.get('image') as string) || '',
    pdfUrl: (formData.get('pdfUrl') as string) || '',
    order: Number.isFinite(parsedOrder) ? parsedOrder : 0,
    published: readBoolean(formData, 'published'),
  };
}

export async function getAchievements(): Promise<AdminAchievement[]> {
  await requireAdmin();
  try {
    await connectDB();
    const items = await Achievement.find().sort({ order: 1, createdAt: -1 }).lean();
    return JSON.parse(JSON.stringify(items)) as AdminAchievement[];
  } catch (error) {
    console.error('[achievements] failed to load achievements', error);
    return [];
  }
}

export async function getAchievementById(id: string): Promise<AdminAchievement | null> {
  await requireAdmin();
  try {
    await connectDB();
    const item = await Achievement.findById(id).lean();
    if (!item) return null;
    return JSON.parse(JSON.stringify(item)) as AdminAchievement;
  } catch (error) {
    console.error('[achievements] failed to load achievement', error);
    return null;
  }
}

export async function createAchievement(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = AchievementSchema.safeParse(readAchievementForm(formData));
  if (!parsed.success) return { error: getValidationErrorMessage(parsed.error) };

  try {
    await connectDB();
    const item = await Achievement.create(parsed.data);
    await auditLog({ action: 'CREATE', resource: 'achievement', resourceId: item._id.toString() });
    revalidateSite();
    return { success: true };
  } catch (error) {
    console.error('[achievements] create failed', error);
    return { error: 'Failed to create achievement.' };
  }
}

export async function updateAchievement(
  id: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  await requireAdmin();
  const parsed = AchievementSchema.safeParse(readAchievementForm(formData));
  if (!parsed.success) return { error: getValidationErrorMessage(parsed.error) };

  try {
    await connectDB();
    const item = await Achievement.findByIdAndUpdate(id, parsed.data, { new: true });
    if (!item) return { error: 'Achievement not found. It may have been deleted.' };
    await auditLog({ action: 'UPDATE', resource: 'achievement', resourceId: id });
    revalidateSite();
    return { success: true };
  } catch (error) {
    console.error('[achievements] update failed', error);
    return { error: 'Failed to update achievement.' };
  }
}

export async function deleteAchievement(id: string): Promise<ActionState> {
  await requireAdmin();
  try {
    await connectDB();
    const item = await Achievement.findByIdAndDelete(id);
    if (!item) return { error: 'Achievement not found. It may already have been deleted.' };
    await auditLog({ action: 'DELETE', resource: 'achievement', resourceId: id });
    revalidateSite();
    return { success: true };
  } catch (error) {
    console.error('[achievements] delete failed', error);
    return { error: 'Failed to delete achievement.' };
  }
}

export async function toggleAchievementPublished(id: string, published: boolean): Promise<ActionState> {
  await requireAdmin();
  try {
    await connectDB();
    const item = await Achievement.findByIdAndUpdate(id, { published }, { new: true });
    if (!item) return { error: 'Achievement not found. It may have been deleted.' };
    await auditLog({ action: published ? 'PUBLISH' : 'UNPUBLISH', resource: 'achievement', resourceId: id });
    revalidateSite();
    return { success: true };
  } catch (error) {
    console.error('[achievements] publish toggle failed', error);
    return { error: 'Failed to update visibility.' };
  }
}
