import { useMemo } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { Link } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../src/lib/api';
import { theme } from '../../src/theme';

type ReservationRow = {
  id: number;
  status: string;
  targetType: string;
  targetId: number;
  startsAt: string;
  endsAt: string;
  title: string;
};

type ReservationsResponse = { future: ReservationRow[]; past: ReservationRow[] };

export default function MyReservations() {
  const queryClient = useQueryClient();

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['reservations', 'mine'],
    queryFn: async () => {
      const { data } = await api.get<ReservationsResponse>('/api/reservations/mine');
      return data;
    }
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: number) => api.delete(`/api/reservations/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reservations', 'mine'] });
      Alert.alert('Cancelled', 'Reservation cancelled');
    },
    onError: (err: any) => Alert.alert('Error', err?.message ?? 'Unable to cancel')
  });

  const future = useMemo(() => data?.future ?? [], [data]);
  const past = useMemo(() => data?.past ?? [], [data]);

  const renderItem = ({ item }: { item: ReservationRow }) => {
    const isFuture = future.some((f) => f.id === item.id);
    const canCancel = isFuture && item.status === 'reserved';
    const typeParam = item.targetType.toLowerCase();
    return (
      <View style={styles.card}>
        <Link
          href={{ pathname: '/(app)/reservation/[id]', params: { id: item.id, type: typeParam } }}
          asChild
        >
          <TouchableOpacity>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardText}>
              {new Date(item.startsAt).toLocaleString()} -{' '}
              {new Date(item.endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
            <Text style={styles.cardText}>Status: {item.status}</Text>
          </TouchableOpacity>
        </Link>
        {canCancel && (
          <TouchableOpacity
            style={[styles.cancelButton]}
            onPress={() => cancelMutation.mutate(item.id)}
            disabled={cancelMutation.isPending}
          >
            <Text style={styles.cancelText}>
              {cancelMutation.isPending ? 'Cancelling...' : 'Cancel'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.containerCenter}>
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>Future</Text>
      <FlatList
        data={future}
        keyExtractor={(item) => `future-${item.id}`}
        renderItem={renderItem}
        ListEmptyComponent={<Text style={styles.empty}>No upcoming reservations</Text>}
        contentContainerStyle={{ paddingBottom: theme.spacing(2) }}
        refreshing={isFetching || cancelMutation.isPending}
        onRefresh={refetch}
      />
      <Text style={[styles.sectionTitle, { marginTop: theme.spacing(2) }]}>Past</Text>
      <FlatList
        data={past}
        keyExtractor={(item) => `past-${item.id}`}
        renderItem={renderItem}
        ListEmptyComponent={<Text style={styles.empty}>No past reservations</Text>}
        contentContainerStyle={{ paddingBottom: theme.spacing(2) }}
        refreshing={isFetching || cancelMutation.isPending}
        onRefresh={refetch}
      />
    </View>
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
    justifyContent: 'center'
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: theme.spacing(1)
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
  cancelButton: {
    marginTop: theme.spacing(1),
    backgroundColor: '#f87171',
    padding: theme.spacing(1.5),
    borderRadius: 10,
    alignItems: 'center'
  },
  cancelText: {
    color: '#0b172a',
    fontWeight: '700'
  },
  empty: {
    color: theme.colors.muted,
    textAlign: 'center',
    marginVertical: theme.spacing(2)
  }
});
