import { useLocalSearchParams, router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../../src/lib/api';
import { theme } from '../../../src/theme';

type TargetKind = 'session' | 'equipment';

type CalendarSession = {
  id: number;
  title: string;
  startsAt: string;
  endsAt: string;
  remaining: number;
};

type CalendarSlot = {
  id: number;
  name: string;
  startsAt: string;
  endsAt: string;
  remaining: number;
};

type ReservationResponse = {
  reservation: {
    id: number;
    status: string;
    targetType: string;
    targetId: number;
    startsAt: string;
    endsAt: string;
    title: string;
    areaOrCoach: string | null;
  };
};

export default function ReservationDetail() {
  const {
    id: idParam,
    type,
    date
  } = useLocalSearchParams<{
    id: string;
    type?: string;
    date?: string;
  }>();
  const id = Number(idParam);
  const targetType: TargetKind | null =
    type === 'equipment' || type === 'session' ? (type as TargetKind) : null;
  const queryClient = useQueryClient();

  const range = useMemo(() => {
    if (date) {
      return { from: `${date}T00:00:00Z`, to: `${date}T23:59:59Z` };
    }
    const now = new Date();
    const past = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const future = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    return { from: past.toISOString(), to: future.toISOString() };
  }, [date]);

  const reservationQuery = useQuery({
    queryKey: ['reservation', id],
    queryFn: async () => {
      const { data } = await api.get<ReservationResponse>(`/api/reservations/${id}`);
      console.log(data);
      return data.reservation;
    },
    retry: false
  });

  const calendarQuery = useQuery({
    queryKey: ['calendar-detail', targetType, id, range.from, range.to],
    enabled: !reservationQuery.data && !!targetType,
    queryFn: async () => {
      const { data } = await api.get('/api/calendar', {
        params: {
          from: range.from,
          to: range.to,
          type: targetType === 'session' ? 'session' : 'equipment'
        }
      });
      return data as { sessions: CalendarSession[]; equipmentSlots: CalendarSlot[] };
    }
  });

  const reserveMutation = useMutation({
    mutationFn: async () => {
      if (!targetType) throw new Error('Missing target type');
      await api.post('/api/reservations', { targetType, targetId: id });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reservation', id] });
      await queryClient.invalidateQueries({
        queryKey: ['calendar-detail', targetType, id, range.from, range.to]
      });
      await queryClient.invalidateQueries({ queryKey: ['reservations', 'mine'] });
      Alert.alert('Reserved', 'Your reservation has been created');
      router.back();
    },
    onError: (err: any) => {
      Alert.alert('Error', err?.message ?? 'Unable to reserve');
    }
  });

  const cancelMutation = useMutation({
    mutationFn: async () => api.delete(`/api/reservations/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reservation', id] });
      await queryClient.invalidateQueries({
        queryKey: ['calendar-detail', targetType, id, range.from, range.to]
      });
      Alert.alert('Cancelled', 'Your reservation was cancelled');
      router.back();
    },
    onError: (err: any) => {
      Alert.alert('Error', err?.message ?? 'Unable to cancel');
    }
  });

  useEffect(() => {
    // If we have a reservation, ensure calendar data is up-to-date after mutations
    if (reservationQuery.data) {
      queryClient.invalidateQueries({
        queryKey: ['calendar-detail', targetType, id, range.from, range.to]
      });
    }
  }, [reservationQuery.data, queryClient, targetType, id, range.from, range.to]);

  if (reservationQuery.isLoading || calendarQuery.isLoading) {
    return (
      <View style={styles.containerCenter}>
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  }

  const reservation = reservationQuery.data;
  const isBooked = !!reservation && reservation.status === 'reserved';

  const calendarItem =
    targetType === 'session'
      ? calendarQuery.data?.sessions.find((s) => s.id === id)
      : calendarQuery.data?.equipmentSlots.find((s) => s.id === id);

  const title =
    reservation?.title ??
    (targetType === 'session'
      ? (calendarItem as CalendarSession | undefined)?.title
      : (calendarItem as CalendarSlot | undefined)?.name) ??
    'Reservation';
  const startsAt = reservation?.startsAt ?? calendarItem?.startsAt;
  const endsAt = reservation?.endsAt ?? calendarItem?.endsAt;

  if (!startsAt || !endsAt) {
    return (
      <View style={styles.containerCenter}>
        <Text style={styles.title}>Reservation not found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>
        {new Date(startsAt).toLocaleString()} -{' '}
        {new Date(endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </Text>
      {isBooked && <Text style={styles.status}>Status: {reservation?.status}</Text>}
      <View style={styles.actions}>
        {isBooked ? (
          <TouchableOpacity
            style={[styles.button, styles.cancelButton]}
            onPress={() => cancelMutation.mutate()}
            disabled={cancelMutation.isPending}
          >
            <Text style={styles.buttonText}>
              {cancelMutation.isPending ? 'Cancelling...' : 'Cancel reservation'}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.button, styles.primaryButton]}
            onPress={() => reserveMutation.mutate()}
            disabled={reserveMutation.isPending}
          >
            <Text style={[styles.buttonText, { color: '#0b172a' }]}>
              {reserveMutation.isPending ? 'Reserving...' : 'Reserve'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    padding: theme.spacing(3)
  },
  containerCenter: {
    flex: 1,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
    justifyContent: 'center'
  },
  title: {
    color: theme.colors.text,
    fontSize: 24,
    fontWeight: '700',
    marginBottom: theme.spacing(1)
  },
  subtitle: {
    color: theme.colors.muted,
    marginBottom: theme.spacing(2)
  },
  status: {
    color: theme.colors.muted,
    marginBottom: theme.spacing(3)
  },
  actions: {
    gap: theme.spacing(1.5)
  },
  button: {
    padding: theme.spacing(2),
    borderRadius: 12,
    alignItems: 'center'
  },
  primaryButton: {
    backgroundColor: theme.colors.primary
  },
  cancelButton: {
    backgroundColor: '#f87171'
  },
  buttonText: {
    color: theme.colors.text,
    fontWeight: '700'
  }
});
