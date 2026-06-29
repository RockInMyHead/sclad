import { useEffect } from 'react';
import { useWarehouseStore } from '@/store/warehouseStore';

/**
 * Хук для отслеживания GPS-позиции устройства.
 * Использует стандартный Geolocation API браузера.
 */
export function useGeolocation() {
  const setGpsCurrent = useWarehouseStore((s) => s.setGpsCurrent);
  const gpsHome = useWarehouseStore((s) => s.gpsHome);
  const setNavigationUserPosition = useWarehouseStore((s) => s.setNavigationUserPosition);

  useEffect(() => {
    const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
    if (!window.isSecureContext && !isLocalhost) {
      return;
    }

    if (!('geolocation' in navigator)) {
      console.warn('Geolocation не поддерживается вашим браузером');
      return;
    }

    // Используем enableHighAccuracy: false (сначала быстрый, неточный результат),
    // maximumAge: 30000 (кешируем позицию на 30 секунд вместо пере‑запроса),
    // enableHighAccuracy: true включаем только если gpsHome задан (навигация активирована)
    const options: PositionOptions = {
      enableHighAccuracy: Boolean(gpsHome),
      timeout: 10000,
      maximumAge: 30000,
    };

    const handleSuccess = (position: GeolocationPosition) => {
      const { latitude, longitude, accuracy } = position.coords;
      setGpsCurrent(latitude, longitude, accuracy);

      // Если задана "домашняя" точка (центр склада), автоматически обновляем 3D-позицию
      if (gpsHome) {
        const [homeLat, homeLng] = gpsHome;

        // Грубое преобразование Lat/Lng в метры (X, Z) относительно Home
        // 1 градус широты ~ 111 320 м
        // 1 градус долготы ~ 111 320 * cos(lat) м
        const dy = (latitude - homeLat) * 111320;
        const dx = (longitude - homeLng) * (111320 * Math.cos((homeLat * Math.PI) / 180));

        // В Three.js: X — ширина, Z — глубина (аналог Y в 2D картах)
        setNavigationUserPosition([dx, -dy]);
      }
    };

    const handleError = (error: GeolocationPositionError) => {
      // 1 = PERMISSION_DENIED — штатно, если пользователь не дал доступ
      if (error.code === 1) return;
      console.warn('Геолокация:', error.message);
    };

    const watchId = navigator.geolocation.watchPosition(handleSuccess, handleError, options);

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [gpsHome, setGpsCurrent, setNavigationUserPosition]);
}
