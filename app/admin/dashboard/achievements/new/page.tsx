import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import { AchievementForm } from '../achievement-form';

export default async function NewAchievementPage() {
  const session = await getSession();
  if (!session) redirect('/admin/login');

  return (
    <div className="admin-content">
      <div className="page-header">
        <div>
          <h1 className="page-title">Add Achievement</h1>
          <p className="page-sub">Credentials, awards and milestones shown in the public proof section.</p>
        </div>
      </div>
      <AchievementForm />
    </div>
  );
}
