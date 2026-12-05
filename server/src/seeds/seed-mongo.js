import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User, ChargingStation, Product, Task, Activity, Inquiry } from '../models/index.js';

export async function seedMongoDatabase() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('⛔ CRITICAL ERROR: MongoDB seeding is strictly blocked in production environment to protect live collections.');
  }

  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is not defined in server/.env');
  }

  console.log('📡 Connecting to MongoDB Atlas...');
  await mongoose.connect(uri);
  console.log(`✅ Connected to MongoDB Atlas! Database: "${mongoose.connection.name}" at host: ${mongoose.connection.host}`);

  console.log('🧹 Clearing existing collections in MongoDB Atlas...');
  await Promise.all([
    User.deleteMany({}),
    ChargingStation.deleteMany({}),
    Product.deleteMany({}),
    Task.deleteMany({}),
    Activity.deleteMany({}),
    Inquiry.deleteMany({})
  ]);
  console.log('✨ Existing collections cleared successfully.');

  // 1. Seed Users
  console.log('👤 Seeding Users collection...');
  const salt = await bcrypt.genSalt(10);
  const adminHash = await bcrypt.hash('Khushi@rimjhim9935#', salt);
  const empHash1 = await bcrypt.hash('Employee@Vivtron2026', salt);
  const empHash2 = await bcrypt.hash('FieldTech@2026', salt);
  const empHash3 = await bcrypt.hash('GridTech@2026', salt);

  const usersData = [
    {
      employee_id: 'VT000001',
      name: 'Navodaya Growth Private limited',
      email: 'navodayahrs@gmail.com',
      password_hash: adminHash,
      role: 'Admin',
      designation: 'Managing Director / Administrator',
      department: 'Executive Operations',
      phone: '9511450719',
      status: 'Active',
    },
    {
      employee_id: 'VIV-EMP-101',
      name: 'Elena Rostova',
      email: 'employee@vivtron.com',
      password_hash: empHash1,
      role: 'Employee',
      designation: 'Senior EVCS Field Specialist',
      department: 'Operations & Maintenance',
      phone: '+1 (555) 018-9942',
      status: 'Active',
    },
    {
      employee_id: 'VIV-EMP-102',
      name: 'Sarah Jenkins',
      email: 'sarah.field@vivtron.com',
      password_hash: empHash2,
      role: 'Employee',
      designation: 'Charging Hardware Technician',
      department: 'Field Engineering',
      phone: '+1 (555) 017-3841',
      status: 'Active',
    },
    {
      employee_id: 'VIV-EMP-103',
      name: 'Dev Patel',
      email: 'dev.patel@vivtron.com',
      password_hash: empHash3,
      role: 'Employee',
      designation: 'Grid Integration Engineer',
      department: 'Power Systems',
      phone: '+1 (555) 016-5519',
      status: 'Active',
    },
    {
      employee_id: 'VIV-EMP-104',
      name: 'Liam O’Connor',
      email: 'liam.oc@vivtron.com',
      password_hash: empHash1,
      role: 'Employee',
      designation: 'Customer Support Specialist',
      department: 'Client Relations',
      phone: '+1 (555) 015-8833',
      status: 'Inactive',
    },
  ];

  const insertedUsers = await User.insertMany(usersData);
  console.log(`✅ Stored ${insertedUsers.length} users in 'users' collection.`);

  const adminUser = insertedUsers.find(u => u.employee_id === 'VT000001');
  const elenaUser = insertedUsers.find(u => u.employee_id === 'VIV-EMP-101');
  const sarahUser = insertedUsers.find(u => u.employee_id === 'VIV-EMP-102');
  const devUser = insertedUsers.find(u => u.employee_id === 'VIV-EMP-103');

  // 2. Seed Charging Stations
  console.log('⚡ Seeding Charging Stations collection...');
  const stationsData = [
    {
      station_code: 'VIV-ST-001',
      name: 'Vivtron EVCS - Connaught Place Central',
      location: 'Outer Circle, Connaught Place',
      city: 'New Delhi',
      type: 'Ultra-Fast Hub',
      power_output: '360 kW',
      connectors: '4x CCS2, 2x CHAdeMO',
      status: 'Online',
      total_sessions: 4820,
      energy_dispensed_kwh: 184500.5,
      uptime_pct: 99.9,
      coordinates: { lat: 28.6315, lng: 77.2167 },
      last_inspected: '2026-10-25',
    },
    {
      station_code: 'VIV-ST-002',
      name: 'Vivtron CyberHub Megastation',
      location: 'Building 10 Plaza, DLF Cyber City',
      city: 'Gurugram',
      type: 'Highway Corridors',
      power_output: '240 kW',
      connectors: '4x CCS2',
      status: 'Online',
      total_sessions: 3910,
      energy_dispensed_kwh: 142100.0,
      uptime_pct: 99.8,
      coordinates: { lat: 28.4950, lng: 77.0895 },
      last_inspected: '2026-10-22',
    },
    {
      station_code: 'VIV-ST-003',
      name: 'Vivtron BKC Financial Supercharger',
      location: 'G Block, Bandra Kurla Complex',
      city: 'Mumbai',
      type: 'Commercial Hub',
      power_output: '360 kW',
      connectors: '6x CCS2',
      status: 'In Use',
      total_sessions: 6120,
      energy_dispensed_kwh: 239800.0,
      uptime_pct: 99.7,
      coordinates: { lat: 19.0657, lng: 72.8687 },
      last_inspected: '2026-10-26',
    },
    {
      station_code: 'VIV-ST-004',
      name: 'Vivtron Tech Corridor Hub',
      location: '80 Feet Road, Koramangala 4th Block',
      city: 'Bengaluru',
      type: 'Commercial Hub',
      power_output: '180 kW',
      connectors: '2x CCS2, 2x Type 2',
      status: 'Online',
      total_sessions: 2740,
      energy_dispensed_kwh: 98200.0,
      uptime_pct: 99.6,
      coordinates: { lat: 12.9352, lng: 77.6245 },
      last_inspected: '2026-10-20',
    },
    {
      station_code: 'VIV-ST-005',
      name: 'Vivtron HITEC Fleet Charging Terminal',
      location: 'Phase 2, Madhapur',
      city: 'Hyderabad',
      type: 'Fleet Depot',
      power_output: '600 kW',
      connectors: 'Inverted Pantograph & 4x CCS2',
      status: 'Online',
      total_sessions: 1890,
      energy_dispensed_kwh: 175400.0,
      uptime_pct: 99.9,
      coordinates: { lat: 17.4474, lng: 78.3762 },
      last_inspected: '2026-10-28',
    },
    {
      station_code: 'VIV-ST-006',
      name: 'Vivtron OMR Expressway Depot',
      location: 'Rajiv Gandhi Salai, Sholinganallur',
      city: 'Chennai',
      type: 'DC Fast',
      power_output: '60 kW',
      connectors: '2x CCS2',
      status: 'Maintenance',
      total_sessions: 1420,
      energy_dispensed_kwh: 52100.0,
      uptime_pct: 98.4,
      coordinates: { lat: 12.9010, lng: 80.2279 },
      last_inspected: '2026-10-18',
    },
  ];

  const insertedStations = await ChargingStation.insertMany(stationsData);
  console.log(`✅ Stored ${insertedStations.length} stations in 'charging_stations' collection.`);

  const st1 = insertedStations.find(s => s.station_code === 'VIV-ST-001');
  const st2 = insertedStations.find(s => s.station_code === 'VIV-ST-002');
  const st3 = insertedStations.find(s => s.station_code === 'VIV-ST-003');

  // 3. Seed Products
  console.log('📦 Seeding Products collection...');
  const productsData = [
    {
      product_code: 'PROD-VIV-360',
      name: 'Vivtron HyperCharge 360',
      category: 'Commercial Hub',
      power_rating: '360 kW Dual-Cabinet',
      price: 48500.00,
      stock_status: 'In Stock',
      description: 'Flagship ultra-fast DC fast charging station with liquid-cooled cables and dynamic power sharing up to 500A.',
      specs: {
        voltage: '200-1000V DC',
        efficiency: '96.5%',
        screen: '15.6" Sunlight Readable Touch',
        cableLength: '5.5m Liquid Cooled',
        protocol: 'OCPP 2.0.1 / ISO 15118',
        connectors: 'Dual CCS2',
        certification: 'CE, UL 2202, ARAI certified'
      },
      image: '/images/evcs-hardware/hypercharge-360.jpg'
    },
    {
      product_code: 'PROD-VIV-180',
      name: 'Vivtron RapidPulse 180',
      category: 'DC Fast',
      power_rating: '180 kW Modular',
      price: 28900.00,
      stock_status: 'In Stock',
      description: 'Compact high-reliability DC fast charger ideal for retail plazas, fleet depots, and highway corridors.',
      specs: {
        voltage: '150-1000V DC',
        efficiency: '95.8%',
        screen: '10.1" Touch',
        cableLength: '4.8m Air Cooled',
        protocol: 'OCPP 1.6J / 2.0.1',
        connectors: 'Dual Gun CCS2 + CHAdeMO',
        enclosure: 'IP55 / IK10 Ruggedized'
      },
      image: '/images/evcs-hardware/rapidpulse-180.jpg'
    },
    {
      product_code: 'PROD-VIV-60',
      name: 'Vivtron UrbanFleet 60',
      category: 'DC Fast',
      power_rating: '60 kW Compact',
      price: 14200.00,
      stock_status: 'In Stock',
      description: 'Wall-mountable or pedestal DC fast charger engineered for commercial fleets and overnight turnaround.',
      specs: {
        voltage: '200-920V DC',
        efficiency: '95.2%',
        screen: '7" Display',
        cableLength: '4.0m',
        protocol: 'OCPP 1.6J',
        connectors: 'Single or Dual CCS2'
      },
      image: '/images/evcs-hardware/urbanfleet-60.jpg'
    },
    {
      product_code: 'PROD-VIV-22',
      name: 'Vivtron ProWall 22',
      category: 'AC Wallbox',
      power_rating: '22 kW Three-Phase',
      price: 1850.00,
      stock_status: 'In Stock',
      description: 'Smart AC commercial charging station with integrated RFID, Wi-Fi/4G, and dynamic load balancing.',
      specs: {
        voltage: '400V AC 3-Phase',
        efficiency: '99.1%',
        screen: 'LED Matrix + App',
        cableLength: '7.0m Type 2',
        protocol: 'OCPP 1.6J',
        connectivity: '4G LTE / Wi-Fi / Ethernet'
      },
      image: '/images/evcs-hardware/prowall-22.jpg'
    },
    {
      product_code: 'PROD-VIV-DEPOT',
      name: 'Vivtron MegaDepot Pantograph 600',
      category: 'Fleet Depot',
      power_rating: '600 kW Inverted Pantograph',
      price: 89000.00,
      stock_status: 'Built to Order',
      description: 'Heavy-duty automated overhead bus and truck charging system with automated connection in under 15 seconds.',
      specs: {
        voltage: '400-1000V DC',
        efficiency: '97.0%',
        screen: 'Industrial HMI Telemetry',
        cableLength: 'Overhead Mast',
        protocol: 'ISO 15118-20 / OCPP 2.0.1',
        connectionTime: '< 15 seconds auto dock'
      },
      image: '/images/evcs-hardware/megadepot-600.jpg'
    },
    {
      product_code: 'PROD-VIV-240',
      name: 'Vivtron Highway Express 240',
      category: 'Commercial Hub',
      power_rating: '240 kW Dual Gun',
      price: 36000.00,
      stock_status: 'In Stock',
      description: 'High-power commercial highway plaza DC charger engineered for continuous back-to-back fast charging on expressway corridors.',
      specs: {
        voltage: '150-1000V DC',
        efficiency: '96.2%',
        screen: '12" High Brightness Display',
        cableLength: '5.0m Dual CCS2',
        protocol: 'OCPP 1.6J / 2.0.1'
      },
      image: '/images/evcs-solutions/highway-supercharger.jpg'
    },
    {
      product_code: 'PROD-VIV-DEPOT-120',
      name: 'Vivtron FleetHub Depot 120',
      category: 'Fleet Depot',
      power_rating: '120 kW Fleet Dual Dispenser',
      price: 22500.00,
      stock_status: 'In Stock',
      description: 'Engineered for logistics delivery hubs and commercial fleets with automated overnight scheduled charging and telematics.',
      specs: {
        voltage: '200-920V DC',
        efficiency: '95.6%',
        screen: '8" Rugged Touchscreen',
        cableLength: '5.0m Heavy Duty',
        protocol: 'OCPP 1.6J / Fleet API'
      },
      image: '/images/evcs-solutions/fleet-charging.jpg'
    },
    {
      product_code: 'PROD-VIV-HOME-7',
      name: 'Vivtron HomeSmart 7.4',
      category: 'AC Wallbox',
      power_rating: '7.4 kW Single-Phase',
      price: 890.00,
      stock_status: 'In Stock',
      description: 'Premium residential wallbox with solar surplus charging, scheduled off-peak charging, and Bluetooth/Wi-Fi control.',
      specs: {
        voltage: '230V AC Single Phase',
        efficiency: '99.4%',
        screen: 'RGB Indicator + Mobile App',
        cableLength: '5.0m Type 2',
        protocol: 'OCPP 1.6J'
      },
      image: '/images/evcs-hardware/prowall-22.jpg'
    }
  ];

  const insertedProducts = await Product.insertMany(productsData);
  console.log(`✅ Stored ${insertedProducts.length} products in 'products' collection.`);

  // 4. Seed Tasks
  console.log('📋 Seeding Tasks collection...');
  const tasksData = [
    {
      title: 'Connaught Place Liquid Cable Telemetry Inspection',
      description: 'Perform diagnostic check on cooling pump pressure sensor and replace filter valve.',
      assigned_to: elenaUser?._id || null,
      assigned_employee_id: elenaUser?.employee_id || 'VIV-EMP-101',
      station_id: st1?._id || null,
      station_code: st1?.station_code || 'VIV-ST-001',
      priority: 'High',
      status: 'In Progress',
      due_date: '2026-11-05',
    },
    {
      title: 'Quarterly Safety & Calibration Audit',
      description: 'Inspect ground fault circuit, cable wear, and high voltage contactor impedance on Bay 1-4.',
      assigned_to: elenaUser?._id || null,
      assigned_employee_id: elenaUser?.employee_id || 'VIV-EMP-101',
      station_id: st1?._id || null,
      station_code: st1?.station_code || 'VIV-ST-001',
      priority: 'Medium',
      status: 'Pending',
      due_date: '2026-11-08',
    },
    {
      title: 'CyberHub Grid Feed Surge Protection Optimization',
      description: 'Coordinate with local DISCOM utility for 400V breaker recalibration following power fluctuation.',
      assigned_to: sarahUser?._id || null,
      assigned_employee_id: sarahUser?.employee_id || 'VIV-EMP-102',
      station_id: st2?._id || null,
      station_code: st2?.station_code || 'VIV-ST-002',
      priority: 'Critical',
      status: 'Pending',
      due_date: '2026-11-03',
    },
    {
      title: 'Firmware Upgrade v4.8.2 Rollout',
      description: 'Deploy OCPP 2.0.1 TLS 1.3 security update across all BKC Supercharger dispensers.',
      assigned_to: devUser?._id || null,
      assigned_employee_id: devUser?.employee_id || 'VIV-EMP-103',
      station_id: st3?._id || null,
      station_code: st3?.station_code || 'VIV-ST-003',
      priority: 'Low',
      status: 'Completed',
      due_date: '2026-10-30',
    },
  ];

  const insertedTasks = await Task.insertMany(tasksData);
  console.log(`✅ Stored ${insertedTasks.length} tasks in 'tasks' collection.`);

  // 5. Seed Activities
  console.log('📜 Seeding Activities collection...');
  const activitiesData = [
    {
      user_id: adminUser?._id || null,
      user_name: adminUser?.name || 'Marcus Vance',
      user_role: 'Admin',
      action: 'System Compliance Audit',
      details: 'Admin Marcus Vance reviewed National Grid Q4 compliance telemetry across all active hubs.',
      timestamp: new Date(Date.now() - 3600000 * 2),
    },
    {
      user_id: elenaUser?._id || null,
      user_name: elenaUser?.name || 'Elena Rostova',
      user_role: 'Employee',
      action: 'Station Inspection Initiated',
      details: 'Elena Rostova initiated telemetry diagnostics on Connaught Place Central Superhub.',
      timestamp: new Date(Date.now() - 3600000 * 5),
    },
    {
      user_id: devUser?._id || null,
      user_name: devUser?.name || 'Dev Patel',
      user_role: 'Employee',
      action: 'Firmware Update Deployed',
      details: 'Dev Patel successfully completed firmware v4.8 rollout to BKC Financial Supercharger.',
      timestamp: new Date(Date.now() - 3600000 * 12),
    },
    {
      user_id: adminUser?._id || null,
      user_name: adminUser?.name || 'Marcus Vance',
      user_role: 'Admin',
      action: 'Employee Provisioning',
      details: 'Admin Marcus Vance updated security credentials and access permissions for Dev Patel.',
      timestamp: new Date(Date.now() - 3600000 * 24),
    },
  ];

  const insertedActivities = await Activity.insertMany(activitiesData);
  console.log(`✅ Stored ${insertedActivities.length} activities in 'activities' collection.`);

  // 6. Seed Inquiries
  console.log('📩 Seeding Inquiries collection...');
  const inquiriesData = [
    {
      type: 'EVCS_STATION_HOST',
      name: 'Apex Logistics Corp',
      email: 'procurement@apexlogistics.com',
      phone: '+91 98110 44521',
      message: 'Interested in installing four 240kW DC fast chargers for our delivery fleet in Delhi NCR.',
      status: 'In Review',
    },
    {
      type: 'TEST_DRIVE',
      name: 'Dr. Vikram Malhotra',
      email: 'vikram.m@delhihospital.org',
      phone: '+91 98230 11928',
      message: 'Requesting test drive for Vivtron Stellar GT and HomeSmart 7.4 charger demo.',
      status: 'New',
    },
    {
      type: 'COMMERCIAL_FLEET',
      name: 'GreenTransit Bus Fleet Services',
      email: 'operations@greentransit.in',
      phone: '+91 94440 88219',
      message: 'Requesting quotation and technical specification for 2x MegaDepot Pantograph 600 kW units.',
      status: 'New',
    },
  ];

  const insertedInquiries = await Inquiry.insertMany(inquiriesData);
  console.log(`✅ Stored ${insertedInquiries.length} inquiries in 'inquiries' collection.`);

  console.log('\n======================================================');
  console.log('🎉 MONGO SEED COMPLETED SUCCESSFULLY IN ATLAS!');
  console.log('======================================================');
  console.log(`📁 Collections Created & Stored:`);
  console.log(`  - users:              ${insertedUsers.length} documents`);
  console.log(`  - charging_stations:  ${insertedStations.length} documents`);
  console.log(`  - products:           ${insertedProducts.length} documents`);
  console.log(`  - tasks:              ${insertedTasks.length} documents`);
  console.log(`  - activities:         ${insertedActivities.length} documents`);
  console.log(`  - inquiries:          ${insertedInquiries.length} documents`);
  console.log('======================================================\n');

  await mongoose.disconnect();
  console.log('🔌 Disconnected cleanly from MongoDB Atlas.');
}

if (process.argv[1].endsWith('seed-mongo.js')) {
  seedMongoDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Mongo seed error:', err);
      process.exit(1);
    });
}
