import React from 'react';
import { Navigate } from 'react-router-dom';
import AccountLayout from '../components/AccountLayout';
import ProfileForm from '../components/ProfileForm';
import { useAuth } from '../context/AuthContext';

export default function Onboarding() {
  const { currentUser, userProfile } = useAuth();
  if (userProfile?.onboardingComplete) return <Navigate to="/profile" replace />;

  return (
    <AccountLayout title="Khởi tạo hồ sơ" description="Chọn vai trò và giới thiệu bản thân để hoàn tất hồ sơ Mind Match.">
      <ProfileForm key={currentUser.uid} user={currentUser} profile={userProfile} />
    </AccountLayout>
  );
}
