import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { Search, Bell, Monitor, Weight, Calendar, User, AlertCircle, MapPin } from 'lucide-react-native';
import { getAllPickupRequests, updatePickupRequestStatus } from '../../lib/services/adminService';
import type { AdminPickupRequest } from '../../lib/services/adminService';

/** Returns a human-readable relative time string from a given timestamp. */
function timeAgo(dateString: string): string {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;

  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Converts a DB status to a display label. */
function statusLabel(status: string): string {
  const map: Record<string, string> = {
    requested: 'Pending',
    scheduled: 'Scheduled',
    'in progress': 'In Progress',
    completed: 'Completed',
    declined: 'Declined',
  };
  return map[status] || status;
}

/** Formats a schedule_date for display. */
function formatScheduleDate(dateStr: string | null, timeSlot: string | null): string {
  if (!dateStr) return 'No date set';
  const date = new Date(dateStr);
  const formatted = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return timeSlot ? `${formatted}, ${timeSlot}` : formatted;
}

export default function AdminRequestsScreen() {
  const [filter, setFilter] = useState('All Requests');
  const [searchQuery, setSearchQuery] = useState('');
  const [requests, setRequests] = useState<AdminPickupRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null); // request_id being acted on

  const filters = ['All Requests', 'Pending', 'Scheduled', 'Completed', 'Declined'];

  const fetchRequests = useCallback(async (showFullLoader = false) => {
    if (showFullLoader) setLoading(true);
    setError(null);

    try {
      const data = await getAllPickupRequests(filter);
      setRequests(data);
    } catch (e: any) {
      setError(e.message || 'Failed to fetch requests');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchRequests(true);
  }, [fetchRequests]);

  const handleAccept = async (requestId: string) => {
    setActionLoading(requestId);
    const success = await updatePickupRequestStatus(requestId, 'scheduled');
    setActionLoading(null);

    if (success) {
      fetchRequests(false);
    } else {
      Alert.alert('Error', 'Failed to accept request. Please try again.');
    }
  };

  const handleDecline = async (requestId: string) => {
    Alert.alert(
      'Decline Request',
      'Are you sure you want to decline this pickup request?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Decline',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(requestId);
            const success = await updatePickupRequestStatus(requestId, 'declined');
            setActionLoading(null);

            if (success) {
              fetchRequests(false);
            } else {
              Alert.alert('Error', 'Failed to decline request. Please try again.');
            }
          },
        },
      ]
    );
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchRequests(false);
  };

  // Client-side search filtering
  const filteredRequests = requests.filter((r) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      r.user_name.toLowerCase().includes(q) ||
      r.request_id.toLowerCase().includes(q) ||
      r.waste_types.toLowerCase().includes(q)
    );
  });

  return (
    <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#3e683e', justifyContent: 'center', alignItems: 'center' }}>
            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>2R</Text>
          </View>
          <Text style={{ fontSize: 20, fontWeight: '900', color: '#3e683e' }}>Admin</Text>
        </View>
        <TouchableOpacity style={{ padding: 8 }}>
          <Bell size={24} color="#424940" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 24, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3e683e" />}
      >
        <View style={{ marginBottom: 32 }}>
          <Text style={{ fontSize: 28, fontWeight: '900', color: '#1a1c19', marginBottom: 24 }}>Requests</Text>
          <View style={{ gap: 16 }}>
            <View style={{ position: 'relative', justifyContent: 'center' }}>
              <View style={{ position: 'absolute', left: 16, zIndex: 10 }}>
                <Search size={20} color="#727970" />
              </View>
              <TextInput
                placeholder="Search pickups..."
                value={searchQuery}
                onChangeText={setSearchQuery}
                style={{ width: '100%', backgroundColor: '#f4f4ee', borderRadius: 16, padding: 16, paddingLeft: 48, fontSize: 14, color: '#1a1c19', borderWidth: 1, borderColor: '#e2e3dd' }}
              />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 8 }}>
              {filters.map(f => (
                <TouchableOpacity
                  key={f}
                  onPress={() => setFilter(f)}
                  style={{ paddingHorizontal: 20, paddingVertical: 10, borderRadius: 24, backgroundColor: filter === f ? '#3e683e' : '#e2e3dd' }}
                >
                  <Text style={{ fontSize: 14, fontWeight: 'bold', color: filter === f ? 'white' : '#1a1c19' }}>{f}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>

        {/* Loading State */}
        {loading && (
          <View style={{ paddingVertical: 60, alignItems: 'center', gap: 12 }}>
            <ActivityIndicator size="large" color="#3e683e" />
            <Text style={{ fontSize: 14, color: '#727970' }}>Loading requests...</Text>
          </View>
        )}

        {/* Error State */}
        {!loading && error && (
          <View style={{ paddingVertical: 40, alignItems: 'center', gap: 16 }}>
            <AlertCircle size={40} color="#ba1a1a" />
            <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#ba1a1a' }}>Failed to load</Text>
            <Text style={{ fontSize: 14, color: '#727970', textAlign: 'center' }}>{error}</Text>
            <TouchableOpacity onPress={() => fetchRequests(true)} style={{ backgroundColor: '#3e683e', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 16 }}>
              <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Empty State */}
        {!loading && !error && filteredRequests.length === 0 && (
          <View style={{ paddingVertical: 40, alignItems: 'center', gap: 12 }}>
            <Text style={{ fontSize: 40 }}>📋</Text>
            <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#424940' }}>No requests found</Text>
            <Text style={{ fontSize: 14, color: '#727970', textAlign: 'center' }}>
              {searchQuery ? 'Try a different search term.' : 'There are no pickup requests yet.'}
            </Text>
          </View>
        )}

        {/* Request Cards */}
        {!loading && !error && (
          <View style={{ gap: 16 }}>
            {filteredRequests.map((req) => {
              const isPending = req.status === 'requested';
              const isActing = actionLoading === req.request_id;
              const label = statusLabel(req.status);

              return (
                <View
                  key={req.request_id}
                  style={{
                    backgroundColor: 'white',
                    borderRadius: 24,
                    padding: 20,
                    borderWidth: 1,
                    borderColor: isPending ? '#3e683e' : '#a2d19f',
                    borderLeftWidth: 4,
                    elevation: 2,
                    gap: 16,
                    opacity: isActing ? 0.6 : 1,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flexDirection: 'row', gap: 16, flex: 1 }}>
                      <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: isPending ? '#ffebbb' : '#cdebc8', justifyContent: 'center', alignItems: 'center' }}>
                        <User size={24} color={isPending ? '#000000' : '#08200b'} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1a1c19' }} numberOfLines={1}>{req.user_name}</Text>
                        <Text style={{ fontSize: 12, fontWeight: '500', color: '#727970', marginTop: 4 }}>
                          Req #{req.request_id.slice(0, 8)} • {timeAgo(req.created_at)}
                        </Text>
                      </View>
                    </View>
                    <View style={{ backgroundColor: isPending ? 'rgba(255,235,187,0.3)' : 'rgba(205,235,200,0.5)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8 }}>
                      <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#1a1c19' }}>{label}</Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 16 }}>
                    <View style={{ flex: 1, backgroundColor: '#f4f4ee', padding: 12, borderRadius: 16 }}>
                      <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', color: '#727970', marginBottom: 4 }}>Waste Type</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Monitor size={16} color="#3e683e" />
                        <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#1a1c19', flex: 1 }} numberOfLines={2}>{req.waste_types}</Text>
                      </View>
                    </View>
                    <View style={{ flex: 1, backgroundColor: '#f4f4ee', padding: 12, borderRadius: 16 }}>
                      <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', color: '#727970', marginBottom: 4 }}>Est. Weight</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Weight size={16} color="#3e683e" />
                        <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#1a1c19' }}>
                          {req.estimated_weight ? `${req.estimated_weight} kg` : 'N/A'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, flexWrap: 'wrap', gap: 12 }}>
                    
                    <View style={{ flex: 1, minWidth: '100%', borderBottomWidth: 1, borderBottomColor: '#f4f4ee', paddingBottom: 12, marginBottom: 4 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                        <MapPin size={16} color="#424940" style={{ marginTop: 2 }} />
                        <Text style={{ fontSize: 13, color: '#1a1c19', flex: 1, lineHeight: 18 }}>
                          {(req as any).address || 'No address provided'}
                        </Text>
                      </View>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 180 }}>
                      <Calendar size={16} color="#424940" />
                      <Text style={{ fontSize: 12, fontWeight: '600', color: '#424940', flexShrink: 1 }}>
                        {formatScheduleDate(req.schedule_date, req.time_slot)}
                      </Text>
                    </View>
                    {isPending ? (
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity
                          onPress={() => handleDecline(req.request_id)}
                          disabled={isActing}
                          style={{ backgroundColor: 'rgba(186,26,26,0.1)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16 }}
                        >
                          <Text style={{ color: '#ba1a1a', fontWeight: 'bold', fontSize: 12 }}>DECLINE</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleAccept(req.request_id)}
                          disabled={isActing}
                          style={{ backgroundColor: '#3e683e', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16 }}
                        >
                          {isActing ? (
                            <ActivityIndicator size="small" color="white" />
                          ) : (
                            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 12 }}>ACCEPT</Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    ) : req.driver_name ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#727970', textTransform: 'uppercase' }}>Driver:</Text>
                        <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#3e683e' }}>{req.driver_name}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
