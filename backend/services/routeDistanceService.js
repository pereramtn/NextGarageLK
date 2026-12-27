
const getRoadDistance = async (originCoordinates, destinationCoordinates) => {
    try {
        if (
            !Array.isArray(originCoordinates) ||
            !Array.isArray(destinationCoordinates) ||
            originCoordinates.length !== 2 ||
            destinationCoordinates.length !== 2
        ) {
            throw new Error("Invalid location coordinates");
        }

        // GeoJSON: [longitude, latitude]
        const [originLng, originLat] = originCoordinates;
        const [destinationLng, destinationLat] = destinationCoordinates;

        if (
            ![originLng, originLat, destinationLng, destinationLat].every(
                Number.isFinite
            ) ||
            Math.abs(originLng) > 180 ||
            Math.abs(destinationLng) > 180 ||
            Math.abs(originLat) > 90 ||
            Math.abs(destinationLat) > 90
        ) {
            throw new Error("Invalid GPS coordinates");
        }

        const url =
            `https://router.project-osrm.org/route/v1/driving/` +
            `${originLng},${originLat};${destinationLng},${destinationLat}` +
            `?overview=false`;

        const controller = new AbortController();

        const timeout = setTimeout(() => controller.abort(), 15000);

        try {
            const response = await fetch(url, {
                method: "GET",
                signal: controller.signal,
                headers: {
                    Accept: "application/json"
                }
            });

            if (!response.ok) {
                throw new Error(`OSRM request failed: ${response.status}`);
            }

            const data = await response.json();

            if (
                data.code !== "Ok" ||
                !Array.isArray(data.routes) ||
                data.routes.length === 0
            ) {
                throw new Error("Road route not found");
            }

            const route = data.routes[0];

            if (
                !Number.isFinite(route.distance) ||
                route.distance <= 0 ||
                !Number.isFinite(route.duration) ||
                route.duration < 0
            ) {
                throw new Error("Invalid route information");
            }

            return {
                distanceKm: route.distance / 1000,
                durationMinutes: route.duration / 60
            };
        } finally {
            clearTimeout(timeout);
        }
    } catch (error) {
        console.error("Road distance calculation error:", error);

        throw new Error(
            error.name === "AbortError"
                ? "Road distance request timed out"
                : error.message || "Unable to calculate road distance"
        );
    }
};

module.exports = {
    getRoadDistance
};
