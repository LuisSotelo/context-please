
import {
  PermissionsAndroid,
  Platform,
} from 'react-native';

type AndroidPermission = Parameters<
  typeof PermissionsAndroid.request
>[0];

export async function requestNearbyPermissions():
  Promise<boolean> {

  if (Platform.OS !== 'android') {
    return false;
  }

  const apiLevel = Number(Platform.Version);

  // Compatibility requirements for Nearby 19.3.0.
  const permissions: AndroidPermission[] = [
    PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
  ];

  // Android 12 and newer.
  if (apiLevel >= 31) {
    permissions.push(
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    );
  }

  // Android 13 and newer.
  if (apiLevel >= 33) {
    permissions.push(
      PermissionsAndroid.PERMISSIONS.NEARBY_WIFI_DEVICES,
    );
  }

  // Request all required permissions together.
  const results =
    await PermissionsAndroid.requestMultiple(
      permissions
    );

  if (apiLevel >= 33) {

    const notificationPermission =
      await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );

    if (
      notificationPermission !==
      PermissionsAndroid.RESULTS.GRANTED
    ) {

      console.warn(
        'Notification permission denied.'
      );

    }
  }

  console.log('Android API level:', apiLevel);
  console.log('Nearby permissions:', results);

  const denied = permissions.filter(
    permission =>
      results[permission] !==
      PermissionsAndroid.RESULTS.GRANTED
  );

  if (denied.length > 0) {
    console.warn('Missing permissions:', denied);
    return false;
  }

  console.log('All nearby permissions granted.');

  return true;
}
