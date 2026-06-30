const fs = require('fs');
let code = fs.readFileSync('App.tsx', 'utf8');

code = code.replace(/fetchData\(userProfile.id, 0, true, 'GastroUpgradeOnPublish'\);/g, "console.log('Skipping GastroUpgradeOnPublish global fetch');");
code = code.replace(/fetchData\(userProfile.id, 0, true, 'LocalExpertUpgradeOnPublish'\);/g, "console.log('Skipping LocalExpertUpgradeOnPublish global fetch');");
code = code.replace(/fetchData\(userProfile.id, 0, true, 'SommelierUpgradeOnPublish'\);/g, "console.log('Skipping SommelierUpgradeOnPublish global fetch');");
code = code.replace(/fetchData\(userProfile.id, 0, true, 'GastroPublish'\);/g, "console.log('Skipping GastroPublish global fetch');");

code = code.replace(/fetchData\(userProfile.id, 0, true, 'BookingSuccess', \['notifs', 'unread'\]\);/g, "setNotifications(prev => [newNotif, ...prev]);");

code = code.replace(/onReviewSuccess=\{\(\) => fetchData\(userProfile\.id, 0, true, 'SommelierReviewSuccess', \['reviews'\]\)\}/g, "onReviewSuccess={() => console.log('Skipping global fetch for review')}");
code = code.replace(/onReviewSuccess=\{\(\) => fetchData\(userProfile\.id, 0, true, 'TourReviewSuccess', \['tours', 'reviews'\]\)\}/g, "onReviewSuccess={() => console.log('Skipping global fetch for review')}");
code = code.replace(/onReviewSuccess=\{\(\) => fetchData\(userProfile\.id, 0, true, 'PartnerReviewSuccess', \['spots', 'reviews'\]\)\}/g, "onReviewSuccess={() => console.log('Skipping global fetch for review')}");

code = code.replace(/fetchData\(userProfile\.id, 0, true, 'BookingError', \['bookings'\]\);/g, "console.log('Skipping BookingError fetch');");
code = code.replace(/fetchData\(userProfile\.id, 0, true, 'BookingCancelSuccess', \['bookings', 'notifs'\]\);/g, "console.log('Skipping BookingCancelSuccess fetch');");
code = code.replace(/fetchData\(userProfile\.id, 0, true, 'RescheduleRequestSuccess', \['bookings', 'notifs'\]\);/g, "console.log('Skipping RescheduleRequestSuccess fetch');");
code = code.replace(/fetchData\(userProfile\.id, 0, true, 'AcceptRescheduleSuccess', \['bookings', 'notifs'\]\);/g, "console.log('Skipping AcceptRescheduleSuccess fetch');");
code = code.replace(/fetchData\(userProfile\.id, 0, true, 'DeclineRescheduleSuccess', \['bookings', 'notifs'\]\);/g, "console.log('Skipping DeclineRescheduleSuccess fetch');");
code = code.replace(/fetchData\(userProfile\.id, 0, true, 'AutoReviewSubmit', \['reviews'\]\);/g, "console.log('Skipping AutoReviewSubmit fetch');");

fs.writeFileSync('App.tsx', code);
