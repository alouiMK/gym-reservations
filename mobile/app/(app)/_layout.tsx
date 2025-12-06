import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons'; // comes with Expo
import { useAuthStore } from '../../src/store/auth';
import { theme } from '../../src/theme';

export default function AppLayout() {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Redirect href="/(auth)/sign-in" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.text,
        headerTitleStyle: { fontWeight: '800', letterSpacing: 0.3 },
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarStyle: { backgroundColor: theme.colors.surface }
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Calendar',
          headerTitle: 'Calendar',
          tabBarIcon: ({ color, size }) => <Ionicons name="calendar" color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="my-reservations"
        options={{
          title: 'My Reservations',
          headerTitle: 'My Reservations',
          tabBarIcon: ({ color, size }) => <Ionicons name="list" color={color} size={size} />
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          headerTitle: 'Profile',
          tabBarIcon: ({ color, size }) => <Ionicons name="person" color={color} size={size} />
        }}
      />
      {user.role === 'ADMIN' && (
        <Tabs.Screen
          name="admin"
          options={{
            title: 'Admin',
            headerTitle: 'Admin',
            tabBarIcon: ({ color, size }) => <Ionicons name="settings" color={color} size={size} />
          }}
        />
      )}
      <Tabs.Screen name="reservation/[id]" options={{ href: null }} />
    </Tabs>
  );
}
