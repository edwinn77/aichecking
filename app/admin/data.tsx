import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, Alert, RefreshControl, Modal } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { ArrowLeft, Database, Download, Edit3, Map, DollarSign, FileText, Plus, Save, X, Trash2, Tag } from 'lucide-react-native';
import { 
  getWasteCategories, updateWasteCategory, createWasteCategory, deleteWasteCategory,
  getMarketplaceCategories, createMarketplaceCategory, deleteMarketplaceCategory,
  getServiceZones, createServiceZone, deleteServiceZone
} from '../../lib/services/adminService';
import type { WasteCategory, MarketplaceCategory, ServiceZone } from '../../lib/supabase-types';

export default function AdminSystemDataScreen() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  // Waste Categories
  const [materials, setMaterials] = useState<WasteCategory[]>([]);
  const [isEditingWaste, setIsEditingWaste] = useState(false);
  const [editedMaterials, setEditedMaterials] = useState<{ [id: string]: { buy: string, sell: string } }>({});
  
  const [isWasteModalOpen, setIsWasteModalOpen] = useState(false);
  const [newWasteData, setNewWasteData] = useState({ name: '', buyPrice: '', sellPrice: '' });

  // Marketplace Categories
  const [marketCats, setMarketCats] = useState<MarketplaceCategory[]>([]);
  const [newMarketCatName, setNewMarketCatName] = useState('');
  const [isAddingMarketCat, setIsAddingMarketCat] = useState(false);

  // Service Zones
  const [zones, setZones] = useState<ServiceZone[]>([]);
  const [isZoneModalOpen, setIsZoneModalOpen] = useState(false);
  const [newZoneData, setNewZoneData] = useState({ name: '', postcodes: '', operating_days: '' });

  const fetchData = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    
    const [wasteData, marketData, zonesData] = await Promise.all([
      getWasteCategories(),
      getMarketplaceCategories(),
      getServiceZones()
    ]);
    
    setMaterials(wasteData);
    setMarketCats(marketData);
    setZones(zonesData);
    
    // Reset edit state
    const edits: any = {};
    wasteData.forEach(w => {
      edits[w.category_id] = { 
        buy: w.buy_price_per_kg?.toString() || '0.00', 
        sell: w.sell_price_per_kg?.toString() || '0.00' 
      };
    });
    setEditedMaterials(edits);
    
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchData(true);
    }, [fetchData])
  );

  // --- Waste Handlers ---
  const handleWastePriceChange = (id: string, field: 'buy' | 'sell', val: string) => {
    setEditedMaterials(prev => ({
      ...prev,
      [id]: { ...prev[id], [field]: val }
    }));
  };

  const saveWasteEdits = async () => {
    setLoading(true);
    let allSuccess = true;
    for (const mat of materials) {
      const edit = editedMaterials[mat.category_id];
      if (!edit) continue;
      const b = parseFloat(edit.buy) || 0;
      const s = parseFloat(edit.sell) || 0;
      if (b !== mat.buy_price_per_kg || s !== mat.sell_price_per_kg) {
        const success = await updateWasteCategory(mat.category_id, { buy_price_per_kg: b, sell_price_per_kg: s });
        if (!success) allSuccess = false;
      }
    }
    setIsEditingWaste(false);
    await fetchData();
    if (!allSuccess) Alert.alert('Warning', 'Some prices failed to update.');
  };

  const createNewWaste = async () => {
    if (!newWasteData.name) {
      Alert.alert('Error', 'Name is required');
      return;
    }
    setLoading(true);
    const success = await createWasteCategory(
      newWasteData.name, 
      parseFloat(newWasteData.buyPrice) || 0, 
      parseFloat(newWasteData.sellPrice) || 0
    );
    if (success) {
      setIsWasteModalOpen(false);
      setNewWasteData({ name: '', buyPrice: '', sellPrice: '' });
      fetchData();
    } else {
      setLoading(false);
      Alert.alert('Error', 'Failed to create category.');
    }
  };

  const deleteWaste = async (id: string) => {
    Alert.alert('Delete', 'Delete this recycling material?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        setLoading(true);
        const success = await deleteWasteCategory(id);
        if (success) fetchData();
        else { setLoading(false); Alert.alert('Error', 'Material might be in use by requests.'); }
      }}
    ]);
  };

  // --- Market Handlers ---
  const handleCreateMarketCat = async () => {
    if (!newMarketCatName.trim()) return;
    setIsAddingMarketCat(true);
    const success = await createMarketplaceCategory(newMarketCatName.trim());
    setIsAddingMarketCat(false);
    if (success) {
      setNewMarketCatName('');
      fetchData();
    } else {
      Alert.alert('Error', 'Failed to add marketplace category.');
    }
  };

  const deleteMarketCat = async (id: string) => {
    Alert.alert('Delete', 'Remove this marketplace category?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        setLoading(true);
        const success = await deleteMarketplaceCategory(id);
        if (success) fetchData();
        else { setLoading(false); Alert.alert('Error', 'Category in use.'); }
      }}
    ]);
  };

  // --- Zone Handlers ---
  const handleCreateZone = async () => {
    if (!newZoneData.name || !newZoneData.postcodes || !newZoneData.operating_days) {
      Alert.alert('Error', 'All fields are required.');
      return;
    }
    setLoading(true);
    const success = await createServiceZone(newZoneData.name, newZoneData.postcodes, newZoneData.operating_days);
    if (success) {
      setIsZoneModalOpen(false);
      setNewZoneData({ name: '', postcodes: '', operating_days: '' });
      fetchData();
    } else {
      setLoading(false);
      Alert.alert('Error', 'Failed to create service zone.');
    }
  };

  const handleDeleteZone = async (id: string) => {
    Alert.alert('Delete', 'Remove this service zone?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        setLoading(true);
        const success = await deleteServiceZone(id);
        if (success) fetchData();
        else { setLoading(false); Alert.alert('Error', 'Failed to delete zone.'); }
      }}
    ]);
  };

  if (loading && materials.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: '#f9faf4', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#3e683e" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#f9faf4' }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 24, paddingTop: 60, paddingBottom: 16, backgroundColor: 'rgba(249,250,244,0.9)', zIndex: 10 }}>
        <TouchableOpacity onPress={() => router.push('/admin/settings')} style={{ padding: 8, borderRadius: 24, backgroundColor: '#f4f4ee', marginLeft: -8 }}>
          <ArrowLeft size={24} color="#1a1c19" />
        </TouchableOpacity>
        <Text style={{ fontSize: 20, fontWeight: '900', color: '#3e683e' }}>System Data</Text>
      </View>

      <ScrollView 
        contentContainerStyle={{ padding: 24, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchData(false); }} tintColor="#3e683e" />}
      >
        
        {/* Material Pricing */}
        <View style={{ marginBottom: 32 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 }}>
            <View>
              <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1a1c19' }}>Recycling Materials</Text>
              <Text style={{ fontSize: 12, color: '#424940' }}>Matching Price (RM/kg)</Text>
            </View>
            {isEditingWaste ? (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity onPress={() => setIsEditingWaste(false)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#e2e3dd', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 }}>
                  <X size={12} color="#1a1c19" />
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#1a1c19', textTransform: 'uppercase', letterSpacing: 1 }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={saveWasteEdits} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#3e683e', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 }}>
                  <Save size={12} color="white" />
                  <Text style={{ fontSize: 10, fontWeight: 'bold', color: 'white', textTransform: 'uppercase', letterSpacing: 1 }}>Save</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity onPress={() => setIsEditingWaste(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(62,104,62,0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 }}>
                <Edit3 size={12} color="#3e683e" />
                <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#3e683e', textTransform: 'uppercase', letterSpacing: 1 }}>Edit Prices</Text>
              </TouchableOpacity>
            )}
          </View>
          
          <View style={{ backgroundColor: 'white', borderRadius: 24, padding: 8, elevation: 1, borderWidth: 1, borderColor: '#e2e3dd' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(194,200,190,0.2)', backgroundColor: 'rgba(249,250,244,0.5)' }}>
              <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970', width: '35%' }}>Material</Text>
              <View style={{ flexDirection: 'row', gap: 8, width: '65%', justifyContent: 'flex-end' }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970', width: 60, textAlign: 'center' }}>We Buy</Text>
                <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970', width: 60, textAlign: 'center' }}>We Sell</Text>
                {isEditingWaste && <View style={{ width: 24 }} />}
              </View>
            </View>

            {materials.map((mat, idx) => (
              <View key={mat.category_id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: idx === materials.length - 1 ? 0 : 1, borderBottomColor: 'rgba(194,200,190,0.1)' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, width: '35%' }}>
                  <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(62,104,62,0.1)', justifyContent: 'center', alignItems: 'center' }}>
                    <DollarSign size={16} color="#3e683e" />
                  </View>
                  <Text style={{ fontWeight: 'bold', fontSize: 14, color: '#1a1c19', flex: 1 }} numberOfLines={2}>{mat.name}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8, width: '65%', justifyContent: 'flex-end', alignItems: 'center' }}>
                  {isEditingWaste ? (
                    <>
                      <TextInput 
                        keyboardType="decimal-pad"
                        value={editedMaterials[mat.category_id]?.buy || ''}
                        onChangeText={(val) => handleWastePriceChange(mat.category_id, 'buy', val)}
                        style={{ width: 60, backgroundColor: '#f4f4ee', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6, fontSize: 14, fontWeight: 'bold', color: '#3e683e', textAlign: 'center', borderWidth: 1, borderColor: 'rgba(194,200,190,0.3)' }}
                      />
                      <TextInput 
                        keyboardType="decimal-pad"
                        value={editedMaterials[mat.category_id]?.sell || ''}
                        onChangeText={(val) => handleWastePriceChange(mat.category_id, 'sell', val)}
                        style={{ width: 60, backgroundColor: '#f4f4ee', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6, fontSize: 14, fontWeight: 'bold', color: '#3e683e', textAlign: 'center', borderWidth: 1, borderColor: 'rgba(194,200,190,0.3)' }}
                      />
                      <TouchableOpacity onPress={() => deleteWaste(mat.category_id)} style={{ padding: 4 }}>
                        <Trash2 size={16} color="#ef4444" />
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      <Text style={{ width: 60, fontSize: 16, fontWeight: '900', color: '#3e683e', textAlign: 'center' }}>{Number(mat.buy_price_per_kg || 0).toFixed(2)}</Text>
                      <Text style={{ width: 60, fontSize: 16, fontWeight: '900', color: '#3e683e', textAlign: 'center' }}>{Number(mat.sell_price_per_kg || 0).toFixed(2)}</Text>
                    </>
                  )}
                </View>
              </View>
            ))}

            {isEditingWaste && (
              <TouchableOpacity onPress={() => setIsWasteModalOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16, borderTopWidth: 1, borderTopColor: 'rgba(194,200,190,0.2)' }}>
                <Plus size={16} color="#3e683e" />
                <Text style={{ fontWeight: 'bold', color: '#3e683e' }}>Add New Material</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Marketplace Categories */}
        <View style={{ marginBottom: 32 }}>
          <View style={{ marginBottom: 16 }}>
            <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1a1c19' }}>Marketplace Tags</Text>
            <Text style={{ fontSize: 12, color: '#424940' }}>Product categories for users to select</Text>
          </View>
          
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {marketCats.map((cat) => (
              <View key={cat.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, elevation: 1, borderWidth: 1, borderColor: '#e2e3dd', gap: 12 }}>
                <Tag size={16} color="#1d4ed8" />
                <Text style={{ fontWeight: 'bold', fontSize: 14, color: '#1a1c19' }}>{cat.name}</Text>
                <TouchableOpacity onPress={() => deleteMarketCat(cat.id)} style={{ padding: 4, marginLeft: 8 }}>
                  <X size={16} color="#ef4444" />
                </TouchableOpacity>
              </View>
            ))}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 }}>
            <TextInput
              placeholder="New Category Name..."
              value={newMarketCatName}
              onChangeText={setNewMarketCatName}
              style={{ flex: 1, backgroundColor: 'white', borderRadius: 12, padding: 12, fontSize: 14, color: '#1a1c19', borderWidth: 1, borderColor: '#e2e3dd' }}
            />
            <TouchableOpacity 
              onPress={handleCreateMarketCat}
              disabled={isAddingMarketCat || !newMarketCatName.trim()}
              style={{ backgroundColor: '#1d4ed8', width: 48, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center', opacity: (!newMarketCatName.trim() || isAddingMarketCat) ? 0.5 : 1 }}
            >
              {isAddingMarketCat ? <ActivityIndicator color="white" size="small" /> : <Plus size={24} color="white" />}
            </TouchableOpacity>
          </View>
        </View>

        {/* Service Zones */}
        <View style={{ marginBottom: 32 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <View>
              <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#1a1c19' }}>Service Zones</Text>
              <Text style={{ fontSize: 12, color: '#424940' }}>Geographical operating areas</Text>
            </View>
            <TouchableOpacity onPress={() => setIsZoneModalOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(62,104,62,0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 }}>
              <Plus size={12} color="#3e683e" />
              <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#3e683e', textTransform: 'uppercase', letterSpacing: 1 }}>Add Zone</Text>
            </TouchableOpacity>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {zones.map((zone) => (
              <View key={zone.zone_id} style={{ width: '100%', backgroundColor: 'white', padding: 16, borderRadius: 16, elevation: 1, borderWidth: 1, borderColor: '#e2e3dd', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <Map size={20} color="#3e683e" />
                    <Text style={{ fontWeight: 'bold', fontSize: 16, color: '#1a1c19' }}>{zone.name}</Text>
                  </View>
                  <Text style={{ fontSize: 12, color: '#424940' }}>Postcodes: {zone.postcodes}</Text>
                  <Text style={{ fontSize: 12, color: '#424940' }}>Days: {zone.operating_days}</Text>
                </View>
                <TouchableOpacity onPress={() => handleDeleteZone(zone.zone_id)} style={{ padding: 8 }}>
                  <Trash2 size={20} color="#ef4444" />
                </TouchableOpacity>
              </View>
            ))}
            {zones.length === 0 && (
              <Text style={{ padding: 16, color: '#727970' }}>No service zones defined.</Text>
            )}
          </View>
        </View>

      </ScrollView>

      {/* New Waste Modal */}
      <Modal visible={isWasteModalOpen} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <View style={{ width: '100%', backgroundColor: 'white', borderRadius: 24, overflow: 'hidden', elevation: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24, borderBottomWidth: 1, borderBottomColor: 'rgba(194,200,190,0.2)' }}>
              <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>Add Material</Text>
              <TouchableOpacity onPress={() => setIsWasteModalOpen(false)}>
                <X size={24} color="#727970" />
              </TouchableOpacity>
            </View>
            
            <View style={{ padding: 24, gap: 16 }}>
              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970' }}>Material Name</Text>
                <TextInput 
                  value={newWasteData.name}
                  onChangeText={val => setNewWasteData(prev => ({...prev, name: val}))}
                  placeholder="e.g. Aluminum Cans"
                  style={{ backgroundColor: '#f4f4ee', borderRadius: 12, padding: 12, fontSize: 14, color: '#1a1c19', borderWidth: 1, borderColor: '#e2e3dd' }}
                />
              </View>
              
              <View style={{ flexDirection: 'row', gap: 16 }}>
                <View style={{ flex: 1, gap: 8 }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970' }}>We Buy (RM)</Text>
                  <TextInput 
                    keyboardType="decimal-pad"
                    value={newWasteData.buyPrice}
                    onChangeText={val => setNewWasteData(prev => ({...prev, buyPrice: val}))}
                    placeholder="0.00"
                    style={{ backgroundColor: '#f4f4ee', borderRadius: 12, padding: 12, fontSize: 14, color: '#3e683e', fontWeight: 'bold', borderWidth: 1, borderColor: '#e2e3dd' }}
                  />
                </View>

                <View style={{ flex: 1, gap: 8 }}>
                  <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970' }}>We Sell (RM)</Text>
                  <TextInput 
                    keyboardType="decimal-pad"
                    value={newWasteData.sellPrice}
                    onChangeText={val => setNewWasteData(prev => ({...prev, sellPrice: val}))}
                    placeholder="0.00"
                    style={{ backgroundColor: '#f4f4ee', borderRadius: 12, padding: 12, fontSize: 14, color: '#3e683e', fontWeight: 'bold', borderWidth: 1, borderColor: '#e2e3dd' }}
                  />
                </View>
              </View>
              
              <TouchableOpacity 
                onPress={createNewWaste}
                style={{ paddingVertical: 16, borderRadius: 16, backgroundColor: '#3e683e', alignItems: 'center', marginTop: 8 }}
              >
                <Text style={{ fontWeight: 'bold', color: 'white' }}>Create Material</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* New Zone Modal */}
      <Modal visible={isZoneModalOpen} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <View style={{ width: '100%', backgroundColor: 'white', borderRadius: 24, overflow: 'hidden', elevation: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24, borderBottomWidth: 1, borderBottomColor: 'rgba(194,200,190,0.2)' }}>
              <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1a1c19' }}>Add Service Zone</Text>
              <TouchableOpacity onPress={() => setIsZoneModalOpen(false)}>
                <X size={24} color="#727970" />
              </TouchableOpacity>
            </View>
            
            <View style={{ padding: 24, gap: 16 }}>
              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970' }}>Zone Name</Text>
                <TextInput 
                  value={newZoneData.name}
                  onChangeText={val => setNewZoneData(prev => ({...prev, name: val}))}
                  placeholder="e.g. North Zone"
                  style={{ backgroundColor: '#f4f4ee', borderRadius: 12, padding: 12, fontSize: 14, color: '#1a1c19', borderWidth: 1, borderColor: '#e2e3dd' }}
                />
              </View>
              
              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970' }}>Postcodes (Comma Separated)</Text>
                <TextInput 
                  value={newZoneData.postcodes}
                  onChangeText={val => setNewZoneData(prev => ({...prev, postcodes: val}))}
                  placeholder="e.g. 11900, 11700"
                  style={{ backgroundColor: '#f4f4ee', borderRadius: 12, padding: 12, fontSize: 14, color: '#1a1c19', borderWidth: 1, borderColor: '#e2e3dd' }}
                />
              </View>

              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 10, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 1, color: '#727970' }}>Operating Days (Comma Separated)</Text>
                <TextInput 
                  value={newZoneData.operating_days}
                  onChangeText={val => setNewZoneData(prev => ({...prev, operating_days: val}))}
                  placeholder="e.g. Monday, Wednesday"
                  style={{ backgroundColor: '#f4f4ee', borderRadius: 12, padding: 12, fontSize: 14, color: '#1a1c19', borderWidth: 1, borderColor: '#e2e3dd' }}
                />
              </View>
              
              <TouchableOpacity 
                onPress={handleCreateZone}
                style={{ paddingVertical: 16, borderRadius: 16, backgroundColor: '#3e683e', alignItems: 'center', marginTop: 8 }}
              >
                <Text style={{ fontWeight: 'bold', color: 'white' }}>Create Zone</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </View>
  );
}
