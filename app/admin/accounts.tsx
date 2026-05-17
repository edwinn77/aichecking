import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, Image, Modal, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { ArrowLeft, Search, MoreVertical, Shield, Truck, User, Edit2, Trash2, X, AlertTriangle, ShieldAlert, Package } from 'lucide-react-native';
import { getAllUsers, updateUserAccount, deleteUserAccountSql, getCurrentAdminRole, setDriverApprovalStatus } from '../../lib/services/adminService';
import type { UserAccount } from '../../lib/supabase-types';

export default function AdminManageAccountsScreen() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    user_type: 'household',
    vehicle_details: '',
    vehicle_capacity_kg: ''
  });
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const fetchData = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    const data = await getAllUsers();
    setUsers(data);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      getCurrentAdminRole().then(role => setCurrentUserRole(role));
      fetchData(true);
    }, [fetchData])
  );

  const getDisplayRole = (type: string) => {
    switch (type) {
      case 'super_admin': return 'Super Admin';
      case 'admin': return 'Admin';
      case 'driver': return 'Driver';
      case 'household': 
      case 'business': 
        return 'Customer';
      default: return type;
    }
  };

  const filteredUsers = users.filter(u => {
    const role = getDisplayRole(u.user_type);
    const matchesTab = activeTab === 'All' || role.includes(activeTab) || (activeTab === 'Admin' && (u.user_type === 'super_admin' || u.user_type === 'admin'));
    const matchesSearch = u.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          u.email.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesSearch;
  });

  const openEditModal = (user: UserAccount) => {
    setEditingUser(user);
    setFormData({
      name: user.name,
      email: user.email,
      user_type: user.user_type,
      vehicle_details: user.vehicle_details || '',
      vehicle_capacity_kg: user.vehicle_capacity_kg != null ? String(user.vehicle_capacity_kg) : ''
    });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (!editingUser) return;
    setIsSaving(true);
    
    const updates: any = {
      name: formData.name,
      user_type: formData.user_type as any
    };
    
    // Only persist driver-specific fields for driver accounts
    if (formData.user_type === 'driver') {
      updates.vehicle_details = formData.vehicle_details;
      updates.vehicle_capacity_kg = formData.vehicle_capacity_kg
        ? parseFloat(formData.vehicle_capacity_kg)
        : null;
    }

    const success = await updateUserAccount(editingUser.user_id, updates);

    setIsSaving(false);
    if (success) {
      setIsModalOpen(false);
      fetchData();
    } else {
      Alert.alert('Error', 'Failed to update user. Please check your permissions or network.');
    }
  };

  const handleDelete = async (id: string) => {
    setIsSaving(true);
    const success = await deleteUserAccountSql(id);
    setIsSaving(false);
    setDeleteConfirmId(null);
    if (success) {
      fetchData();
    } else {
      Alert.alert('Error', 'Failed to delete user. Ensure you have the right permissions.');
    }
  };

  const handleApproval = async (userId: string, newStatus: 'active' | 'suspended') => {
    const label = newStatus === 'active' ? 'Approve' : 'Suspend';
    Alert.alert(
      `${label} Driver?`,
      `Are you sure you want to ${label.toLowerCase()} this driver account?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: label,
          style: newStatus === 'suspended' ? 'destructive' : 'default',
          onPress: async () => {
            const success = await setDriverApprovalStatus(userId, newStatus);
            if (success) fetchData();
            else Alert.alert('Error', 'Failed to update driver status.');
          }
        }
      ]
    );
  };

  const cycleRole = () => {
    setFormData(prev => {
      const types = ['household', 'driver', 'admin'];
      if (currentUserRole === 'super_admin') {
        types.push('super_admin');
      }
      const currentIndex = types.indexOf(prev.user_type);
      const nextIndex = (currentIndex + 1) % types.length;
      return { ...prev, user_type: types[nextIndex] };
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)', zIndex: 10 }}>
        <TouchableOpacity onPress={() => router.push('/admin/settings')} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee', marginLeft: -8 }}>
          <ArrowLeft size={24} color="#1a1c19" />
        </TouchableOpacity>
        <Text style={{ fontSize: 20, fontWeight: '900', color: '#3e683e' }}>Manage Accounts</Text>
      </View>

      <ScrollView 
        contentContainerStyle={{ padding: 24, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(false); }} tintColor="#3e683e" />}
      >
        {/* Search */}
        <View style={{ position: 'relative', justifyContent: 'center', marginBottom: 24 }}>
          <View style={{ position: 'absolute', left: 16, zIndex: 10 }}>
            <Search size={20} color="#727970" />
          </View>
          <TextInput 
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search users by name or email..."
            style={{ width: '100%', backgroundColor: 'white', borderRadius: 16, padding: 16, paddingLeft: 48, fontSize: 14, color: '#1a1c19', borderWidth: 1, borderColor: '#e2e3dd', elevation: 1 }}
          />
        </View>

        {/* Tabs */}
        <View style={{ marginBottom: 24 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 8 }}>
            {['All', 'Customer', 'Driver', 'Admin'].map((tab) => (
              <TouchableOpacity 
                key={tab}
                onPress={() => setActiveTab(tab)}
                style={{ paddingHorizontal: 20, paddingVertical: 10, borderRadius: 24, backgroundColor: activeTab === tab ? '#3e683e' : 'white', elevation: activeTab === tab ? 4 : 1, borderWidth: activeTab === tab ? 0 : 1, borderColor: '#e2e3dd' }}
              >
                <Text style={{ fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: activeTab === tab ? 'white' : '#727970' }}>{tab}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* User List */}
        <View style={{ gap: 12 }}>
          {loading ? (
            <ActivityIndicator size="large" color="#3e683e" style={{ marginTop: 40 }} />
          ) : filteredUsers.length === 0 ? (
            <Text style={{ textAlign: 'center', color: '#727970', marginTop: 40 }}>No users found.</Text>
          ) : (
            filteredUsers.map((user) => {
              const canEdit = currentUserRole === 'super_admin' || 
                (currentUserRole === 'admin' && user.user_type !== 'admin' && user.user_type !== 'super_admin');

              return (
                <View key={user.user_id} style={{ backgroundColor: 'white', padding: 16, borderRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', elevation: 1, borderWidth: 1, borderColor: '#e2e3dd' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, flex: 1 }}>
                    <View style={{ position: 'relative' }}>
                      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#f4f4ee', overflow: 'hidden' }}>
                        <Image source={{ uri: `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=3e683e&color=fff` }} style={{ width: '100%', height: '100%' }} />
                      </View>
                      <View style={{ position: 'absolute', bottom: -4, right: -4, width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: 'white', backgroundColor: '#22c55e' }} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: 'bold', color: '#1a1c19' }} numberOfLines={1}>{user.name}</Text>
                      <Text style={{ fontSize: 10, color: '#424940', marginTop: 2 }} numberOfLines={1}>{user.email}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                        {user.user_type === 'super_admin' && <ShieldAlert size={12} color="#dc2626" />}
                        {user.user_type === 'admin' && <Shield size={12} color="#3e683e" />}
                        {user.user_type === 'driver' && <Truck size={12} color="#3b82f6" />}
                        {(user.user_type === 'household' || user.user_type === 'business') && <User size={12} color="#16a34a" />}
                        <Text style={{ fontSize: 9, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970' }}>{getDisplayRole(user.user_type)}</Text>
                        {/* Approval badge (drivers only) */}
                        {user.user_type === 'driver' && (
                          <View style={{ backgroundColor: user.approval_status === 'active' ? '#dcfce7' : user.approval_status === 'suspended' ? '#fee2e2' : '#fef9c3', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 }}>
                            <Text style={{ fontSize: 8, fontWeight: 'bold', color: user.approval_status === 'active' ? '#166534' : user.approval_status === 'suspended' ? '#991b1b' : '#92400e', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                              {user.approval_status === 'active' ? 'Approved' : user.approval_status === 'suspended' ? 'Suspended' : 'Pending'}
                            </Text>
                          </View>
                        )}
                      </View>
                      {user.user_type === 'driver' && user.vehicle_details ? (
                        <Text style={{ fontSize: 10, color: '#424940', marginTop: 4 }} numberOfLines={1}>🚛 {user.vehicle_details}{user.vehicle_capacity_kg != null ? ` • ${user.vehicle_capacity_kg} kg` : ''}</Text>
                      ) : null}
                    </View>
                  </View>
                  
                  {canEdit && (
                    <View style={{ flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity onPress={() => openEditModal(user)} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee' }}>
                          <Edit2 size={18} color="#3e683e" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setDeleteConfirmId(user.user_id)} style={{ padding: 8, borderRadius: 24, backgroundColor: '#fef2f2' }}>
                          <Trash2 size={18} color="#ef4444" />
                        </TouchableOpacity>
                      </View>
                      {user.user_type === 'driver' && user.approval_status !== 'active' && (
                        <TouchableOpacity
                          onPress={() => handleApproval(user.user_id, 'active')}
                          style={{ backgroundColor: '#3e683e', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 }}
                        >
                          <Text style={{ color: 'white', fontSize: 11, fontWeight: 'bold' }}>✓ Approve</Text>
                        </TouchableOpacity>
                      )}
                      {user.user_type === 'driver' && user.approval_status === 'active' && (
                        <TouchableOpacity
                          onPress={() => handleApproval(user.user_id, 'suspended')}
                          style={{ backgroundColor: '#fef2f2', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 }}
                        >
                          <Text style={{ color: '#dc2626', fontSize: 11, fontWeight: 'bold' }}>Suspend</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Edit Modal */}
      <Modal visible={isModalOpen} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <View style={{ width: '100%', backgroundColor: 'white', borderRadius: 24, overflow: 'hidden', elevation: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24, borderBottomWidth: 1, borderBottomColor: 'rgba(194,200,190,0.2)' }}>
              <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>Edit Account</Text>
              <TouchableOpacity onPress={() => setIsModalOpen(false)}>
                <X size={24} color="#727970" />
              </TouchableOpacity>
            </View>
            
            <View style={{ padding: 24, gap: 16 }}>
              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970' }}>Full Name</Text>
                <TextInput 
                  value={formData.name}
                  onChangeText={val => setFormData(prev => ({...prev, name: val}))}
                  placeholder="e.g. Jane Doe"
                  style={{ backgroundColor: '#f4f4ee', borderRadius: 12, padding: 12, fontSize: 14, color: '#1a1c19', borderWidth: 1, borderColor: '#e2e3dd' }}
                />
              </View>
              
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970' }}>Email Address</Text>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#dc2626' }}>Read Only</Text>
                </View>
                <TextInput 
                  value={formData.email}
                  editable={false}
                  style={{ backgroundColor: '#e2e3dd', borderRadius: 12, padding: 12, fontSize: 14, color: '#727970', borderWidth: 1, borderColor: '#c2c8be' }}
                />
              </View>

              <TouchableOpacity onPress={cycleRole} style={{ gap: 8 }}>
                 <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970' }}>Access Level (Tap to Cycle)</Text>
                 <View style={{ backgroundColor: '#f4f4ee', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#e2e3dd', flexDirection: 'row', justifyContent: 'space-between' }}>
                   <Text style={{ fontSize: 14, fontWeight: '600' }}>{getDisplayRole(formData.user_type)}</Text>
                   <Edit2 size={16} color="#727970" />
                 </View>
              </TouchableOpacity>

              {/* Driver-only fields */}
              {formData.user_type === 'driver' && (
                <>
                  <View style={{ height: 1, backgroundColor: 'rgba(194,200,190,0.3)' }} />
                  <View style={{ gap: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Truck size={12} color="#727970" />
                      <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970' }}>Vehicle Details</Text>
                    </View>
                    <TextInput
                      value={formData.vehicle_details}
                      onChangeText={val => setFormData(prev => ({...prev, vehicle_details: val}))}
                      placeholder="e.g. Toyota Hilux (WXY 1234)"
                      style={{ backgroundColor: '#f4f4ee', borderRadius: 12, padding: 12, fontSize: 14, color: '#1a1c19', borderWidth: 1, borderColor: '#e2e3dd' }}
                    />
                  </View>
                  <View style={{ gap: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Package size={12} color="#727970" />
                      <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970' }}>Vehicle Capacity (kg)</Text>
                    </View>
                    <TextInput
                      value={formData.vehicle_capacity_kg}
                      onChangeText={val => setFormData(prev => ({...prev, vehicle_capacity_kg: val}))}
                      placeholder="e.g. 1000"
                      keyboardType="numeric"
                      style={{ backgroundColor: '#f4f4ee', borderRadius: 12, padding: 12, fontSize: 14, color: '#1a1c19', borderWidth: 1, borderColor: '#e2e3dd' }}
                    />
                    <Text style={{ fontSize: 10, color: '#727970' }}>This sets the max pickup weight this driver's vehicle can carry per route.</Text>
                  </View>
                </>
              )}
              
              <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
                <TouchableOpacity 
                  onPress={() => setIsModalOpen(false)}
                  disabled={isSaving}
                  style={{ flex: 1, paddingVertical: 16, borderRadius: 16, backgroundColor: '#f4f4ee', alignItems: 'center' }}
                >
                  <Text style={{ fontWeight: 'bold', color: '#424940' }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  onPress={handleSave}
                  disabled={isSaving}
                  style={{ flex: 1, paddingVertical: 16, borderRadius: 16, backgroundColor: '#3e683e', alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}
                >
                  {isSaving && <ActivityIndicator color="white" size="small" />}
                  <Text style={{ fontWeight: 'bold', color: 'white' }}>Save Changes</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation */}
      <Modal visible={deleteConfirmId !== null} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <View style={{ width: '100%', backgroundColor: 'white', borderRadius: 24, padding: 24, alignItems: 'center', elevation: 24 }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#fef2f2', justifyContent: 'center', alignItems: 'center', marginBottom: 16 }}>
              <AlertTriangle size={32} color="#dc2626" />
            </View>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19', marginBottom: 8 }}>Delete Account?</Text>
            <Text style={{ fontSize: 14, color: '#424940', textAlign: 'center', marginBottom: 24 }}>Are you sure you want to completely remove this user profile? This action cannot be undone.</Text>
            
            <View style={{ flexDirection: 'row', gap: 12, width: '100%' }}>
              <TouchableOpacity 
                onPress={() => setDeleteConfirmId(null)}
                disabled={isSaving}
                style={{ flex: 1, paddingVertical: 16, borderRadius: 16, backgroundColor: '#f4f4ee', alignItems: 'center' }}
              >
                <Text style={{ fontWeight: 'bold', color: '#424940' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                onPress={() => deleteConfirmId && handleDelete(deleteConfirmId)}
                disabled={isSaving}
                style={{ flex: 1, paddingVertical: 16, borderRadius: 16, backgroundColor: '#dc2626', alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}
              >
                {isSaving && <ActivityIndicator color="white" size="small" />}
                <Text style={{ fontWeight: 'bold', color: 'white' }}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Dismiss overlay if menu open */}
      {openMenuId !== null && (
        <TouchableOpacity 
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 5 }} 
          activeOpacity={1} 
          onPress={() => setOpenMenuId(null)} 
        />
      )}
    </View>
  );
}
