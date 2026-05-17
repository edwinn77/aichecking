import React, { forwardRef, useImperativeHandle } from 'react';
import { View, Text, StyleSheet } from 'react-native';

const MapView = forwardRef((props: any, ref) => {
  useImperativeHandle(ref, () => ({
    animateToRegion: () => {},
  }));

  return (
    <View style={[styles.container, props.style]}>
      <Text style={styles.text}>Interactive map is not supported on web.</Text>
      <Text style={styles.subText}>Please use the mobile app to select a pin.</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#e2e5de',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  text: {
    color: '#434741',
    fontWeight: 'bold',
    fontSize: 16,
  },
  subText: {
    color: '#73796e',
    marginTop: 8,
    fontSize: 14,
  }
});

export default MapView;
