import React, { useState, useEffect, useRef } from 'react';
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
  Image,
  Switch,
  Linking,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { getSavedLocation, setSavedLocation } from '../services/customerCache';
import {
  checkForegroundLocationGranted,
  getCurrentGpsCoords,
  reverseGeocode,
  searchPlaces,
  resolvePlaceDetails,
  getGoogleRouteDistance,
} from '../services/locationService';
import LocationDisclosureModal from '../components/LocationDisclosureModal';

const VEHICLE_ASSETS = {
  Scooter: require('../../assets/vehicles/scooter.png'),
  'Mini 3W': require('../../assets/vehicles/mini3w.png'),
  '3 Wheeler': require('../../assets/vehicles/threewheeler.png'),
  'Tata Ace': require('../../assets/vehicles/tataace.png'),
  'Pickup 8ft': require('../../assets/vehicles/pickup8ft.png'),
  'Pickup 9ft': require('../../assets/vehicles/pickup9ft.png'),
  '14ft': require('../../assets/vehicles/truck14ft.png'),
  '17ft': require('../../assets/vehicles/truck17ft.png'),
};

function getVehicleImage(v) {
  const key = v?.vehicleType || '';
  if (VEHICLE_ASSETS[key]) return VEHICLE_ASSETS[key];
  const lower = `${key} ${v?.displayName || ''}`.toLowerCase();
  if (lower.includes('17ft')) return VEHICLE_ASSETS['17ft'];
  if (lower.includes('14ft')) return VEHICLE_ASSETS['14ft'];
  if (lower.includes('9ft')) return VEHICLE_ASSETS['Pickup 9ft'];
  if (lower.includes('8ft')) return VEHICLE_ASSETS['Pickup 8ft'];
  if (lower.includes('ace')) return VEHICLE_ASSETS['Tata Ace'];
  if (lower.includes('mini')) return VEHICLE_ASSETS['Mini 3W'];
  if (lower.includes('3') || lower.includes('auto')) return VEHICLE_ASSETS['3 Wheeler'];
  return VEHICLE_ASSETS.Scooter;
}

const DEFAULT_VEHICLES = [
  { vehicleType: 'Scooter', displayName: 'Scooter (Bike)', maxWeight: 20, baseFare: 50, baseKm: 3, perKm: 7, etaText: '10 mins' },
  { vehicleType: 'Mini 3W', displayName: 'Mini 3W', maxWeight: 90, baseFare: 90, baseKm: 4, perKm: 9, etaText: '5 mins' },
  { vehicleType: '3 Wheeler', displayName: '3 Wheeler (Auto)', maxWeight: 500, baseFare: 160, baseKm: 4, perKm: 14, etaText: '5 mins' },
  { vehicleType: 'Tata Ace', displayName: 'Tata Ace', maxWeight: 750, baseFare: 280, baseKm: 5, perKm: 18, etaText: '10 mins' },
  { vehicleType: 'Pickup 8ft', displayName: 'Pickup 8ft', maxWeight: 1200, baseFare: 420, baseKm: 5, perKm: 22, etaText: '10 mins' },
  { vehicleType: 'Pickup 9ft', displayName: 'Pickup 9ft', maxWeight: 1700, baseFare: 520, baseKm: 5, perKm: 26, etaText: '10 mins' },
  { vehicleType: '14ft', displayName: '14ft Truck', maxWeight: 3500, baseFare: 800, baseKm: 10, perKm: 32, etaText: '15 mins' },
  { vehicleType: '17ft', displayName: '17ft Truck', maxWeight: 6000, baseFare: 1200, baseKm: 10, perKm: 42, etaText: '20 mins' },
];

const PARCEL_CATEGORIES = [
  'General Parcel',
  'Documents & Books',
  'Electronics & Gadgets',
  'Clothing & Apparel',
  'Food & Groceries',
  'Household Items',
  'Fragile / Glassware',
  'Industrial & B2B',
];

const WEIGHT_OPTIONS = [
  { value: '1', label: '1 kg (Document)' },
  { value: '5', label: 'Up to 5 kg (Small)' },
  { value: '20', label: 'Up to 20 kg (Scooter)' },
  { value: '90', label: 'Up to 90 kg (Mini 3W)' },
  { value: '500', label: 'Up to 500 kg (3 Wheeler)' },
  { value: '750', label: 'Up to 750 kg (Tata Ace)' },
  { value: '1200', label: 'Up to 1200 kg (Pickup 8ft)' },
  { value: '1700', label: 'Up to 1700 kg (Pickup 9ft)' },
  { value: '3500', label: 'Up to 3500 kg (14ft)' },
  { value: '6000', label: 'Up to 6000 kg (17ft)' },
];

const OUTSTATION_WEIGHT_PRESETS = ['1', '5', '10', '20', '50'];

const PROHIBITED_ITEMS = [
  { label: 'Passport', icon: 'book-outline' },
  { label: 'Drugs & Narcotics', icon: 'leaf-outline' },
  { label: 'Cheques/Drafts', icon: 'cash-outline' },
  { label: 'Credit and ATM cards', icon: 'card-outline' },
  { label: 'Batteries', icon: 'battery-charging-outline' },
  { label: 'Industrial Solvents', icon: 'flask-outline' },
  { label: 'Jewellery', icon: 'diamond-outline' },
  { label: 'Explosives', icon: 'flame-outline' },
  { label: 'Liquor', icon: 'wine-outline' },
];

function calcVehiclePrice(v, distKm) {
  const baseKm = v.baseKm ?? 3;
  const baseFare = v.baseFare ?? 50;
  const perKm = v.perKm ?? 7;
  const extraKm = Math.max(0, (distKm || baseKm) - baseKm);
  return Math.max(v.minimumCharge || baseFare, Math.round(baseFare + extraKm * perKm));
}

function getRecommendedVehicleType(weightVal, vehicleList) {
  const w = parseFloat(weightVal) || 1;
  const match = vehicleList.find((v) => (v.maxWeight || 20) >= w);
  return match ? match.vehicleType : vehicleList[vehicleList.length - 1]?.vehicleType || 'Scooter';
}

export default function BookingScreen({ initialServiceType = null, onClose, onBooked }) {
  const { user } = useAuth();
  // Step 0 = Service Popup (Within City / Outstation), 1 = Book Parcel, 2 = Vehicle, 3 = Schedule & Pay
  const [step, setStep] = useState(initialServiceType ? 1 : 0);
  const [serviceType, setServiceType] = useState(initialServiceType || 'Intracity');

  const [pickup, setPickup] = useState({ address: '', pincode: '500001', lat: null, lng: null });
  const [drop, setDrop] = useState({ address: '', pincode: '500001', lat: null, lng: null });
  const [pickupLink, setPickupLink] = useState('');
  const [dropLink, setDropLink] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [weight, setWeight] = useState('1');
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [showProhibitedModal, setShowProhibitedModal] = useState(false);
  const [prohibitedConfirmed, setProhibitedConfirmed] = useState(true);
  const [category, setCategory] = useState('General Parcel');
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [parcelImage, setParcelImage] = useState('');
  const [fragile, setFragile] = useState(false);
  const [cashOnDelivery, setCashOnDelivery] = useState(false);

  const [vehicles, setVehicles] = useState(DEFAULT_VEHICLES);
  const [selectedVehicle, setSelectedVehicle] = useState('Scooter');
  const [helpersNeeded, setHelpersNeeded] = useState(false);
  const [helperWorkType, setHelperWorkType] = useState('Load & Unload');
  const [helperCount, setHelperCount] = useState(1);

  const [pickupMode, setPickupMode] = useState('instant'); // 'instant' | 'scheduled'
  const [distanceKm, setDistanceKm] = useState(5);
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [submitting, setSubmitting] = useState(false);

  // Map picker modal state
  const [mapPicker, setMapPicker] = useState({ visible: false, target: 'pickup' });
  const [mapCoords, setMapCoords] = useState(null);
  const [mapAddr, setMapAddr] = useState('');
  const [mapPincode, setMapPincode] = useState('500001');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [resolvingAddr, setResolvingAddr] = useState(false);
  const pickerMapRef = useRef(null);

  const animatePickerTo = (lat, lng) => {
    const la = Number(lat);
    const ln = Number(lng);
    if (!Number.isFinite(la) || !Number.isFinite(ln)) return;
    setMapCoords({ latitude: la, longitude: ln });
    try {
      pickerMapRef.current?.animateToRegion(
        {
          latitude: la,
          longitude: ln,
          latitudeDelta: 0.012,
          longitudeDelta: 0.012,
        },
        350
      );
    } catch {}
  };

  const [showInlineDisclosure, setShowInlineDisclosure] = useState(false);
  const inlineDisclosureResolveRef = useRef(null);

  const requestInlineDisclosure = () =>
    new Promise((resolve) => {
      inlineDisclosureResolveRef.current = resolve;
      setShowInlineDisclosure(true);
    });

  useEffect(() => {
    getSavedLocation().then((loc) => {
      if (loc?.lat && loc?.lng) {
        const coords = { latitude: Number(loc.lat), longitude: Number(loc.lng) };
        setPickup({
          address: loc.formattedAddress || loc.address || '',
          pincode: loc.pincode || '500001',
          lat: Number(loc.lat),
          lng: Number(loc.lng),
        });
        setMapCoords(coords);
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

  // Auto-select recommended vehicle whenever weight changes
  useEffect(() => {
    const rec = getRecommendedVehicleType(weight, vehicles);
    setSelectedVehicle(rec);
  }, [weight, vehicles]);

  // Google Routes API road distance
  useEffect(() => {
    if (!pickup.lat || !pickup.lng || !drop.lat || !drop.lng) return;
    getGoogleRouteDistance(pickup.lat, pickup.lng, drop.lat, drop.lng).then((res) => {
      if (res?.distanceKm > 0) {
        setDistanceKm(Number(res.distanceKm.toFixed(1)));
      }
    });
  }, [pickup.lat, pickup.lng, drop.lat, drop.lng]);

  const handleMapLinkPaste = async (target, rawText) => {
    if (target === 'pickup') setPickupLink(rawText);
    else setDropLink(rawText);

    const trimmed = rawText.trim();
    if (!trimmed) return;

    let lat = null;
    let lng = null;
    const patterns = [
      /@(-?\d+\.\d+),(-?\d+\.\d+)/,
      /[?&](?:q|query|ll)=(-?\d+\.\d+),(-?\d+\.\d+)/,
      /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
    ];
    for (const p of patterns) {
      const m = trimmed.match(p);
      if (m) {
        lat = parseFloat(m[1]);
        lng = parseFloat(m[2]);
        break;
      }
    }

    if (lat == null && /^https?:\/\//i.test(trimmed)) {
      try {
        const res = await api.get(`/bookings/resolve-map-link?url=${encodeURIComponent(trimmed)}`);
        if (res.data?.success && res.data.lat && res.data.lng) {
          lat = Number(res.data.lat);
          lng = Number(res.data.lng);
        }
      } catch {}
    }

    if (lat != null && lng != null) {
      const geo = await reverseGeocode(lat, lng);
      const payload = {
        address: geo.formattedAddress,
        pincode: geo.pincode || '500001',
        lat,
        lng,
      };
      if (target === 'pickup') setPickup(payload);
      else setDrop(payload);
    }
  };

  const openPicker = async (target) => {
    setSearchQuery('');
    setSearchResults([]);
    const existing = target === 'pickup' ? pickup : drop;
    const exLat = Number(existing.lat);
    const exLng = Number(existing.lng);
    let startCoords =
      Number.isFinite(exLat) && Number.isFinite(exLng) && (exLat !== 0 || exLng !== 0)
        ? { latitude: exLat, longitude: exLng }
        : null;

    if (!startCoords) {
      const saved = await getSavedLocation();
      const sLat = Number(saved?.lat);
      const sLng = Number(saved?.lng);
      if (Number.isFinite(sLat) && Number.isFinite(sLng) && (sLat !== 0 || sLng !== 0)) {
        startCoords = { latitude: sLat, longitude: sLng };
      }
    }

    if (!startCoords) {
      const granted = await checkForegroundLocationGranted();
      if (granted) {
        const gps = await getCurrentGpsCoords();
        if (gps) startCoords = { latitude: gps.lat, longitude: gps.lng };
      }
    }

    const finalCoords = startCoords || { latitude: 17.385, longitude: 78.4867 };
    setMapCoords(finalCoords);
    setMapAddr(existing.address || '');
    setMapPicker({ visible: true, target });

    // Always refresh reverse address if empty
    if (!existing.address && startCoords) {
      setResolvingAddr(true);
      const geo = await reverseGeocode(startCoords.latitude, startCoords.longitude);
      setMapAddr(geo.formattedAddress);
      setMapPincode(geo.pincode || '500001');
      setResolvingAddr(false);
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
      animatePickerTo(gps.lat, gps.lng);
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
    if (!mapCoords) return;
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

  const handlePickParcelPhoto = async (useCamera = false) => {
    try {
      const perm = useCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (perm.status !== 'granted') {
        if (perm.canAskAgain === false) {
          Alert.alert(
            'Permission Required',
            `Please enable ${useCamera ? 'Camera' : 'Gallery'} permission in App Settings to attach a parcel photo.`,
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings().catch(() => {}) },
            ]
          );
        } else {
          Alert.alert(
            'Permission Required',
            `Allow ${useCamera ? 'camera' : 'gallery'} access to attach parcel photo.`
          );
        }
        return;
      }

      const res = useCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            cameraType: ImagePicker.CameraType.back,
            allowsEditing: false,
            quality: 0.5,
            base64: true,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.5,
            base64: true,
          });

      if (!res.canceled && res.assets?.[0]) {
        const a = res.assets[0];
        setParcelImage(a.base64 ? `data:image/jpeg;base64,${a.base64}` : a.uri);
      }
    } catch (err) {
      Alert.alert(
        useCamera ? 'Camera Error' : 'Gallery Error',
        err?.message || `Could not open ${useCamera ? 'camera' : 'gallery'}. Please try again or pick from Gallery.`
      );
    }
  };

  const selectedVehicleObj = vehicles.find((v) => v.vehicleType === selectedVehicle) || vehicles[0];
  const recommendedType = getRecommendedVehicleType(weight, vehicles);
  const baseVehiclePrice = calcVehiclePrice(selectedVehicleObj, distanceKm);
  const helperRate = helperWorkType === 'Load & Unload' ? 350 : 200;
  const helperTotalFee = helpersNeeded ? helperCount * helperRate : 0;
  const estimatedTotal = baseVehiclePrice + helperTotalFee;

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
          fragile,
          value: 500,
          prohibitedDeclared: prohibitedConfirmed,
        },
        photos: parcelImage ? { parcelUrl: parcelImage } : undefined,
        helpers: helpersNeeded
          ? { needed: true, count: helperCount, workType: helperWorkType }
          : { needed: false },
        scheduling: {
          type: pickupMode === 'instant' ? 'Now' : 'Later',
        },
        payment: {
          mode: cashOnDelivery ? 'Cash' : paymentMode,
          payer: cashOnDelivery ? 'Receiver' : 'Sender',
          status: cashOnDelivery || paymentMode === 'Cash' ? 'Pending' : 'Completed',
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

  // STEP 0: Bottom Sheet Popup ("Choose your service": Within City vs Outstation)
  if (step === 0) {
    return (
      <View style={styles.step0Backdrop}>
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />
        <View style={styles.step0Sheet}>
          <View style={styles.step0Header}>
            <Text style={styles.step0Title}>Choose your service</Text>
            <TouchableOpacity onPress={onClose} style={styles.step0Close}>
              <Ionicons name="close" size={18} color="#475569" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.serviceOption}
            onPress={() => {
              setServiceType('Intracity');
              setStep(1);
            }}
          >
            <View style={[styles.serviceIcon, { backgroundColor: '#EFF6FF' }]}>
              <Ionicons name="bicycle" size={24} color="#0052CC" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.serviceTitle}>Within City</Text>
              <Text style={styles.serviceSub}>Instant local pickup & drop across Hyderabad / city</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.serviceOption}
            onPress={() => {
              setServiceType('Outstation');
              setStep(1);
            }}
          >
            <View style={[styles.serviceIcon, { backgroundColor: '#FFF7ED' }]}>
              <Ionicons name="bus" size={24} color="#EA580C" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.serviceTitle}>Outstation</Text>
              <Text style={styles.serviceSub}>Intercity hub-to-hub & direct truck delivery</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => (step > 1 ? setStep(step - 1) : setStep(0))} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {step === 1 ? `Book Parcel (${serviceType === 'Intracity' ? 'Within City' : 'Outstation'})` : step === 2 ? 'Choose Your Delivery Vehicle' : 'Confirm & Schedule'}
        </Text>
        <View style={{ width: 32 }} />
      </View>

      {step === 1 && (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {/* Pickup Location */}
          <Text style={styles.label}>Pickup Location *</Text>
          <TouchableOpacity style={styles.pickerBtn} onPress={() => openPicker('pickup')}>
            <Ionicons name="radio-button-on" size={16} color="#16A34A" />
            <Text style={styles.pickerText} numberOfLines={2}>
              {pickup.address || 'Tap to choose pickup on map'}
            </Text>
            <Ionicons name="map-outline" size={18} color="#0052CC" />
          </TouchableOpacity>
          <TextInput
            style={styles.linkInput}
            placeholder="Or paste Google Maps pickup link..."
            placeholderTextColor="#94A3B8"
            value={pickupLink}
            onChangeText={(t) => handleMapLinkPaste('pickup', t)}
          />

          {/* Drop Location */}
          <Text style={styles.label}>Drop Location *</Text>
          <TouchableOpacity style={styles.pickerBtn} onPress={() => openPicker('drop')}>
            <Ionicons name="location" size={16} color="#DC2626" />
            <Text style={styles.pickerText} numberOfLines={2}>
              {drop.address || 'Tap to choose drop on map'}
            </Text>
            <Ionicons name="map-outline" size={18} color="#0052CC" />
          </TouchableOpacity>
          <TextInput
            style={styles.linkInput}
            placeholder="Or paste Google Maps drop link..."
            placeholderTextColor="#94A3B8"
            value={dropLink}
            onChangeText={(t) => handleMapLinkPaste('drop', t)}
          />

          {/* Receiver Details */}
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

          {/* Parcel Category Dropdown */}
          <Text style={styles.label}>Parcel Category</Text>
          <TouchableOpacity style={styles.dropdownBtn} onPress={() => setShowCategoryModal(true)}>
            <Text style={styles.dropdownText}>{category}</Text>
            <Ionicons name="chevron-down" size={18} color="#64748B" />
          </TouchableOpacity>

          {/* Weight Selection (Original Dropdown for Within City, Approx Input + Quick Chips for Outstation) */}
          {serviceType === 'Outstation' ? (
            <>
              <Text style={styles.label}>Approx. Weight (kg)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 8"
                placeholderTextColor="#94A3B8"
                value={weight}
                onChangeText={setWeight}
                keyboardType="decimal-pad"
              />
              <View style={styles.quickWeightBox}>
                <Text style={styles.quickWeightLabel}>Quick Approx. Weight</Text>
                <View style={styles.quickWeightRow}>
                  {OUTSTATION_WEIGHT_PRESETS.map((kg) => (
                    <TouchableOpacity
                      key={kg}
                      style={[styles.weightChip, weight === kg && styles.weightChipActive]}
                      onPress={() => setWeight(kg)}
                    >
                      <Text style={[styles.weightChipText, weight === kg && styles.weightChipTextActive]}>{kg} kg</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.label}>Parcel Weight</Text>
              <TouchableOpacity style={styles.dropdownBtn} onPress={() => setShowWeightModal(true)}>
                <Text style={styles.dropdownText}>
                  {WEIGHT_OPTIONS.find((o) => o.value === String(weight))?.label || `${weight || 1} kg`}
                </Text>
                <Ionicons name="chevron-down" size={18} color="#64748B" />
              </TouchableOpacity>
            </>
          )}

          {/* Parcel Photo (Camera / Gallery) + Prohibited Items Button */}
          <View style={styles.photoHeaderRow}>
            <Text style={[styles.label, { marginBottom: 0 }]}>Parcel Photo (Optional)</Text>
            <TouchableOpacity style={styles.prohibitedPill} onPress={() => setShowProhibitedModal(true)}>
              <Ionicons name="ban-outline" size={13} color="#DC2626" />
              <Text style={styles.prohibitedPillText}>Prohibited</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.photoRow}>
            <TouchableOpacity style={styles.photoBtn} onPress={() => handlePickParcelPhoto(true)}>
              <Ionicons name="camera" size={18} color="#0052CC" />
              <Text style={styles.photoBtnText}>Take Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.photoBtn} onPress={() => handlePickParcelPhoto(false)}>
              <Ionicons name="image" size={18} color="#0052CC" />
              <Text style={styles.photoBtnText}>Gallery</Text>
            </TouchableOpacity>
          </View>
          {!!parcelImage && (
            <View style={styles.photoPreviewWrap}>
              <Image source={{ uri: parcelImage }} style={styles.photoPreview} />
              <TouchableOpacity style={styles.removePhotoBtn} onPress={() => setParcelImage('')}>
                <Ionicons name="close-circle" size={22} color="#DC2626" />
              </TouchableOpacity>
            </View>
          )}

          {/* Fragile & COD Toggles */}
          <View style={styles.toggleCard}>
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>Fragile / Handle with Care</Text>
              <Switch value={fragile} onValueChange={setFragile} />
            </View>
            <View style={[styles.toggleRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.toggleLabel}>Cash on Delivery (Receiver Pays)</Text>
              <Switch value={cashOnDelivery} onValueChange={setCashOnDelivery} />
            </View>
          </View>

          {/* Prohibited Items Declaration Checkbox */}
          <TouchableOpacity
            style={styles.prohibitedCheckRow}
            activeOpacity={0.8}
            onPress={() => setProhibitedConfirmed((prev) => !prev)}
          >
            <View style={[styles.checkboxBox, prohibitedConfirmed && styles.checkboxBoxChecked]}>
              {prohibitedConfirmed && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
            </View>
            <Text style={styles.prohibitedCheckText}>
              I confirm my parcel does not contain any{' '}
              <Text
                style={styles.prohibitedLink}
                onPress={(e) => {
                  e.stopPropagation?.();
                  setShowProhibitedModal(true);
                }}
              >
                prohibited or illegal items
              </Text>
              .
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => {
              if (!pickup.address || !drop.address) {
                Alert.alert('Locations Required', 'Please select both Pickup and Drop locations.');
                return;
              }
              if (!prohibitedConfirmed) {
                Alert.alert(
                  'Prohibited Items Confirmation',
                  'Please confirm that your parcel does not contain any prohibited or illegal items.'
                );
                return;
              }
              setStep(2);
            }}
          >
            <Text style={styles.primaryBtnText}>Choose Vehicle →</Text>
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

            <View style={styles.recBanner}>
              <Ionicons name="sparkles" size={16} color="#047857" />
              <Text style={styles.recBannerText}>
                Based on your {weight || 1} kg parcel,{' '}
                <Text style={{ fontWeight: '900' }}>
                  {vehicles.find((v) => v.vehicleType === recommendedType)?.displayName || recommendedType}
                </Text>{' '}
                is recommended.
              </Text>
            </View>

            <View style={styles.vehGrid}>
              {vehicles.map((v) => {
                const price = calcVehiclePrice(v, distanceKm);
                const isSelected = selectedVehicle === v.vehicleType;
                const isRec = recommendedType === v.vehicleType;
                return (
                  <TouchableOpacity
                    key={v.vehicleType}
                    activeOpacity={0.85}
                    style={[styles.vehGridCard, isSelected && styles.vehGridCardActive]}
                    onPress={() => setSelectedVehicle(v.vehicleType)}
                  >
                    <View style={styles.vehGridTopRow}>
                      {isRec ? (
                        <View style={styles.recPill}>
                          <Text style={styles.recPillText}>Recommended</Text>
                        </View>
                      ) : (
                        <View />
                      )}
                      <View style={[styles.selectCircle, isSelected && styles.selectCircleActive]}>
                        {isSelected && <Ionicons name="checkmark" size={13} color="#FFFFFF" />}
                      </View>
                    </View>

                    <Image
                      source={getVehicleImage(v)}
                      style={styles.vehGridImage}
                      resizeMode="contain"
                    />

                    <Text style={styles.vehName} numberOfLines={1}>{v.displayName}</Text>
                    <Text style={styles.vehMeta}>Up to {v.maxWeight} kg</Text>

                    <View style={styles.etaRow}>
                      <Text style={styles.etaLabel}>⚡ Est.</Text>
                      <View style={styles.etaPill}>
                        <Text style={styles.etaPillText}>{v.etaText || '10 mins'}</Text>
                      </View>
                    </View>

                    <View style={styles.vehPriceRow}>
                      <View>
                        <Text style={styles.estPriceLabel}>Est. price</Text>
                        <Text style={styles.vehPrice}>₹{price}</Text>
                      </View>
                      <Text style={styles.vehDetailsHint}>Details ›</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Need Helpers Toggle */}
            {selectedVehicle !== 'Scooter' && (
              <View style={styles.helperCard}>
                <View style={styles.toggleRow}>
                  <View>
                    <Text style={styles.toggleLabel}>Need Helpers / Labour?</Text>
                    <Text style={{ fontSize: 11, color: '#64748B' }}>For loading & unloading heavy items</Text>
                  </View>
                  <Switch value={helpersNeeded} onValueChange={setHelpersNeeded} />
                </View>
                {helpersNeeded && (
                  <View style={{ marginTop: 10, gap: 8 }}>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {['Load Only', 'Unload Only', 'Load & Unload'].map((wt) => (
                        <TouchableOpacity
                          key={wt}
                          style={[styles.weightChip, helperWorkType === wt && styles.weightChipActive]}
                          onPress={() => setHelperWorkType(wt)}
                        >
                          <Text style={[styles.weightChipText, helperWorkType === wt && styles.weightChipTextActive]}>
                            {wt}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#334155' }}>Helpers:</Text>
                      {[1, 2, 3].map((cnt) => (
                        <TouchableOpacity
                          key={cnt}
                          style={[styles.weightChip, helperCount === cnt && styles.weightChipActive]}
                          onPress={() => setHelperCount(cnt)}
                        >
                          <Text style={[styles.weightChipText, helperCount === cnt && styles.weightChipTextActive]}>
                            {cnt}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )}
          </ScrollView>

          <View style={styles.bottomBar}>
            <View>
              <Text style={styles.bottomMeta}>
                {distanceKm} km • {selectedVehicleObj.displayName}
              </Text>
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
            <Text style={styles.summaryLine}>Parcel: {weight || 1} kg • {category}</Text>
            <Text style={styles.summaryLine}>Vehicle: {selectedVehicleObj.displayName}</Text>
            {helpersNeeded && (
              <Text style={styles.summaryLine}>Helpers: {helperCount} ({helperWorkType}) • ₹{helperTotalFee}</Text>
            )}
            <Text style={[styles.summaryLine, { fontSize: 16, color: '#0052CC', marginTop: 4 }]}>
              Total Amount: ₹{estimatedTotal}
            </Text>
          </View>

          <Text style={styles.label}>Pickup Timing</Text>
          <View style={styles.segRow}>
            {[
              { id: 'instant', label: 'Instant Pickup (Now)' },
              { id: 'scheduled', label: 'Schedule Later' },
            ].map((pm) => (
              <TouchableOpacity
                key={pm.id}
                style={[styles.segBtn, pickupMode === pm.id && styles.segBtnActive]}
                onPress={() => setPickupMode(pm.id)}
              >
                <Text style={[styles.segText, pickupMode === pm.id && styles.segTextActive]}>{pm.label}</Text>
              </TouchableOpacity>
            ))}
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

      {/* Category Picker Modal */}
      <Modal visible={showCategoryModal} transparent animationType="slide">
        <View style={styles.catBackdrop}>
          <View style={styles.catSheet}>
            <Text style={styles.catTitle}>Select Parcel Category</Text>
            {PARCEL_CATEGORIES.map((c) => (
              <TouchableOpacity
                key={c}
                style={[styles.catItem, category === c && { backgroundColor: '#EFF6FF' }]}
                onPress={() => {
                  setCategory(c);
                  setShowCategoryModal(false);
                }}
              >
                <Text style={[styles.catItemText, category === c && { color: '#0052CC', fontWeight: '900' }]}>
                  {c}
                </Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.catCloseBtn} onPress={() => setShowCategoryModal(false)}>
              <Text style={styles.catCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Weight Picker Modal */}
      <Modal visible={showWeightModal} transparent animationType="slide" onRequestClose={() => setShowWeightModal(false)}>
        <View style={styles.catBackdrop}>
          <View style={[styles.catSheet, { maxHeight: '75%' }]}>
            <Text style={styles.catTitle}>Select Parcel Weight</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {WEIGHT_OPTIONS.map((opt) => {
                const active = String(weight) === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.catItem, active && { backgroundColor: '#EFF6FF' }]}
                    onPress={() => {
                      setWeight(opt.value);
                      setShowWeightModal(false);
                    }}
                  >
                    <Text style={[styles.catItemText, active && { color: '#0052CC', fontWeight: '900' }]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity style={styles.catCloseBtn} onPress={() => setShowWeightModal(false)}>
              <Text style={styles.catCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Items Not Allowed for Shipping Modal */}
      <Modal visible={showProhibitedModal} transparent animationType="slide" onRequestClose={() => setShowProhibitedModal(false)}>
        <TouchableOpacity
          style={styles.catBackdrop}
          activeOpacity={1}
          onPress={() => setShowProhibitedModal(false)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.prohibitedSheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.prohibitedHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.prohibitedTitle}>Items not Allowed for Shipping</Text>
                <Text style={styles.prohibitedSub}>
                  The following items cannot be shipped due to safety and legal restrictions.
                </Text>
              </View>
              <TouchableOpacity style={styles.prohibitedCloseIcon} onPress={() => setShowProhibitedModal(false)}>
                <Ionicons name="close" size={18} color="#475569" />
              </TouchableOpacity>
            </View>

            <View style={styles.prohibitedGrid}>
              {PROHIBITED_ITEMS.map((item) => (
                <View key={item.label} style={styles.prohibitedGridItem}>
                  <View style={styles.prohibitedCircle}>
                    <Ionicons name={item.icon} size={22} color="#0F172A" />
                    <View style={styles.prohibitedSlash} />
                  </View>
                  <Text style={styles.prohibitedItemLabel}>{item.label}</Text>
                </View>
              ))}
            </View>

            <TouchableOpacity style={styles.prohibitedGotItBtn} onPress={() => setShowProhibitedModal(false)}>
              <Text style={styles.prohibitedGotItText}>Got it</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Full-Screen Map Picker Overlay (Rendered directly without Modal to prevent Android MapView crash) */}
      {mapPicker.visible && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#FFFFFF', zIndex: 999 }}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => setMapPicker({ visible: false, target: 'pickup' })} style={styles.backBtn}>
              <Ionicons name="close" size={22} color="#0F172A" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>
              Choose {mapPicker.target === 'pickup' ? 'Pickup' : 'Drop'} Location
            </Text>
            <View style={{ width: 32 }} />
          </View>

          <View style={[styles.searchWrap, { zIndex: 50, elevation: 6 }]}>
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
                    key={item.placeId || i}
                    style={styles.searchItem}
                    onPress={async () => {
                      setSearchResults([]);
                      setSearchQuery(item.mainText || item.text);
                      setMapAddr(item.text);
                      if (item.placeId) {
                        setResolvingAddr(true);
                        const details = await resolvePlaceDetails(item.placeId);
                        if (details) {
                          animatePickerTo(details.lat, details.lng);
                          setMapAddr(details.formattedAddress || item.text);
                          if (details.pincode) setMapPincode(details.pincode);
                        }
                        setResolvingAddr(false);
                      } else {
                        const lat = Number(item.lat);
                        const lng = Number(item.lng);
                        if (Number.isFinite(lat) && Number.isFinite(lng)) {
                          animatePickerTo(lat, lng);
                        }
                      }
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
            {mapCoords && Number.isFinite(Number(mapCoords.latitude)) && Number.isFinite(Number(mapCoords.longitude)) && (
              <MapView
                ref={pickerMapRef}
                key={`picker-${mapPicker.target}`}
                style={{ flex: 1 }}
                initialRegion={{
                  latitude: Number(mapCoords.latitude),
                  longitude: Number(mapCoords.longitude),
                  latitudeDelta: 0.012,
                  longitudeDelta: 0.012,
                }}
                onPress={async (e) => {
                  const lat = Number(e?.nativeEvent?.coordinate?.latitude);
                  const lng = Number(e?.nativeEvent?.coordinate?.longitude);
                  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
                  animatePickerTo(lat, lng);
                  setResolvingAddr(true);
                  const geo = await reverseGeocode(lat, lng);
                  setMapAddr(geo.formattedAddress);
                  setMapPincode(geo.pincode || '500001');
                  setResolvingAddr(false);
                }}
              >
                <Marker coordinate={{ latitude: Number(mapCoords.latitude), longitude: Number(mapCoords.longitude) }} />
              </MapView>
            )}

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
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  step0Backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  step0Sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 30,
  },
  step0Header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  step0Title: { fontSize: 20, fontWeight: '900', color: '#0F172A' },
  step0Close: { padding: 6, backgroundColor: '#F1F5F9', borderRadius: 99 },
  serviceOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 15,
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  serviceIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  serviceTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  serviceSub: { fontSize: 11.5, fontWeight: '600', color: '#64748B', marginTop: 2 },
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
  headerTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 36 },
  segRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  segBtn: { flex: 1, paddingVertical: 11, borderRadius: 12, backgroundColor: '#E2E8F0', alignItems: 'center' },
  segBtnActive: { backgroundColor: '#0052CC' },
  segText: { fontSize: 12.5, fontWeight: '800', color: '#475569' },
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
    padding: 13,
    marginBottom: 6,
  },
  pickerText: { flex: 1, fontSize: 13, fontWeight: '700', color: '#0F172A' },
  linkInput: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 11.5,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 14,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
  },
  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 14,
  },
  dropdownText: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  weightChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  weightChipActive: { backgroundColor: '#0052CC', borderColor: '#0052CC' },
  weightChipText: { fontSize: 12, fontWeight: '800', color: '#334155' },
  weightChipTextActive: { color: '#FFFFFF' },
  row3: { flexDirection: 'row', gap: 8 },
  photoRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  photoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    paddingVertical: 12,
  },
  photoBtnText: { fontSize: 12.5, fontWeight: '800', color: '#0052CC' },
  photoPreviewWrap: { position: 'relative', alignSelf: 'flex-start', marginBottom: 12 },
  photoPreview: { width: 96, height: 96, borderRadius: 12 },
  removePhotoBtn: { position: 'absolute', top: -8, right: -8, backgroundColor: '#FFFFFF', borderRadius: 12 },
  toggleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  toggleLabel: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  primaryBtn: { backgroundColor: '#0052CC', borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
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
    marginBottom: 10,
  },
  routeTitle: { flex: 1, fontSize: 13, fontWeight: '800', color: '#0F172A', marginRight: 8 },
  distBadge: { backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  distText: { fontSize: 12, fontWeight: '900', color: '#0052CC' },
  recBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  recBannerText: { flex: 1, fontSize: 11.5, fontWeight: '600', color: '#065F46' },
  vehGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  vehGridCard: {
    width: '48.3%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  vehGridCardActive: {
    borderColor: '#0052CC',
    backgroundColor: '#F8FBFF',
    borderWidth: 2,
  },
  vehGridTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 24,
    marginBottom: 4,
  },
  selectCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  selectCircleActive: {
    backgroundColor: '#0052CC',
    borderColor: '#0052CC',
  },
  vehGridImage: {
    width: '100%',
    height: 88,
    marginVertical: 6,
  },
  vehName: { fontSize: 13.5, fontWeight: '900', color: '#0F172A' },
  recPill: { backgroundColor: '#10B981', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  recPillText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' },
  vehMeta: { fontSize: 11.5, fontWeight: '600', color: '#64748B', marginTop: 2 },
  etaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 7 },
  etaLabel: { fontSize: 10.5, fontWeight: '700', color: '#64748B' },
  etaPill: { backgroundColor: '#ECFDF5', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  etaPillText: { fontSize: 10.5, fontWeight: '800', color: '#059669' },
  vehPriceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  estPriceLabel: { fontSize: 9.5, fontWeight: '700', color: '#94A3B8' },
  vehPrice: { fontSize: 17, fontWeight: '900', color: '#0052CC' },
  vehDetailsHint: { fontSize: 10.5, fontWeight: '800', color: '#64748B', marginBottom: 2 },
  helperCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 4,
  },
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
  catBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  catSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, paddingBottom: 28 },
  catTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A', marginBottom: 12 },
  catItem: { paddingVertical: 12, paddingHorizontal: 12, borderRadius: 12 },
  catItemText: { fontSize: 14, fontWeight: '700', color: '#334155' },
  catCloseBtn: { marginTop: 10, paddingVertical: 12, alignItems: 'center', backgroundColor: '#F1F5F9', borderRadius: 12 },
  catCloseText: { fontSize: 13, fontWeight: '800', color: '#475569' },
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
  quickWeightBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  quickWeightLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  quickWeightRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    marginTop: 4,
  },
  prohibitedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  prohibitedPillText: { fontSize: 11, fontWeight: '800', color: '#DC2626' },
  prohibitedCheckRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  checkboxBox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#94A3B8',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxBoxChecked: { backgroundColor: '#0052CC', borderColor: '#0052CC' },
  prohibitedCheckText: { flex: 1, fontSize: 11.5, fontWeight: '600', color: '#475569', lineHeight: 16 },
  prohibitedLink: { color: '#DC2626', fontWeight: '900', textDecorationLine: 'underline' },
  prohibitedSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#CBD5E1',
    borderRadius: 99,
    alignSelf: 'center',
    marginBottom: 14,
  },
  prohibitedHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  prohibitedTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  prohibitedSub: { fontSize: 11.5, fontWeight: '600', color: '#64748B', marginTop: 4, lineHeight: 16 },
  prohibitedCloseIcon: { padding: 6, backgroundColor: '#F1F5F9', borderRadius: 99 },
  prohibitedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 18,
    rowGap: 18,
  },
  prohibitedGridItem: { width: '33.33%', alignItems: 'center', paddingHorizontal: 4 },
  prohibitedCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2.5,
    borderColor: '#DC2626',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  prohibitedSlash: {
    position: 'absolute',
    width: 42,
    height: 2.5,
    backgroundColor: '#DC2626',
    borderRadius: 99,
    transform: [{ rotate: '-45deg' }],
  },
  prohibitedItemLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 14,
  },
  prohibitedGotItBtn: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 22,
  },
  prohibitedGotItText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
});
