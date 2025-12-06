import { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import api from '../../src/lib/api';
import { useAuthStore } from '../../src/store/auth';
import { theme } from '../../src/theme';

export default function Profile() {
  const user = useAuthStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);
  const setUser = useAuthStore.setState;
  const [name, setName] = useState(user?.name ?? '');

  useEffect(() => {
    if (user) setName(user.name);
  }, [user]);

  const save = async () => {
    try {
      const { data } = await api.put('/api/me', { name });
      setUser({ user: data.user });
      Alert.alert('Updated', 'Profile saved');
    } catch (err) {
      Alert.alert('Error', 'Unable to update profile');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Email</Text>
      <Text style={styles.value}>{user?.email}</Text>
      <Text style={[styles.label, { marginTop: theme.spacing(2) }]}>Name</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholderTextColor={theme.colors.muted} />
      <TouchableOpacity style={styles.button} onPress={save}>
        <Text style={styles.buttonText}>Save</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.button, styles.logoutButton]} onPress={signOut}>
        <Text style={[styles.buttonText, styles.logoutText]}>Sign out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    padding: theme.spacing(3)
  },
  label: {
    color: theme.colors.muted,
    fontSize: 12,
    textTransform: 'uppercase'
  },
  value: {
    color: theme.colors.text,
    fontSize: 16,
    marginTop: 4
  },
  input: {
    backgroundColor: theme.colors.surface,
    color: theme.colors.text,
    borderRadius: 12,
    padding: theme.spacing(2),
    marginTop: 4
  },
  button: {
    backgroundColor: theme.colors.primary,
    padding: theme.spacing(2),
    borderRadius: 12,
    alignItems: 'center',
    marginTop: theme.spacing(3)
  },
  buttonText: {
    color: '#0b172a',
    fontWeight: '700'
  },
  logoutButton: {
    backgroundColor: '#f87171',
    marginTop: theme.spacing(2)
  },
  logoutText: {
    color: '#0b172a'
  }
});
