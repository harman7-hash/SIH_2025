import {db} from "./firebase.js"
import cron from "node-cron"
function getNewCoordinates(oldLocation) {
    const newLat = oldLocation.lat + (Math.random() - 0.5) * 0.01;
    const newLng = oldLocation.lng + (Math.random() - 0.5) * 0.01;
    return { lat: parseFloat(newLat.toFixed(6)), lng: parseFloat(newLng.toFixed(6)) };
}

/**
 * Checks all buses and updates only the ones that are currently active.
 */
export async function checkAndRunUpdates() {
    const now = new Date();
    console.log(`\n[${now.toLocaleTimeString()}] Running scheduled check...`);

    const busesRef = db.collection('buses');
    const snapshot = await busesRef.get();

    if (snapshot.empty) {
        console.log('No buses found in the database.');
        return;
    }

    const updatePromises = [];

    snapshot.forEach(doc => {
        const bus = doc.data();
        const departure = new Date(bus.route[0].departureTime);
        const arrival = new Date(bus.route[bus.route.length-1].arrivalTime);

        // Check if the bus should be on its route
        if (now >= departure && now <= arrival) {
            const newLocation = getNewCoordinates(bus.currentLocation);
            console.log(`  -> Bus ${bus.busId} is ON ROUTE. Updating location.`);

            const updatePromise = doc.ref.update({
                currentLocation: newLocation
            });
            updatePromises.push(updatePromise);

        } else if (now > arrival && bus.status !== 'ARRIVED') {
            console.log(`  -> Bus ${bus.busId} has ARRIVED. Marking as complete.`);

            // const updatePromise = doc.ref.update({
            //     status: 'ARRIVED' // Final status update
            // });
            // updatePromises.push(updatePromise);
        } else {
            // Bus is either scheduled for the future or already marked as arrived. Do nothing.
            console.log(`  -> Bus ${bus.busId} is idle (Status: ${bus.status}). No update needed.`);
        }
    });

    if (updatePromises.length > 0) {
        await Promise.all(updatePromises);
        console.log(`✅ Finished batch update for ${updatePromises.length} buses.`);
    } else {
        console.log('No buses required an update in this check.');
    }
}
// export async function update(bus_num){
//     const busesRef = db.collection(`buses/${bus_num}`);
//     const snapshot = await busesRef.get();
//     if (snapshot.empty) {
//         console.log('No buses found in the database.');
//         return;
//     }
//     // const updatePromise = snapshot.ref.update({
//     //     currentLocation: newLocation
//     // });
//     const val = await snapshot.ref({
//         currentLocation: {lat:93.333 , lng: 33.4555}
//     });
//
//
//
//
// }
// Schedule the checker to run every minute
cron.schedule('*/10 * * * * *', () => {
    checkAndRunUpdates();
});
console.log('🚌 Bus tracking service started. The script will check bus schedules every minute.');