import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';

/**
 * Reusable Google Play Store-compliant Prominent Disclosure Modal.
 * Supports `inlineOverlay` so it can render cleanly on top of another open RN Modal on Android.
 */
export default function LocationDisclosureModal({
  visible = false,
  mode = 'background', // 'foreground' | 'background'
  inlineOverlay = false,
  onAccept,
  onDecline,
}) {
  if (!visible) return null;

  const isBackground = mode === 'background';

  const content = (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <Text style={styles.iconEmoji}>📍</Text>
        </View>

        <Text style={styles.badge}>
          {isBackground ? 'BACKGROUND LOCATION DISCLOSURE' : 'LOCATION ACCESS DISCLOSURE'}
        </Text>

        <Text style={styles.title}>
          {isBackground
            ? 'Allow Location & Background Tracking'
            : 'Allow Foreground Location Access'}
        </Text>

        <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
          <Text style={styles.leadText}>
            {isBackground
              ? 'ZyperGo Captain collects precise GPS location coordinates, speed, and heading to enable nearby delivery order matching, turn-by-turn navigation, and live shipment tracking even when the app is closed or not in use.'
              : 'ZyperGo collects your precise GPS location while you are using the app to detect your pickup address and show nearby delivery options.'}
          </Text>

          <View style={styles.infoBox}>
            <Text style={styles.infoRow}>
              <Text style={styles.infoLabel}>• Data Accessed: </Text>
              {isBackground
                ? 'Precise GPS location coordinates, vehicle speed, and heading direction.'
                : 'Precise GPS location coordinates (only while using the app).'}
            </Text>
            <Text style={styles.infoRow}>
              <Text style={styles.infoLabel}>• How It Is Used: </Text>
              {isBackground
                ? 'Powers nearby order alerts, route navigation in Google Maps, and continuous live delivery tracking even when the screen is off or the app is closed or not in use.'
                : 'Autofills your pickup address and calculates accurate distance estimates.'}
            </Text>
            <Text style={styles.infoRow}>
              <Text style={styles.infoLabel}>• Who It Is Shared With: </Text>
              {isBackground
                ? 'Shared strictly with the assigned Customer, Hub team, and ZyperGo Dispatch/Admin for live order tracking.'
                : 'Used by ZyperGo to match your booking with nearby verified Captains.'}
            </Text>
          </View>

          <Text style={styles.policyNote}>
            Your location is never sold to third parties. You can change or revoke this permission anytime in Android Settings.
          </Text>
        </ScrollView>

        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.declineButton}
            activeOpacity={0.75}
            onPress={onDecline}
          >
            <Text style={styles.declineText}>Decline</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.acceptButton}
            activeOpacity={0.85}
            onPress={onAccept}
          >
            <Text style={styles.acceptText}>Accept &amp; Continue</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  if (inlineOverlay) {
    return <View style={styles.inlineWrapper}>{content}</View>;
  }

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onDecline}
    >
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  inlineWrapper: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 99999,
    elevation: 999,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '88%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
  },
  iconCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 3,
    borderColor: '#FDE68A',
  },
  iconEmoji: {
    fontSize: 28,
  },
  badge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    letterSpacing: 0.7,
    marginBottom: 8,
    overflow: 'hidden',
  },
  title: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 8,
  },
  scrollArea: {
    width: '100%',
    flexGrow: 0,
  },
  leadText: {
    fontSize: 12.5,
    color: '#334155',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 12,
    fontWeight: '600',
  },
  infoBox: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
    gap: 7,
  },
  infoRow: {
    fontSize: 11.5,
    color: '#475569',
    lineHeight: 16.5,
  },
  infoLabel: {
    fontWeight: '800',
    color: '#0F172A',
  },
  policyNote: {
    fontSize: 10.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 15,
    marginBottom: 14,
  },
  actions: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
  },
  declineButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#64748B',
  },
  acceptButton: {
    flex: 1.4,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  acceptText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
