import { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity
} from 'react-native';
import { Calendar } from 'react-native-calendars';
import { Link } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import api from '../../src/lib/api';
import { theme } from '../../src/theme';

type Session = {
  id: number;
  classId: number;
  title: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  reserved: number;
  remaining: number;
};

type EquipmentSlot = {
  id: number;
  equipmentId: number;
  name: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  reserved: number;
  remaining: number;
};

export default function CalendarScreen() {
  const today = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);
  const [selectedDate, setSelectedDate] = useState<string>(today);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['calendar', selectedDate],
    queryFn: async () => {
      const from = new Date(`${selectedDate}T00:00:00`).toISOString();
      const to = new Date(`${selectedDate}T23:59:59`).toISOString();

      const { data: response } = await api.get('/api/calendar', { params: { from, to } });
      return response as { sessions: Session[]; equipmentSlots: EquipmentSlot[] };
    }
  });

  const sessions = data?.sessions ?? [];
  const equipmentSlots = data?.equipmentSlots ?? [];

  const renderCard = (
    item: Session | EquipmentSlot,
    type: 'session' | 'equipment',
    title: string,
    startsAt: string,
    endsAt: string,
    remaining: number
  ) => (
    <View key={`${type}-${item.id}`} style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.cardText}>
        {new Date(startsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} -{' '}
        {new Date(endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </Text>
      <Text style={styles.cardText}>Remaining: {remaining}</Text>
      <Link
        href={{
          pathname: '/(app)/reservation/[id]',
          params: { id: item.id, type, date: selectedDate }
        }}
        asChild
      >
        <TouchableOpacity style={styles.button}>
          <Text style={styles.buttonText}>View</Text>
        </TouchableOpacity>
      </Link>
    </View>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: theme.spacing(3) }}
    >
      <Calendar
        onDayPress={(day) => {
          setSelectedDate(day.dateString);
        }}
        markedDates={{ [selectedDate]: { selected: true, selectedColor: theme.colors.primary } }}
        style={styles.calendar}
        theme={{
          calendarBackground: theme.colors.surface,
          dayTextColor: theme.colors.text,
          monthTextColor: theme.colors.text,
          arrowColor: theme.colors.primary,
          textSectionTitleColor: theme.colors.muted
        }}
      />
      {(isLoading || isFetching) && (
        <View style={styles.loadingRow}>
          <ActivityIndicator color={theme.colors.primary} />
          <Text style={styles.muted}>Loading...</Text>
        </View>
      )}
      <Text style={styles.heading}>Sessions</Text>
      {sessions.length === 0 ? (
        <Text style={styles.muted}>No sessions for this day</Text>
      ) : (
        sessions.map((s) => renderCard(s, 'session', s.title, s.startsAt, s.endsAt, s.remaining))
      )}

      <Text style={[styles.heading, { marginTop: theme.spacing(2) }]}>Equipment</Text>
      {equipmentSlots.length === 0 ? (
        <Text style={styles.muted}>No equipment slots for this day</Text>
      ) : (
        equipmentSlots.map((slot) =>
          renderCard(slot, 'equipment', slot.name, slot.startsAt, slot.endsAt, slot.remaining)
        )
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    padding: theme.spacing(2)
  },
  calendar: {
    marginBottom: theme.spacing(2),
    borderRadius: 12,
    overflow: 'hidden'
  },
  heading: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginVertical: theme.spacing(1)
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: theme.spacing(2),
    marginBottom: theme.spacing(1.5)
  },
  cardTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700'
  },
  cardText: {
    color: theme.colors.muted,
    marginTop: 4
  },
  muted: {
    color: theme.colors.muted,
    marginVertical: theme.spacing(1)
  },
  button: {
    marginTop: theme.spacing(1.5),
    backgroundColor: theme.colors.primary,
    padding: theme.spacing(1.5),
    borderRadius: 10,
    alignItems: 'center'
  },
  buttonText: {
    color: '#0b172a',
    fontWeight: '700'
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing(1)
  }
});
