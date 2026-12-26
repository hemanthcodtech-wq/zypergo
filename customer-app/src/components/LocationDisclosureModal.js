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
 * Reusable Google Play Store-compliant Foreground Location Disclosure Modal for Customer App.
 * Never requests background location. Supports `inlineOverlay` mode for nested modals.
 */
export default function LocationDisclosureModal({
  visible = false,
  inlineOverlay = false,
  onAccept,
  onDecline,
}) {
  if (!visible) return null;

  const content = (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <Text style={styles.iconEmoji}>📍</Text>
        </View>

        <Text style={styles.badge}>LOCATION ACCESS DISCLOSURE</Text>
        <Text style={styles.title}>Allow Location While Using App</Text>

        <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
          <Text style={styles.leadText}>
            ZyperGo accesses your precise GPS location coordinates only while you are using the app to detect your pickup address and find nearby delivery vehicles.
          </Text>

          <View style={styles.infoBox}>
            <Text style={styles.infoRow}>
              <Text style={styles.infoLabel}>• Data Accessed: </Text>
              Precise GPS location coordinates only while the app is open on screen.
            </Text>
            <Text style={styles.infoRow}>
              <Text style={styles.infoLabel}>• How It Is Used: </Text>
              Autofills your pickup address when you tap Locate Me and calculates accurate route distance.
            </Text>
            <Text style={styles.infoRow}>
              <Text style={styles.infoLabel}>• Who It Is Shared With: </Text>
              Shared only with your assigned Delivery Captain and ZyperGo dispatch to complete your pickup.
            </Text>
          </View>

          <Text style={styles.policyNote}>
            ZyperGo Customer does NOT track your location in the background when the app is closed.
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
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '86%',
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
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 3,
    borderColor: '#99F6E4',
  },
  iconEmoji: {
    fontSize: 28,
  },
  badge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#006D77',
    backgroundColor: '#CCFBF1',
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
    backgroundColor: '#006D77',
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
