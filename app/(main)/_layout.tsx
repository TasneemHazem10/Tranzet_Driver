import React from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from '../../src/theme';
import { directional } from '../../src/i18n';

export default function MainLayout() {
  return (
    <SafeAreaProvider style={styles.flex}>
      <View style={styles.flex}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.white },
            animation: 'slide_from_right',
          }}>
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Screen name="bidding" options={{ animation: 'fade' }} />
          <Stack.Screen name="ride" options={{ animation: 'fade' }} />
          <Stack.Screen name="trips" options={{ animation: 'fade' }} />
          <Stack.Screen name="earnings/index" options={{ animation: 'fade' }} />
          <Stack.Screen name="ratings" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="request/[code]" />
          <Stack.Screen name="trip/[code]" />
          <Stack.Screen name="chat/[userId]" />
        </Stack>
      </View>
    </SafeAreaProvider>
  );
}

const styles = directional({
  flex: { flex: 1 },
});
