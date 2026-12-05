import Link from 'next/link';
import { connectDB } from '@/lib/db';
import { Achievement } from '@/lib/models';
import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import { AchievementsTable } from './achievements-table';
import type { AdminAchievement } from '@/lib/types';

async function getAchievements(): Promise<AdminAchievement[]> {
  await connectDB();
  const items = await Achievement.find().sort({ order: 1, createdAt: -1 }).lean();
  return JSON.parse(JSON.stringify(items)) as AdminAchievement[];
}

export default async function AchievementsPage() {
  const session = await getSession();
  if (!session) redirect('/admin/login');

  const items = await getAchievements();
  const published = items.filter((item) => item.published).length;

  return (
    <div className="admin-content">
      <div className="page-header">
        <div>
          <h1 className="page-title">Achievements</h1>
          <p className="page-sub">
            {items.length} total · {published} published
          </p>
        </div>
        <Link href="/admin/dashboard/achievements/new" className="btn btn-primary">
          + Add Achievement
        </Link>
      </div>
      <AchievementsTable initialItems={items} />
    </div>
  );
}
