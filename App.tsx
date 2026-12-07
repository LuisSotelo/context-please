
import { useState, useEffect } from 'react';
import NearbyTransport from './modules/nearby-transport';
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  StatusBar,
} from 'react-native';

import {
   SafeAreaProvider,
   SafeAreaView,
} from 'react-native-safe-area-context';

export default function App() {
  const [gossipMode, setGossipMode] = useState(false);

   useEffect(() => {
    console.log(NearbyTransport.hello());

    const subscription = NearbyTransport.addListener(
      'onStatusChanged',
      (event) => {
        console.log('Native event:', event);
      }
    );

    NearbyTransport.testConnection()
      .then((result) => {
        console.log('Native test:', result);
      })
      .catch((error) => {
        console.error('Native error:', error);
      });

    return () => subscription.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" />

        <Text style={styles.logo}>context please.</Text>

        <Text style={styles.tagline}>
          No names. No profiles. Just context.
        </Text>

        <View style={styles.card}>
          <View
            style={[
              styles.indicator,
              {
                backgroundColor: gossipMode
                  ? '#4ade80'
                  : '#71717a',
              },
            ]}
          />

          <Text style={styles.status}>
            {gossipMode
              ? 'Gossip mode enabled'
              : 'Gossip mode disabled'}
          </Text>

          <Text style={styles.description}>
            {gossipMode
              ? 'Discovery simulation active.'
              : 'You are currently invisible.'}
          </Text>

          <Pressable
            style={styles.button}
            onPress={() => setGossipMode(previous => !previous)}
          >
            <Text style={styles.buttonText}>
              {gossipMode
                ? 'Go invisible'
                : 'Find some gossip'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.inboxHeader}>
          <Text style={styles.heading}>Your gossip</Text>
          <Text style={styles.counter}>0 / 10</Text>
        </View>

        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>
            Nothing suspicious... yet.
          </Text>

          <Text style={styles.description}>
            Cross paths with someone to discover a story.
          </Text>
        </View>

        <Text style={styles.footer}>
          Experimental build — v0.1.0
        </Text>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#141419',
    padding: 24,
  },
  logo: {
    color: '#e2d5ff',
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -1.5,
  },
  tagline: {
    color: '#a1a1aa',
    fontSize: 14,
    marginTop: 6,
    marginBottom: 32,
  },
  card: {
    backgroundColor: '#24232d',
    padding: 24,
    borderRadius: 20,
    alignItems: 'center',
  },
  indicator: {
    height: 14,
    width: 14,
    borderRadius: 7,
    marginBottom: 16,
  },
  status: {
    color: '#ffffff',
    fontSize: 19,
    fontWeight: '700',
    marginBottom: 8,
  },
  description: {
    color: '#a1a1aa',
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 22,
  },
  button: {
    backgroundColor: '#c4b0f8',
    borderRadius: 12,
    padding: 16,
    marginTop: 24,
    width: '100%',
  },
  buttonText: {
    color: '#211831',
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
  },
  inboxHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 32,
    alignItems: 'center',
  },
  heading: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '700',
  },
  counter: {
    color: '#c4b0f8',
    fontWeight: '600',
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  emptyTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 10,
  },
  footer: {
    color: '#71717a',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 12,
  },
});
