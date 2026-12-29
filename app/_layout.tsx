import React from 'react';
import { I18nManager, Platform } from 'react-native';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { MaterialSymbols_400Regular } from '@expo-google-fonts/material-symbols/400Regular';
import { NotoSansArabic_400Regular } from '@expo-google-fonts/noto-sans-arabic/400Regular';
import { NotoSansArabic_500Medium } from '@expo-google-fonts/noto-sans-arabic/500Medium';
import { NotoSansArabic_600SemiBold } from '@expo-google-fonts/noto-sans-arabic/600SemiBold';
import { NotoSansArabic_700Bold } from '@expo-google-fonts/noto-sans-arabic/700Bold';
import { NotoSansArabic_800ExtraBold } from '@expo-google-fonts/noto-sans-arabic/800ExtraBold';
import { NotoSansArabic_900Black } from '@expo-google-fonts/noto-sans-arabic/900Black';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider } from '../src/store/auth';
import { usePushNotifications } from '../src/hooks/usePushNotifications';
import { useTheme } from '../src/theme';
import AnimatedSplash from '../src/components/AnimatedSplash';

I18nManager.allowRTL(true);
I18nManager.forceRTL(true);
// Keep 'left'/'right' meaning the physical side, as on the web, so the
// right-aligned Arabic text styles are not mirrored back to the left.
I18nManager.swapLeftAndRightInRTL(false);
// react-native-web takes its direction from the document instead.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  document.documentElement.dir = 'rtl';
}

SplashScreen.preventAutoHideAsync().catch(() => {});

function ThemedStack() {
  const colors = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
        animationDuration: 220,
      }}>
      <Stack.Screen name="index" options={{ animation: 'fade_from_bottom', animationDuration: 300 }} />
      <Stack.Screen name="onboarding" options={{ animation: 'fade', animationDuration: 400 }} />
      <Stack.Screen name="login" options={{ animation: 'slide_from_bottom', animationDuration: 300 }} />
      <Stack.Screen name="register" options={{ animation: 'slide_from_bottom', animationDuration: 300 }} />
      <Stack.Screen name="admin-register" options={{ animation: 'slide_from_bottom', animationDuration: 300 }} />
      <Stack.Screen name="pending-approval" options={{ animation: 'fade', animationDuration: 300, gestureEnabled: false }} />
      <Stack.Screen name="otp" options={{ animation: 'slide_from_bottom', animationDuration: 300 }} />
      <Stack.Screen name="forgot-password" options={{ animation: 'slide_from_bottom', animationDuration: 300 }} />
      <Stack.Screen name="reset-password" options={{ animation: 'slide_from_bottom', animationDuration: 300 }} />
      <Stack.Screen name="(main)" options={{ animation: 'fade', animationDuration: 350, gestureEnabled: false }} />
      <Stack.Screen name="admin" options={{ animation: 'fade', animationDuration: 350, gestureEnabled: false }} />
    </Stack>
  );
}

function PushRegistrar() {
  usePushNotifications();
  return null;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    NotoSansArabic_400Regular,
    NotoSansArabic_500Medium,
    NotoSansArabic_600SemiBold,
    NotoSansArabic_700Bold,
    NotoSansArabic_800ExtraBold,
    NotoSansArabic_900Black,
    MaterialSymbols_400Regular,
  });

  React.useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return <AnimatedSplash />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <PushRegistrar />
        <StatusBar style="dark" />
        <ThemedStack />
      </AuthProvider>
    </GestureHandlerRootView>
  );
}