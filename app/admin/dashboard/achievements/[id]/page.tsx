import { connectDB } from '@/lib/db';
import { Achievement } from '@/lib/models';
import { getSession } from '@/lib/session';
import { redirect, notFound } from 'next/navigation';
import { AchievementForm } from '../achievement-form';
import type { AdminAchievement } from '@/lib/types';

interface Props {
  params: Promise<{ id: string }>;
}

export default async function EditAchievementPage({ params }: Props) {
  const session = await getSession();
  if (!session) redirect('/admin/login');

  const { id } = await params;
  await connectDB();
  const item = await Achievement.findById(id).lean();
  if (!item) notFound();

  const achievement = JSON.parse(JSON.stringify(item)) as AdminAchievement;

  return (
    <div className="admin-content">
      <div className="page-header">
        <div>
          <h1 className="page-title">Edit Achievement</h1>
          <p className="page-sub">{achievement.title}</p>
        </div>
      </div>
      <AchievementForm item={achievement} itemId={id} />
    </div>
  );
}
