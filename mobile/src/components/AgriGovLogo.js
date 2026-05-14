import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors } from '../theme/colors';

export default function AgriGovLogo({ size = 24, variant = 'dark', showText = true }) {
  const isDark = variant === 'dark';
  const iconBg = isDark ? Colors.primary : 'rgba(255, 255, 255, 0.2)';
  const iconColor = '#FFFFFF';
  const textColor = isDark ? Colors.primary : '#FFFFFF';

  return (
    <View style={styles.container}>
      <View style={[
        styles.iconBox, 
        { 
          width: size * 1.6, 
          height: size * 1.6, 
          backgroundColor: iconBg,
          borderRadius: size * 0.4
        }
      ]}>
        <MaterialIcons name="agriculture" size={size} color={iconColor} />
      </View>
      {showText && (
        <Text style={[
          styles.text, 
          { 
            fontSize: size * 1, 
            color: textColor,
            marginLeft: size * 0.4
          }
        ]}>
          AgriGov
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: -0.5,
  },
});
