window.MatiHeritageGeofence = (() => {
  function distanceInMeters(fromLat, fromLng, toLat, toLng) {
    const radians = (degrees) => (degrees * Math.PI) / 180;
    const latitudeDelta = radians(toLat - fromLat);
    const longitudeDelta = radians(toLng - fromLng);
    const arc =
      Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(radians(fromLat)) *
        Math.cos(radians(toLat)) *
        Math.sin(longitudeDelta / 2) ** 2;

    return 6371000 * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc));
  }

  function check(site, radiusMeters) {
    if (!navigator.geolocation) {
      return Promise.reject(new Error("LOCATION_UNAVAILABLE"));
    }

    const latitude = Number(site?.lat);
    const longitude = Number(site?.lng);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return Promise.reject(new Error("INVALID_SITE_COORDINATES"));
    }

    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          const distanceMeters = distanceInMeters(
            coords.latitude,
            coords.longitude,
            latitude,
            longitude,
          );
          resolve({
            allowed: distanceMeters <= radiusMeters,
            distanceMeters,
          });
        },
        (error) => {
          reject(
            error.code === error.PERMISSION_DENIED
              ? error
              : new Error(
                  error.code === error.POSITION_UNAVAILABLE
                    ? "LOCATION_UNAVAILABLE"
                    : error.message,
                ),
          );
        },
        { enableHighAccuracy: false, maximumAge: 30000, timeout: 10000 },
      );
    });
  }

  return { check };
})();
