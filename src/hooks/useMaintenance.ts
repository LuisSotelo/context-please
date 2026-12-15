
import {
  useEffect,
} from 'react';

import {
  AppState,
} from 'react-native';

import {
  cleanupExpiredData,
} from '../repositories/retention.repository';

import {
  RETENTION_POLICY,
} from '../constants/retention.constants';

type MaintenanceOptions = {

  enabled: boolean;

  onCleanup: () => Promise<void>;
};

export function useMaintenance({

  enabled,

  onCleanup,

}: MaintenanceOptions): void {

  useEffect(() => {

    if (!enabled) return;

    let disposed = false;

    let running = false;

    async function runMaintenance() {

      if (

        disposed ||

        running ||

        AppState.currentState !== 'active'

      ) {

        return;
      }

      running = true;

      try {

        const result =
          await cleanupExpiredData();

        if (disposed) return;

        const changed =
          Object.values(result).some(
            count => count > 0
          );

        if (changed) {

          await onCleanup();
        }

        if (__DEV__) {

          console.log(
            '[Maintenance] Cleanup completed.'
          );
        }

      } catch {

        if (__DEV__) {

          console.warn(
            '[Maintenance] Cleanup failed.'
          );
        }

      } finally {

        running = false;
      }
    }

    const initialTimer =
      setTimeout(() => {

        void runMaintenance();

      }, 0);

    const interval =
      setInterval(() => {

        void runMaintenance();

      }, RETENTION_POLICY.CLEANUP_INTERVAL);

    const subscription =
      AppState.addEventListener(

        'change',

        state => {

          if (state === 'active') {

            void runMaintenance();
          }
        }
      );

    return () => {

      disposed = true;

      clearTimeout(initialTimer);

      clearInterval(interval);

      subscription.remove();
    };

  }, [enabled, onCleanup]);
}