import React from 'react';
import { Stack, Redirect } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuth } from '../../src/store/auth';
import { colors } from '../../src/theme';

export default function AdminLayout() {
  const { token, role, admin, loading } = useAuth();

  if (loading) return null;
  if (!token) return <Redirect href="/login" />;
  if (role !== 'admin') return <Redirect href="/(main)" />;
  if (admin && admin.approval_status !== 'approved') {
    return <Redirect href="/pending-approval" />;
  }

  return (
    <SafeAreaProvider style={{ flex: 1 }}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}>
        <Stack.Screen name="index" options={{ animation: 'fade' }} />
      </Stack>
    </SafeAreaProvider>
  );
}
