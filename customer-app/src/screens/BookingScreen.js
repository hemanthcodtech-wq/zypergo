import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ActivityIndicator,
  Alert,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';
import LocationDisclosureModal from '../components/LocationDisclosureModal';
import { useAuth } from '../context/AuthContext';
import { getSavedLocation, setSavedLocation } from '../services/customerCache';
import {
  checkForegroundLocationGranted,
  getCurrentGpsCoords,
  reverseGeocode,
  searchPlaces,
  getGoogleRouteDistance,
} from '../services/locationService';

const DEFAULT_VEHICLES = [
  { vehicleType: 'Scooter', displayName: 'Scooter (Bike)', maxWeight: 20, baseFare: 50, baseKm: 3, perKm: 7, etaText: '10 mins' },
  { vehicleType: 'Mini 3W', displayName: 'Mini 3W', maxWeight: 90, baseFare: 90, baseKm: 4, perKm: 9, etaText: '5 mins' },
  { vehicleType: '3 Wheeler', displayName: '3 Wheeler (Auto)', maxWeight: 500, baseFare: 160, baseKm: 4, perKm: 14, etaText: '5 mins' },
  { vehicleType: 'Tata Ace', displayName: 'Tata Ace', maxWeight: 750, baseFare: 280, baseKm: 5, perKm: 18, etaText: '10 mins' },
  { vehicleType: 'Pickup 8ft', displayName: 'Pickup 8ft', maxWeight: 1200, baseFare: 420, baseKm: 5, perKm: 22, etaText: '10 mins' },
  { vehicleType: 'Pickup 9ft', displayName: 'Pickup 9ft', maxWeight: 1700, baseFare: 520, baseKm: 5, perKm: 26, etaText: '10 mins' },
];

function calcVehiclePrice(v, distKm) {
  const baseKm = v.baseKm ?? 3;
  const baseFare = v.baseFare ?? 50;
  const perKm = v.perKm ?? 7;
  const extraKm = Math.max(0, (distKm || baseKm) - baseKm);
  return Math.max(v.minimumCharge || baseFare, Math.round(baseFare + extraKm * perKm));
}

export default function BookingScreen({ initialServiceType = 'Intracity', onClose, onBooked, onRequestLocationDisclosure }) {
  const { user } = useAuth();
  const [step, setStep] = useState(1); // 1 = Locations & Parcel, 2 = Vehicle, 3 = Confirm & Pay
  const [serviceType, setServiceType] = useState(initialServiceType || 'Intracity');

  const [pickup, setPickup] = useState({ address: '', pincode: '500001', lat: null, lng: null });
  const [drop, setDrop] = useState({ address: '', pincode: '500001', lat: null, lng: null });
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [weight, setWeight] = useState('1');
  const [category, setCategory] = useState('General Parcel');

  const [vehicles, setVehicles] = useState(DEFAULT_VEHICLES);
  const [selectedVehicle, setSelectedVehicle] = useState('Scooter');
  const [distanceKm, setDistanceKm] = useState(5);
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [submitting, setSubmitting] = useState(false);

  // Map picker modal state
  const [mapPicker, setMapPicker] = useState({ visible: false, target: 'pickup' });
  const [mapCoords, setMapCoords] = useState({ latitude: 17.385, longitude: 78.4867 });
  const [mapAddr, setMapAddr] = useState('');
  const [mapPincode, setMapPincode] = useState('500001');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [resolvingAddr, setResolvingAddr] = useState(false);
  const [showInlineDisclosure, setShowInlineDisclosure] = useState(false);
  const inlineDisclosureResolveRef = React.useRef(null);

  const requestInlineDisclosure = () =>
    new Promise((resolve) => {
      inlineDisclosureResolveRef.current = resolve;
      setShowInlineDisclosure(true);
    });

  useEffect(() => {
    getSavedLocation().then((loc) => {
      if (loc?.lat && loc?.lng) {
        setPickup({
          address: loc.formattedAddress || loc.address || '',
          pincode: loc.pincode || '500001',
          lat: loc.lat,
          lng: loc.lng,
        });
        setMapCoords({ latitude: loc.lat, longitude: loc.lng });
      }
    });

    api.get('/pricing/public-vehicles')
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
          setVehicles(res.data.data.filter((v) => v.isActive !== false));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!pickup.lat || !pickup.lng || !drop.lat || !drop.lng) return;
    getGoogleRouteDistance(pickup.lat, pickup.lng, drop.lat, drop.lng).then((res) => {
      if (res?.distanceKm > 0) {
        setDistanceKm(Number(res.distanceKm.toFixed(1)));
      }
    });
  }, [pickup.lat, pickup.lng, drop.lat, drop.lng]);

  const openPicker = async (target) => {
    setSearchQuery('');
    setSearchResults([]);
    const existing = target === 'pickup' ? pickup : drop;
    let startCoords = existing.lat && existing.lng ? { latitude: existing.lat, longitude: existing.lng } : null;

    if (!startCoords && target === 'pickup') {
      const saved = await getSavedLocation();
      if (saved?.lat && saved?.lng) {
        startCoords = { latitude: saved.lat, longitude: saved.lng };
      }
    }

    if (startCoords) {
      setMapCoords(startCoords);
      setMapAddr(existing.address || '');
      setMapPicker({ visible: true, target });
    } else {
      setMapPicker({ visible: true, target });
      const granted = await checkForegroundLocationGranted();
      if (granted) {
        const gps = await getCurrentGpsCoords();
        if (gps) {
          setMapCoords({ latitude: gps.lat, longitude: gps.lng });
          const geo = await reverseGeocode(gps.lat, gps.lng);
          setMapAddr(geo.formattedAddress);
          setMapPincode(geo.pincode || '500001');
        }
      }
    }
  };

  const handleLocateInPicker = async () => {
    let granted = await checkForegroundLocationGranted();
    if (!granted) {
      const accepted = await requestInlineDisclosure();
      if (!accepted) return;
      const res = await Location.requestForegroundPermissionsAsync();
      granted = res.status === 'granted';
    }
    if (!granted) return;

    setResolvingAddr(true);
    const gps = await getCurrentGpsCoords();
    if (gps) {
      setMapCoords({ latitude: gps.lat, longitude: gps.lng });
      const geo = await reverseGeocode(gps.lat, gps.lng);
      setMapAddr(geo.formattedAddress);
      setMapPincode(geo.pincode || '500001');
    }
    setResolvingAddr(false);
  };

  const handleSearch = async (text) => {
    setSearchQuery(text);
    if (text.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const list = await searchPlaces(text);
    setSearchResults(list);
  };

  const confirmPickerLocation = async () => {
    const payload = {
      address: mapAddr || `${mapCoords.latitude.toFixed(5)}, ${mapCoords.longitude.toFixed(5)}`,
      pincode: mapPincode || '500001',
      lat: mapCoords.latitude,
      lng: mapCoords.longitude,
    };
    if (mapPicker.target === 'pickup') {
      setPickup(payload);
      await setSavedLocation({ ...payload, formattedAddress: payload.address });
    } else {
      setDrop(payload);
    }
    setMapPicker({ visible: false, target: 'pickup' });
  };

  const selectedVehicleObj = vehicles.find((v) => v.vehicleType === selectedVehicle) || vehicles[0];
  const estimatedTotal = calcVehiclePrice(selectedVehicleObj, distanceKm);

  const handleCreateBooking = async () => {
    setSubmitting(true);
    try {
      const res = await api.post('/bookings', {
        senderDetails: {
          name: user?.name || 'Customer',
          phone: user?.phone || '',
          email: user?.email || '',
        },
        pickupLocation: pickup,
        dropLocation: drop,
        receiver: {
          name: receiverName.trim() || 'Receiver',
          phone: receiverPhone.replace(/\D/g, '').slice(-10) || user?.phone || '9999999999',
        },
        packageDetails: {
          category: category || 'General Parcel',
          weight: Number(weight) || 1,
          value: 500,
          prohibitedDeclared: true,
        },
        payment: {
          mode: paymentMode,
          payer: 'Sender',
          status: paymentMode === 'Cash' ? 'Pending' : 'Completed',
        },
        vehicleType: selectedVehicleObj.vehicleType,
        distanceKm,
        pricing: { total: estimatedTotal },
        metadata: {
          vehicleType: selectedVehicleObj.vehicleType,
          distanceKm,
        },
        serviceType,
      });

      if (res.data?.success && res.data?.data) {
        onBooked?.(res.data.data);
      } else {
        Alert.alert('Booking Failed', res.data?.error || 'Could not create booking.');
      }
    } catch (err) {
      Alert.alert('Booking Error', err.response?.data?.error || 'Failed to place booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => (step > 1 ? setStep(step - 1) : onClose?.())} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {step === 1 ? 'Book Delivery' : step === 2 ? 'Choose Vehicle' : 'Confirm & Pay'}
        </Text>
        <View style={{ width: 32 }} />
      </View>

      {step === 1 && (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <View style={styles.segRow}>
            {['Intracity', 'Outstation'].map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.segBtn, serviceType === t && styles.segBtnActive]}
                onPress={() => setServiceType(t)}
              >
                <Text style={[styles.segText, serviceType === t && styles.segTextActive]}>
                  {t === 'Intracity' ? 'Within City' : 'Outstation'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Pickup Location *</Text>
          <TouchableOpacity style={styles.pickerBtn} onPress={() => openPicker('pickup')}>
            <Ionicons name="radio-button-on" size={16} color="#16A34A" />
            <Text style={styles.pickerText} numberOfLines={2}>
              {pickup.address || 'Tap to choose pickup on map'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.label}>Drop Location *</Text>
          <TouchableOpacity style={styles.pickerBtn} onPress={() => openPicker('drop')}>
            <Ionicons name="location" size={16} color="#DC2626" />
            <Text style={styles.pickerText} numberOfLines={2}>
              {drop.address || 'Tap to choose drop on map'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.label}>Receiver Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Receiver full name"
            placeholderTextColor="#94A3B8"
            value={receiverName}
            onChangeText={setReceiverName}
          />

          <Text style={styles.label}>Receiver Mobile *</Text>
          <TextInput
            style={styles.input}
            placeholder="10-digit mobile number"
            placeholderTextColor="#94A3B8"
            value={receiverPhone}
            onChangeText={(t) => setReceiverPhone(t.replace(/\D/g, '').slice(0, 10))}
            keyboardType="number-pad"
            maxLength={10}
          />

          <View style={styles.row2}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Weight (kg)</Text>
              <TextInput
                style={styles.input}
                value={weight}
                onChangeText={setWeight}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={{ flex: 1.5 }}>
              <Text style={styles.label}>Category</Text>
              <TextInput
                style={styles.input}
                value={category}
                onChangeText={setCategory}
              />
            </View>
          </View>

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => {
              if (!pickup.address || !drop.address) {
                Alert.alert('Locations Required', 'Please select both Pickup and Drop locations.');
                return;
              }
              setStep(2);
            }}
          >
            <Text style={styles.primaryBtnText}>Choose Vehicle</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {step === 2 && (
        <View style={{ flex: 1 }}>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            <View style={styles.routeSummary}>
              <Text style={styles.routeTitle} numberOfLines={1}>
                {pickup.address.split(',')[0]} → {drop.address.split(',')[0]}
              </Text>
              <View style={styles.distBadge}>
                <Text style={styles.distText}>{distanceKm} km</Text>
              </View>
            </View>

            {vehicles.map((v) => {
              const price = calcVehiclePrice(v, distanceKm);
              const isSelected = selectedVehicle === v.vehicleType;
              return (
                <TouchableOpacity
                  key={v.vehicleType}
                  style={[styles.vehCard, isSelected && styles.vehCardActive]}
                  onPress={() => setSelectedVehicle(v.vehicleType)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.vehName}>{v.displayName}</Text>
                    <Text style={styles.vehMeta}>
                      Up to {v.maxWeight} kg • {v.etaText || '10 mins'}
                    </Text>
                  </View>
                  <Text style={styles.vehPrice}>₹{price}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.bottomBar}>
            <View>
              <Text style={styles.bottomMeta}>{distanceKm} km • {selectedVehicleObj.displayName}</Text>
              <Text style={styles.bottomPrice}>₹{estimatedTotal}</Text>
            </View>
            <TouchableOpacity style={styles.continueBtn} onPress={() => setStep(3)}>
              <Text style={styles.continueText}>Continue</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {step === 3 && (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryHeading}>Booking Summary</Text>
            <Text style={styles.summaryLine}>Distance: {distanceKm} km</Text>
            <Text style={styles.summaryLine}>Vehicle: {selectedVehicleObj.displayName}</Text>
            <Text style={styles.summaryLine}>Total Amount: ₹{estimatedTotal}</Text>
          </View>

          <Text style={styles.label}>Payment Mode</Text>
          <View style={styles.segRow}>
            {['Cash', 'UPI'].map((m) => (
              <TouchableOpacity
                key={m}
                style={[styles.segBtn, paymentMode === m && styles.segBtnActive]}
                onPress={() => setPaymentMode(m)}
              >
                <Text style={[styles.segText, paymentMode === m && styles.segTextActive]}>{m}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={styles.primaryBtn} onPress={handleCreateBooking} disabled={submitting}>
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Confirm Booking • ₹{estimatedTotal}</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* Map Picker Modal */}
      <Modal visible={mapPicker.visible} animationType="slide">
        <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => setMapPicker({ visible: false, target: 'pickup' })} style={styles.backBtn}>
              <Ionicons name="close" size={22} color="#0F172A" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>
              Choose {mapPicker.target === 'pickup' ? 'Pickup' : 'Drop'} Location
            </Text>
            <View style={{ width: 32 }} />
          </View>

          <View style={styles.searchWrap}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search area, street, or landmark..."
              placeholderTextColor="#94A3B8"
              value={searchQuery}
              onChangeText={handleSearch}
            />
            {searchResults.length > 0 && (
              <ScrollView style={styles.searchList} keyboardShouldPersistTaps="handled">
                {searchResults.map((item, i) => (
                  <TouchableOpacity
                    key={i}
                    style={styles.searchItem}
                    onPress={() => {
                      setMapCoords({ latitude: item.lat, longitude: item.lng });
                      setMapAddr(item.text);
                      setSearchResults([]);
                      setSearchQuery(item.mainText || item.text);
                    }}
                  >
                    <Text style={styles.searchItemTitle}>{item.mainText}</Text>
                    {!!item.secondaryText && <Text style={styles.searchItemSub}>{item.secondaryText}</Text>}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>

          <View style={{ flex: 1 }}>
            <MapView
              style={{ flex: 1 }}
              region={{
                latitude: mapCoords.latitude,
                longitude: mapCoords.longitude,
                latitudeDelta: 0.012,
                longitudeDelta: 0.012,
              }}
              onPress={async (e) => {
                const { latitude, longitude } = e.nativeEvent.coordinate;
                setMapCoords({ latitude, longitude });
                setResolvingAddr(true);
                const geo = await reverseGeocode(latitude, longitude);
                setMapAddr(geo.formattedAddress);
                setMapPincode(geo.pincode || '500001');
                setResolvingAddr(false);
              }}
            >
              <Marker coordinate={mapCoords} />
            </MapView>

            <TouchableOpacity style={styles.gpsFab} onPress={handleLocateInPicker}>
              <Ionicons name="locate" size={20} color="#0052CC" />
            </TouchableOpacity>
          </View>

          <View style={styles.pickerFooter}>
            <Text style={styles.pickerAddr} numberOfLines={2}>
              {resolvingAddr ? 'Detecting address...' : mapAddr || 'Tap anywhere on map to pin'}
            </Text>
            <TouchableOpacity style={styles.primaryBtn} onPress={confirmPickerLocation}>
              <Text style={styles.primaryBtnText}>Confirm Location</Text>
            </TouchableOpacity>
          </View>

          <LocationDisclosureModal
            visible={showInlineDisclosure}
            inlineOverlay={true}
            onAccept={() => {
              setShowInlineDisclosure(false);
              if (inlineDisclosureResolveRef.current) {
                inlineDisclosureResolveRef.current(true);
                inlineDisclosureResolveRef.current = null;
              }
            }}
            onDecline={() => {
              setShowInlineDisclosure(false);
              if (inlineDisclosureResolveRef.current) {
                inlineDisclosureResolveRef.current(false);
                inlineDisclosureResolveRef.current = null;
              }
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 36 },
  segRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  segBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
  },
  segBtnActive: { backgroundColor: '#0052CC' },
  segText: { fontSize: 13, fontWeight: '800', color: '#475569' },
  segTextActive: { color: '#FFFFFF' },
  label: { fontSize: 11, fontWeight: '800', color: '#475569', textTransform: 'uppercase', marginBottom: 6 },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  pickerText: { flex: 1, fontSize: 13, fontWeight: '700', color: '#0F172A' },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 14,
  },
  row2: { flexDirection: 'row', gap: 10 },
  primaryBtn: {
    backgroundColor: '#0052CC',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  routeSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  routeTitle: { flex: 1, fontSize: 13, fontWeight: '800', color: '#0F172A', marginRight: 8 },
  distBadge: { backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  distText: { fontSize: 12, fontWeight: '900', color: '#0052CC' },
  vehCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  vehCardActive: { borderColor: '#0052CC', backgroundColor: '#EFF6FF' },
  vehName: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  vehMeta: { fontSize: 12, fontWeight: '600', color: '#64748B', marginTop: 2 },
  vehPrice: { fontSize: 18, fontWeight: '900', color: '#0052CC' },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  bottomMeta: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  bottomPrice: { fontSize: 20, fontWeight: '900', color: '#0F172A' },
  continueBtn: { backgroundColor: '#0052CC', paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12 },
  continueText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    gap: 6,
  },
  summaryHeading: { fontSize: 15, fontWeight: '900', color: '#0F172A', marginBottom: 4 },
  summaryLine: { fontSize: 13, fontWeight: '700', color: '#334155' },
  searchWrap: { padding: 12, backgroundColor: '#F8FAFC', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  searchList: { maxHeight: 180, backgroundColor: '#FFFFFF', marginTop: 6, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  searchItem: { padding: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  searchItemTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  searchItemSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  gpsFab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  pickerFooter: { padding: 16, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  pickerAddr: { fontSize: 13, fontWeight: '700', color: '#0F172A', marginBottom: 10 },
});
