import { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet, ScrollView, Alert } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../src/lib/api';
import { useAuthStore } from '../../src/store/auth';
import { theme } from '../../src/theme';

type Class = { id: number; title: string; description?: string | null; capacity: number };
type Equipment = { id: number; name: string; description?: string | null; capacity: number };
type Session = {
  id: number;
  classId: number;
  coachId: number;
  start: string;
  end: string;
  capacity: number;
  class?: { title: string };
  coach?: { name?: string | null };
};

type Section = 'classes' | 'equipment' | 'sessions';

export default function AdminScreen() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [section, setSection] = useState<Section>('classes');

  // Form state
  const [classTitle, setClassTitle] = useState('');
  const [classDesc, setClassDesc] = useState('');
  const [classCapacity, setClassCapacity] = useState('10');

  const [equipName, setEquipName] = useState('');
  const [equipDesc, setEquipDesc] = useState('');
  const [equipCapacity, setEquipCapacity] = useState('1');

  const initialSessionStart = useMemo(() => new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(), []);
  const [sessionClassId, setSessionClassId] = useState('');
  const [sessionCoachId, setSessionCoachId] = useState('');
  const [sessionStart, setSessionStart] = useState(initialSessionStart);
  const [sessionEnd, setSessionEnd] = useState(initialSessionStart);
  const [sessionCapacity, setSessionCapacity] = useState('10');

  const classesQuery = useQuery({
    queryKey: ['admin', 'classes'],
    enabled: section === 'classes' || section === 'sessions',
    queryFn: async () => {
      const { data } = await api.get<{ classes: Class[] }>('/api/classes');
      return data.classes;
    }
  });

  const equipmentQuery = useQuery({
    queryKey: ['admin', 'equipment'],
    enabled: section === 'equipment',
    queryFn: async () => {
      const { data } = await api.get<{ equipment: Equipment[] }>('/api/equipment');
      return data.equipment;
    }
  });

  const sessionsQuery = useQuery({
    queryKey: ['admin', 'sessions'],
    enabled: section === 'sessions',
    queryFn: async () => {
      const { data } = await api.get<{ sessions: Session[] }>('/api/sessions');
      return data.sessions;
    }
  });

  const createClass = useMutation({
    mutationFn: async () =>
      api.post('/api/classes', {
        title: classTitle.trim(),
        description: classDesc.trim() || undefined,
        capacity: Number(classCapacity) || 1
      }),
    onSuccess: async () => {
      setClassTitle('');
      setClassDesc('');
      setClassCapacity('10');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'classes'] });
    },
    onError: (err: any) => Alert.alert('Error', err?.message ?? 'Unable to create class')
  });

  const deleteClass = useMutation({
    mutationFn: async (id: number) => api.delete(`/api/classes/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'classes'] });
    },
    onError: (err: any) => Alert.alert('Error', err?.message ?? 'Unable to delete class')
  });

  const createEquipment = useMutation({
    mutationFn: async () =>
      api.post('/api/equipment', {
        name: equipName.trim(),
        description: equipDesc.trim() || undefined,
        capacity: Number(equipCapacity) || 1
      }),
    onSuccess: async () => {
      setEquipName('');
      setEquipDesc('');
      setEquipCapacity('1');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'equipment'] });
    },
    onError: (err: any) => Alert.alert('Error', err?.message ?? 'Unable to create equipment')
  });

  const deleteEquipment = useMutation({
    mutationFn: async (id: number) => api.delete(`/api/equipment/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'equipment'] });
    },
    onError: (err: any) => Alert.alert('Error', err?.message ?? 'Unable to delete equipment')
  });

  const createSession = useMutation({
    mutationFn: async () =>
      api.post('/api/sessions', {
        classId: Number(sessionClassId),
        coachId: Number(sessionCoachId),
        start: sessionStart,
        end: sessionEnd,
        capacity: Number(sessionCapacity) || 1
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'sessions'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'classes'] });
      setSessionClassId('');
      setSessionCoachId('');
      setSessionCapacity('10');
    },
    onError: (err: any) => Alert.alert('Error', err?.message ?? 'Unable to create session')
  });

  const deleteSession = useMutation({
    mutationFn: async (id: number) => api.delete(`/api/sessions/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'sessions'] });
    },
    onError: (err: any) => Alert.alert('Error', err?.message ?? 'Unable to delete session')
  });

  const renderSectionControls = () => (
    <View style={styles.toggleRow}>
      {(['classes', 'equipment', 'sessions'] as Section[]).map((key) => (
        <TouchableOpacity
          key={key}
          style={[styles.toggleButton, section === key && styles.toggleButtonActive]}
          onPress={() => setSection(key)}
        >
          <Text style={styles.toggleText}>{key.charAt(0).toUpperCase() + key.slice(1)}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderClassForm = () => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Add Class</Text>
      <TextInput
        style={styles.input}
        placeholder="Title"
        placeholderTextColor={theme.colors.muted}
        value={classTitle}
        onChangeText={setClassTitle}
      />
      <TextInput
        style={styles.input}
        placeholder="Description (optional)"
        placeholderTextColor={theme.colors.muted}
        value={classDesc}
        onChangeText={setClassDesc}
      />
      <TextInput
        style={styles.input}
        placeholder="Capacity"
        placeholderTextColor={theme.colors.muted}
        keyboardType="numeric"
        value={classCapacity}
        onChangeText={setClassCapacity}
      />
      <TouchableOpacity
        style={[styles.button, styles.primaryButton]}
        onPress={() => createClass.mutate()}
        disabled={createClass.isPending}
      >
        <Text style={[styles.buttonText, { color: '#0b172a' }]}>
          {createClass.isPending ? 'Saving...' : 'Save Class'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderEquipmentForm = () => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Add Equipment</Text>
      <TextInput
        style={styles.input}
        placeholder="Name"
        placeholderTextColor={theme.colors.muted}
        value={equipName}
        onChangeText={setEquipName}
      />
      <TextInput
        style={styles.input}
        placeholder="Description (optional)"
        placeholderTextColor={theme.colors.muted}
        value={equipDesc}
        onChangeText={setEquipDesc}
      />
      <TextInput
        style={styles.input}
        placeholder="Capacity"
        placeholderTextColor={theme.colors.muted}
        keyboardType="numeric"
        value={equipCapacity}
        onChangeText={setEquipCapacity}
      />
      <TouchableOpacity
        style={[styles.button, styles.primaryButton]}
        onPress={() => createEquipment.mutate()}
        disabled={createEquipment.isPending}
      >
        <Text style={[styles.buttonText, { color: '#0b172a' }]}>
          {createEquipment.isPending ? 'Saving...' : 'Save Equipment'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderSessionForm = () => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Add Session</Text>
      <Text style={styles.helperText}>Coach and admin can create sessions. Use ISO dates.</Text>
      <TextInput
        style={styles.input}
        placeholder="Class ID"
        placeholderTextColor={theme.colors.muted}
        keyboardType="numeric"
        value={sessionClassId}
        onChangeText={setSessionClassId}
      />
      <TextInput
        style={styles.input}
        placeholder="Coach ID"
        placeholderTextColor={theme.colors.muted}
        keyboardType="numeric"
        value={sessionCoachId}
        onChangeText={setSessionCoachId}
      />
      <TextInput
        style={styles.input}
        placeholder="Start (ISO, e.g. 2025-12-10T10:00:00Z)"
        placeholderTextColor={theme.colors.muted}
        value={sessionStart}
        onChangeText={setSessionStart}
      />
      <TextInput
        style={styles.input}
        placeholder="End (ISO)"
        placeholderTextColor={theme.colors.muted}
        value={sessionEnd}
        onChangeText={setSessionEnd}
      />
      <TextInput
        style={styles.input}
        placeholder="Capacity"
        placeholderTextColor={theme.colors.muted}
        keyboardType="numeric"
        value={sessionCapacity}
        onChangeText={setSessionCapacity}
      />
      <TouchableOpacity
        style={[styles.button, styles.primaryButton]}
        onPress={() => createSession.mutate()}
        disabled={createSession.isPending}
      >
        <Text style={[styles.buttonText, { color: '#0b172a' }]}>
          {createSession.isPending ? 'Saving...' : 'Save Session'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderList = () => {
    if (section === 'classes') {
      return (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Classes</Text>
          {(classesQuery.data ?? []).map((c) => (
            <View key={c.id} style={styles.listRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{c.title}</Text>
                <Text style={styles.itemText}>
                  Capacity: {c.capacity} {c.description ? `• ${c.description}` : ''}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => deleteClass.mutate(c.id)}
                disabled={deleteClass.isPending}
              >
                <Text style={styles.deleteText}>Delete</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      );
    }

    if (section === 'equipment') {
      return (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Equipment</Text>
          {(equipmentQuery.data ?? []).map((e) => (
            <View key={e.id} style={styles.listRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{e.name}</Text>
                <Text style={styles.itemText}>
                  Capacity: {e.capacity} {e.description ? `• ${e.description}` : ''}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => deleteEquipment.mutate(e.id)}
                disabled={deleteEquipment.isPending}
              >
                <Text style={styles.deleteText}>Delete</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      );
    }

    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Sessions</Text>
        {(sessionsQuery.data ?? []).map((s) => (
          <View key={s.id} style={styles.listRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemTitle}>
                {s.class?.title ?? `Class #${s.classId}`} ({s.capacity})
              </Text>
              <Text style={styles.itemText}>
                {new Date(s.start).toLocaleString()} -{' '}
                {new Date(s.end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
              <Text style={styles.itemText}>Coach: {s.coach?.name ?? `#${s.coachId}`}</Text>
            </View>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => deleteSession.mutate(s.id)}
              disabled={deleteSession.isPending}
            >
              <Text style={styles.deleteText}>Delete</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>
    );
  };

  if (!user || (user.role !== 'ADMIN' && user.role !== 'COACH')) {
    return (
      <View style={styles.containerCenter}>
        <Text style={styles.itemTitle}>Admin only</Text>
        <Text style={styles.itemText}>You do not have permission to access this area.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: theme.spacing(3) }}>
      <Text style={styles.screenTitle}>Admin</Text>
      {renderSectionControls()}
      {section === 'classes' && renderClassForm()}
      {section === 'equipment' && renderEquipmentForm()}
      {section === 'sessions' && renderSessionForm()}
      {renderList()}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    padding: theme.spacing(2)
  },
  containerCenter: {
    flex: 1,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing(2)
  },
  screenTitle: {
    color: theme.colors.text,
    fontSize: 22,
    fontWeight: '800',
    marginBottom: theme.spacing(2)
  },
  toggleRow: {
    flexDirection: 'row',
    gap: theme.spacing(1),
    marginBottom: theme.spacing(2)
  },
  toggleButton: {
    flex: 1,
    padding: theme.spacing(1.5),
    borderRadius: 10,
    backgroundColor: theme.colors.surface,
    alignItems: 'center'
  },
  toggleButtonActive: {
    borderWidth: 1,
    borderColor: theme.colors.primary
  },
  toggleText: {
    color: theme.colors.text,
    fontWeight: '700'
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: theme.spacing(2),
    marginBottom: theme.spacing(2)
  },
  cardTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: theme.spacing(1)
  },
  helperText: {
    color: theme.colors.muted,
    marginBottom: theme.spacing(1)
  },
  input: {
    backgroundColor: '#0b172a',
    color: theme.colors.text,
    borderRadius: 10,
    padding: theme.spacing(1.5),
    marginBottom: theme.spacing(1)
  },
  button: {
    padding: theme.spacing(1.75),
    borderRadius: 12,
    alignItems: 'center'
  },
  primaryButton: {
    backgroundColor: theme.colors.primary
  },
  buttonText: {
    color: theme.colors.text,
    fontWeight: '700'
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing(1),
    paddingVertical: theme.spacing(1)
  },
  itemTitle: {
    color: theme.colors.text,
    fontWeight: '700'
  },
  itemText: {
    color: theme.colors.muted,
    marginTop: 2
  },
  deleteButton: {
    backgroundColor: '#f87171',
    paddingVertical: theme.spacing(1),
    paddingHorizontal: theme.spacing(1.5),
    borderRadius: 10
  },
  deleteText: {
    color: '#0b172a',
    fontWeight: '700'
  }
});
