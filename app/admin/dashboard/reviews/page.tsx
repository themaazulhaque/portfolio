import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import { getReviews } from '@/app/actions/reviews';
import { ReviewsTable } from './reviews-table';

export const metadata = { title: 'Reviews — Admin' };

export default async function ReviewsPage() {
  const session = await getSession();
  if (!session) redirect('/admin/login');

  const reviews = await getReviews();

  return (
    <div className="admin-content">
      <div className="page-header">
        <div>
          <h1 className="page-title">Reviews</h1>
          <p className="page-sub">Manage client review submissions</p>
        </div>
      </div>
      <ReviewsTable initialReviews={reviews} />
    </div>
  );
}
