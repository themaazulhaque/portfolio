'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { connectDB } from '@/lib/db';
import { ContactMessage } from '@/lib/models';
import { auditLog } from '@/lib/audit';
import { getSession } from '@/lib/session';
import { rateLimit } from '@/lib/rate-limit';
import { ContactMessageSchema, getValidationErrorMessage } from '@/lib/validations';
import { redirect } from 'next/navigation';
import { sendContactNotification, sendContactAcknowledgement } from '@/lib/email';

async function requireAdmin(): Promise<void> {
  const session = await getSession();
  if (!session) redirect('/admin/login');
}

interface ActionState {
  error?: string;
  success?: boolean;
}

export async function getMessages() {
  await requireAdmin();
  try {
    await connectDB();
    const items = await ContactMessage.find().sort({ createdAt: -1 }).lean();
    return JSON.parse(JSON.stringify(items));
  } catch {
    return [];
  }
}

export async function markMessageRead(id: string, read: boolean): Promise<ActionState> {
  await requireAdmin();
  try {
    await connectDB();
    const updated = await ContactMessage.findByIdAndUpdate(id, { read }, { new: true });
    if (!updated) return { error: 'Message not found. It may already have been deleted.' };
    await auditLog({ action: read ? 'MARK_READ' : 'MARK_UNREAD', resource: 'message', resourceId: id });
    revalidatePath('/admin/dashboard/messages');
    return { success: true };
  } catch {
    return { error: 'Failed to update message.' };
  }
}

export async function deleteMessage(id: string): Promise<ActionState> {
  await requireAdmin();
  try {
    await connectDB();
    const deleted = await ContactMessage.findByIdAndDelete(id);
    if (!deleted) return { error: 'Message not found. It may already have been deleted.' };
    await auditLog({ action: 'DELETE', resource: 'message', resourceId: id });
    revalidatePath('/admin/dashboard/messages');
    return { success: true };
  } catch {
    return { error: 'Failed to delete message.' };
  }
}

// PUBLIC: create a message from the portfolio contact form
export async function createContactMessage(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const headerStore = await headers();
  const xff = headerStore.get('x-forwarded-for');
  const ip = xff ? xff.split(',')[0]?.trim() || 'unknown' : headerStore.get('x-real-ip') || 'unknown';

  const limiter = rateLimit(`contact:${ip}`, { limit: 5, windowMs: 60 * 60 * 1000 });
  if (!limiter.allowed) {
    return {
      error: 'Too many messages sent from this device. Please try again later.',
    };
  }

  const parsed = ContactMessageSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    subject: formData.get('subject'),
    message: formData.get('message'),
  });

  if (!parsed.success) {
    return { error: getValidationErrorMessage(parsed.error) };
  }

  const raw = parsed.data;

  try {
    await connectDB();
    await ContactMessage.create(raw);
    revalidatePath('/admin/dashboard/messages');

    // Fire emails — do not block the response
    sendContactNotification(raw).then((r) => {
      if (!r.success) console.error("[email] Contact notification FAILED:", r.error);
    }).catch((err) => console.error("[email] Contact notification exception:", err));
    sendContactAcknowledgement(raw).then((r) => {
      if (!r.success) console.error("[email] Contact acknowledgement FAILED:", r.error);
    }).catch((err) => console.error("[email] Contact acknowledgement exception:", err));

    return { success: true };
  } catch {
    return { error: 'Failed to send message.' };
  }
}
