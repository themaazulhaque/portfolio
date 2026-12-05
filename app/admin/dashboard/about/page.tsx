import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import { getAbout } from '@/app/actions/about';
import { AboutForm } from './about-form';

export const metadata = { title: 'About — Admin' };

export default async function AboutAdminPage() {
  const session = await getSession();
  if (!session) redirect('/admin/login');

  const item = await getAbout();

  return (
    <div className="admin-content">
      <div className="page-header">
        <div>
          <h1 className="page-title">About Section</h1>
          <p className="page-sub">Edit the public profile section, including its portrait image.</p>
        </div>
      </div>
      <AboutForm item={item} />
    </div>
  );
}