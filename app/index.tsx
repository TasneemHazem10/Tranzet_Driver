import React from 'react';
import { Redirect } from 'expo-router';
import AnimatedSplash from '../src/components/AnimatedSplash';
import { useAuth } from '../src/store/auth';

export default function Gate() {
  const { token, role, driver, seenOnboarding, loading } = useAuth();

  if (loading) {
    return <AnimatedSplash />;
  }

  if (!token && !seenOnboarding) {
    return <Redirect href="/onboarding" />;
  }

  if (token) {
    if (role === 'admin') return <Redirect href="/admin" />;
    // A driver whose approval was revoked or who has not been approved yet
    // must not reach the job board.
    if (driver && driver.approval_status === 'approved') {
      return <Redirect href="/(main)" />;
    }
    return <Redirect href="/pending-approval" />;
  }

  return <Redirect href="/login" />;
}
