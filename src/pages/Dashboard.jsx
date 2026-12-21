import React from 'react';
import { useAuth } from '../context/AuthContext';
import useDashboard from '../hooks/useDashboard';
import { Header, Stats, QuickActions } from '../components/dashboard/Overview';
import { BookingPanels, RecentMessages, SectionState, SuggestedTutors } from '../components/dashboard/Activity';

export default function Dashboard() {
  const { currentUser, userProfile, isAdmin } = useAuth();
  const { me, schedule, connections, messages, tutors, summary, now } = useDashboard(currentUser);
  const role = me.data?.role;
  const tutor = role === 'tutor';
  const user = {
    role,
    name: me.data?.name?.trim() || userProfile?.fullName?.trim() || currentUser.displayName?.trim() || 'bạn',
    avatar: me.data?.avatar || userProfile?.avatar || currentUser.photoURL,
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 pb-40 pt-7 text-sm text-slate-900 [overflow-wrap:anywhere] sm:px-6 sm:pt-10 [&_:focus-visible]:outline-indigo-600 [&_a]:scroll-mb-40">
      <div className="mx-auto max-w-6xl space-y-6">
        <SectionState state={me} label="thông tin tài khoản">
          <Header key={currentUser.uid} user={user} now={now} summary={summary} />
          {role === 'admin' ? <QuickActions role={role} isAdmin={isAdmin} /> : <>
            <Stats tutor={tutor} schedule={schedule} connections={connections} summary={summary} />
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
              <div className="min-w-0 space-y-6">
                <BookingPanels tutor={tutor} schedule={schedule} summary={summary} connections={connections} />
              </div>
              <aside className="min-w-0 space-y-6">
                <QuickActions role={role} />
                <RecentMessages messages={messages} userId={me.data?.id} />
              </aside>
            </div>
            {!tutor && <SuggestedTutors tutors={tutors} />}
          </>}
        </SectionState>
      </div>
    </main>
  );
}
