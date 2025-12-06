import { Redirect, Stack } from 'expo-router';
import { useAuthStore } from '../../src/store/auth';

export default function AuthLayout() {
  const user = useAuthStore((state) => state.user);
  if (user) {
    return <Redirect href="/(app)/" />;
  }
  return <Stack screenOptions={{ headerShown: false }} />;
}
