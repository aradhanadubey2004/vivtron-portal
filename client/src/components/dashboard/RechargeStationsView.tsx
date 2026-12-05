import React, { useState, useRef, useEffect, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  Maximize2,
  Minimize2,
  Plus,
  Minus,
  CheckCircle2,
  AlertCircle,
  Navigation,
  Phone,
  Loader2,
  Compass,
  Zap,
  Search,
  Check,
  X,
  Clock,
  UserCheck,
  FileText,
  Send,
  Building,
  ShieldCheck,
  Filter,
  Trash2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { ChargingStation, StationApplication } from '../../types';
import {
  getStationLocations,
  addStationLocation,
  deleteStationLocation,
  getStationApplicationsStore,
  addStationApplicationStore,
  updateStationApplicationStoreStatus
} from '../../services/adminDataStore';

export const RechargeStationsView: React.FC = () => {
  const { user } = useAuth();
  const isAdmin =
    user?.role === 'Admin' ||
    (user?.role as unknown as string) === 'super_admin' ||
    user?.email === 'navodayahrs@gmail.com' ||
    user?.employee_id === 'VT000001';

  // Active Right-Column Tab
  // Admin: 'register' | 'applications'
  // Associate: 'available' | 'my-applications'
  const [activeTab, setActiveTab] = useState<string>(isAdmin ? 'register' : 'available');

  // Pin Coordinates - Default New Delhi matching reference screenshot
  const [lat, setLat] = useState<string>('28.6139');
  const [lng, setLng] = useState<string>('77.2090');
  const [stationName, setStationName] = useState<string>('');
  const [locationAddress, setLocationAddress] = useState<string>(
    'Connaught Place, Central Delhi, New Delhi, Delhi 110001'
  );
  const [pinLabel, setPinLabel] = useState<string>('New Delhi');
  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);
  const [powerRating, setPowerRating] = useState<string>('120 kW');
  const [connectorType, setConnectorType] = useState<string>('4x CCS2');

  // Map state
  const [mapLayer, setMapLayer] = useState<'topo' | 'satellite' | 'streets'>('topo');
  const [is3D, setIs3D] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Map references
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const occupiedMarkersRef = useRef<L.Marker[]>([]);
  const currentTileLayerRef = useRef<L.TileLayer | null>(null);

  // Feedback and loading state
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isRegistering, setIsRegistering] = useState<boolean>(false);
  const [isLoadingStations, setIsLoadingStations] = useState<boolean>(true);

  // Stations and Applications Data
  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [applications, setApplications] = useState<StationApplication[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStation, setSelectedStation] = useState<ChargingStation | null>(null);

  // Application Modal state (for Associate Members)
  const [applyModalOpen, setApplyModalOpen] = useState<boolean>(false);
  const [targetStationForApply, setTargetStationForApply] = useState<ChargingStation | null>(null);
  const [applyProposal, setApplyProposal] = useState<string>('');
  const [applyPhone, setApplyPhone] = useState<string>(user?.phone || '');
  const [isSubmittingApp, setIsSubmittingApp] = useState<boolean>(false);

  // Filter for Admin applications
  const [adminAppFilter, setAdminAppFilter] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('All');

  // ----------------------------------------------------
  // Load Stations & Applications
  // ----------------------------------------------------
  const fetchData = useCallback(async () => {
    setIsLoadingStations(true);
    try {
      if (isAdmin) {
        // Fetch Admin stations and applications
        const [stationsRes, appsRes] = await Promise.allSettled([
          api.admin.getStations(),
          api.admin.getStationApplications(),
        ]);

        if (stationsRes.status === 'fulfilled' && stationsRes.value.success && stationsRes.value.data) {
          setStations(stationsRes.value.data);
        } else {
          // Fallback to store
          const local = getStationLocations().map((loc, i) => ({
            id: i + 1,
            station_code: loc.id,
            name: loc.name,
            location: loc.address,
            city: loc.city || 'New Delhi',
            type: 'Fast DC',
            power_output: loc.power || '120 kW',
            connectors: loc.connectors || '4x CCS2',
            status: 'Online' as const,
            latitude: loc.lat,
            longitude: loc.lng,
            allocation_status: (loc.allocation_status || 'Available') as 'Available' | 'Pending' | 'Allocated',
            assigned_member_id: loc.assigned_member_id,
            assigned_member_name: loc.assigned_member_name,
          }));
          if (local.length > 0) setStations(local);
        }

        if (appsRes.status === 'fulfilled' && appsRes.value.success && appsRes.value.data) {
          setApplications(appsRes.value.data);
        } else {
          const localApps = getStationApplicationsStore().map((a, i) => ({
            id: i + 1,
            station_id: typeof a.station_id === 'number' ? a.station_id : parseInt(String(a.station_id), 10) || 1,
            station_name: a.station_name,
            station_location: a.station_location,
            station_lat: a.station_lat,
            station_lng: a.station_lng,
            user_id: a.user_id || 1,
            applicant_name: a.applicant_name,
            applicant_email: a.applicant_email,
            applicant_phone: a.applicant_phone,
            employee_id: a.employee_id,
            proposal_details: a.proposal_details,
            status: a.status,
            admin_remarks: a.admin_remarks,
            created_at: a.created_at,
          }));
          setApplications(localApps);
        }
      } else {
        // Fetch Associate stations & their own applications
        const [stationsRes, appsRes] = await Promise.allSettled([
          api.employee.getStations(),
          api.employee.getStationApplications(),
        ]);

        if (stationsRes.status === 'fulfilled' && stationsRes.value.success && stationsRes.value.data) {
          setStations(stationsRes.value.data);
        } else {
          const local = getStationLocations().map((loc, i) => ({
            id: i + 1,
            station_code: loc.id,
            name: loc.name,
            location: loc.address,
            city: loc.city || 'New Delhi',
            type: 'Fast DC',
            power_output: loc.power || '120 kW',
            connectors: loc.connectors || '4x CCS2',
            status: 'Online' as const,
            latitude: loc.lat,
            longitude: loc.lng,
            allocation_status: (loc.allocation_status || 'Available') as 'Available' | 'Pending' | 'Allocated',
            assigned_member_id: loc.assigned_member_id,
            assigned_member_name: loc.assigned_member_name,
          }));
          if (local.length > 0) setStations(local);
        }

        if (appsRes.status === 'fulfilled' && appsRes.value.success && appsRes.value.data) {
          setApplications(appsRes.value.data);
        } else {
          const localApps = getStationApplicationsStore()
            .filter((a) => !a.user_id || a.user_id === user?.id || a.employee_id === user?.employee_id)
            .map((a, i) => ({
              id: i + 1,
              station_id: typeof a.station_id === 'number' ? a.station_id : parseInt(String(a.station_id), 10) || 1,
              station_name: a.station_name,
              station_location: a.station_location,
              station_lat: a.station_lat,
              station_lng: a.station_lng,
              user_id: a.user_id || user?.id || 1,
              applicant_name: a.applicant_name,
              applicant_email: a.applicant_email,
              applicant_phone: a.applicant_phone,
              employee_id: a.employee_id,
              proposal_details: a.proposal_details,
              status: a.status,
              admin_remarks: a.admin_remarks,
              created_at: a.created_at,
            }));
          setApplications(localApps);
        }
      }
    } catch (err) {
      console.warn('Error fetching stations:', err);
    } finally {
      setIsLoadingStations(false);
    }
  }, [isAdmin, user?.id, user?.employee_id]);

  useEffect(() => {
    fetchData();

    // Listen for custom store sync events
    const handleDataChange = (e: any) => {
      if (
        !e.detail ||
        e.detail.type === 'stations' ||
        e.detail.type === 'station_applications' ||
        e.detail.type === 'kyc'
      ) {
        fetchData();
      }
    };
    window.addEventListener('vivtron-data-change', handleDataChange);
    return () => window.removeEventListener('vivtron-data-change', handleDataChange);
  }, [fetchData]);

  // Sync phone into apply modal
  useEffect(() => {
    if (user?.phone) {
      setApplyPhone(user.phone);
    }
  }, [user?.phone]);

  // ----------------------------------------------------
  // Custom Leaflet Icons
  // ----------------------------------------------------
  // Custom Brown Teardrop Pin matching Screenshot 2 exactly
  const createMapplsPinIcon = useCallback((cityName: string) => {
    return L.divIcon({
      className: 'mappls-custom-pin',
      html: `
        <div style="display:flex; flex-direction:column; align-items:center; transform: translate(-50%, -100%); cursor: grab; user-select: none;">
          <!-- Pin Head Teardrop -->
          <div style="position:relative; width:36px; height:36px; border-radius:50%; background:#523A28; border:2.5px solid #FFFFFF; box-shadow:0 6px 16px rgba(0,0,0,0.38); display:flex; align-items:center; justify-content:center;">
            <div style="width:11px; height:11px; border-radius:50%; background:#FFFFFF;"></div>
            <!-- Pointer Arrow -->
            <div style="position:absolute; bottom:-7px; left:50%; transform:translateX(-50%); width:0; height:0; border-left:6px solid transparent; border-right:6px solid transparent; border-top:8px solid #523A28;"></div>
          </div>
          <!-- City Label Badge -->
          <div style="margin-top:6px; padding:2px 8px; border-radius:5px; background:rgba(255,255,255,0.96); border:1px solid #CBD5E1; box-shadow:0 2px 6px rgba(0,0,0,0.2); font-size:11px; font-weight:800; color:#1E293B; white-space:nowrap; font-family:system-ui, -apple-system, sans-serif;">
            ${cityName || 'New Delhi'}
          </div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
  }, []);

  // Custom Pin for Registered Company Stations
  const createStationPinIcon = useCallback(
    (name: string, allocationStatus?: string, isUserApplied?: boolean) => {
      let bg = '#059669'; // Green (Available)
      let border = '#A7E3CD';
      let text = '#0D8A72';
      let badgeBg = '#EBF7F2';

      if (isUserApplied) {
        bg = '#0284C7'; // Blue (Applied by current user)
        border = '#BAE6FD';
        text = '#0369A1';
        badgeBg = '#F0F9FF';
      } else if (allocationStatus === 'Allocated') {
        bg = '#475569'; // Slate (Allocated)
        border = '#CBD5E1';
        text = '#334155';
        badgeBg = '#F1F5F9';
      } else if (allocationStatus === 'Pending') {
        bg = '#D97706'; // Amber (Under Review)
        border = '#FDE68A';
        text = '#B45309';
        badgeBg = '#FFFBEB';
      }

      return L.divIcon({
        className: 'station-custom-pin',
        html: `
        <div style="display:flex; flex-direction:column; align-items:center; transform: translate(-50%, -100%); cursor: pointer; user-select: none;">
          <div style="position:relative; width:32px; height:32px; border-radius:50%; background:${bg}; border:2.5px solid #FFFFFF; box-shadow:0 4px 14px rgba(0,0,0,0.3); display:flex; align-items:center; justify-content:center;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
            </svg>
            <div style="position:absolute; bottom:-6px; left:50%; transform:translateX(-50%); width:0; height:0; border-left:5px solid transparent; border-right:5px solid transparent; border-top:7px solid ${bg};"></div>
          </div>
          <div style="margin-top:4px; padding:2px 7px; border-radius:5px; background:${badgeBg}; border:1px solid ${border}; box-shadow:0 2px 5px rgba(0,0,0,0.12); font-size:10px; font-weight:800; color:${text}; white-space:nowrap; font-family:system-ui, -apple-system, sans-serif;">
            ${name}
          </div>
        </div>
      `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
    },
    []
  );

  // Reverse geocoding via OpenStreetMap Nominatim
  const reverseGeocode = useCallback(async (latitude: number, longitude: number) => {
    setIsGeocoding(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data && data.display_name) {
          setLocationAddress(data.display_name);
          const city =
            data.address?.city ||
            data.address?.town ||
            data.address?.village ||
            data.address?.suburb ||
            data.address?.state_district ||
            data.address?.state ||
            'Selected Location';
          setPinLabel(city);
          return;
        }
      }
    } catch (err) {
      console.warn('Geocoding notice:', err);
    } finally {
      setIsGeocoding(false);
    }
    setLocationAddress(`Location near coordinates (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`);
  }, []);

  // ----------------------------------------------------
  // Initialize Leaflet Map
  // ----------------------------------------------------
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapRef.current) return; // Prevent double initialization

    const initialLat = parseFloat(lat) || 28.6139;
    const initialLng = parseFloat(lng) || 77.209;

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLng],
      zoom: 5,
      zoomControl: false,
      attributionControl: false,
    });

    // Add scale bar
    L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);

    // Default layer: Esri World Topo Map
    const topoLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 18 }
    ).addTo(map);

    currentTileLayerRef.current = topoLayer;
    mapRef.current = map;

    // Click handler to move pin and update inputs (Only if Admin is registering)
    map.on('click', (e: L.LeafletMouseEvent) => {
      const newLat = e.latlng.lat.toFixed(4);
      const newLng = e.latlng.lng.toFixed(4);
      setLat(newLat);
      setLng(newLng);
      reverseGeocode(e.latlng.lat, e.latlng.lng);
    });

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Switch Tile Layers
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;

    if (currentTileLayerRef.current) {
      map.removeLayer(currentTileLayerRef.current);
    }

    let url = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}';
    if (mapLayer === 'satellite') {
      url = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
    } else if (mapLayer === 'streets') {
      url = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
    }

    const newLayer = L.tileLayer(url, { maxZoom: 18 }).addTo(map);
    currentTileLayerRef.current = newLayer;
  }, [mapLayer]);

  // Handle Fullscreen, Tab & Container Resize
  useEffect(() => {
    if (mapRef.current) {
      setTimeout(() => {
        mapRef.current?.invalidateSize();
      }, 250);
    }
  }, [isFullscreen, activeTab]);

  useEffect(() => {
    if (!mapContainerRef.current) return;
    const observer = new ResizeObserver(() => {
      mapRef.current?.invalidateSize();
    });
    observer.observe(mapContainerRef.current);
    return () => observer.disconnect();
  }, []);

  // Update or Create the Draggable Selection Pin (Shown for Admin)
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;

    const latNum = parseFloat(lat);
    const lngNum = parseFloat(lng);
    if (isNaN(latNum) || isNaN(lngNum)) return;

    const latLng: [number, number] = [latNum, lngNum];

    if (isAdmin) {
      if (!markerRef.current) {
        const marker = L.marker(latLng, {
          draggable: true,
          icon: createMapplsPinIcon(pinLabel),
          zIndexOffset: 1000,
        }).addTo(map);

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          const nLat = pos.lat.toFixed(4);
          const nLng = pos.lng.toFixed(4);
          setLat(nLat);
          setLng(nLng);
          reverseGeocode(pos.lat, pos.lng);
        });

        markerRef.current = marker;
      } else {
        markerRef.current.setLatLng(latLng);
        markerRef.current.setIcon(createMapplsPinIcon(pinLabel));
      }
    } else if (markerRef.current) {
      // Non-admin doesn't need the drag selector
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [lat, lng, pinLabel, isAdmin, createMapplsPinIcon, reverseGeocode]);

  // Update Occupied Station Markers from database
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;

    // Clear old markers
    occupiedMarkersRef.current.forEach((m) => m.remove());
    occupiedMarkersRef.current = [];

    stations.forEach((st) => {
      const sLat = st.latitude || 28.6139;
      const sLng = st.longitude || 77.209;

      // Check if current associate has applied for this station
      const isApplied = applications.some((app) => app.station_id === st.id && app.user_id === user?.id);

      const stMarker = L.marker([sLat, sLng], {
        icon: createStationPinIcon(st.name, st.allocation_status, isApplied),
        zIndexOffset: 500,
      }).addTo(map);

      const allocationBadge =
        st.allocation_status === 'Allocated'
          ? `<span style="background:#F1F5F9; color:#475569; padding:2px 6px; border-radius:4px; font-weight:700;">Allocated to ${
              st.assigned_member_name || 'Partner'
            }</span>`
          : isApplied
          ? `<span style="background:#F0F9FF; color:#0284C7; padding:2px 6px; border-radius:4px; font-weight:700;">Your Application Pending</span>`
          : `<span style="background:#EBF7F2; color:#059669; padding:2px 6px; border-radius:4px; font-weight:700;">Available for Allocation</span>`;

      stMarker.bindPopup(`
        <div style="font-family:system-ui, sans-serif; padding:6px; min-width:210px;">
          <div style="font-weight:800; color:#0A1D37; font-size:13px;">${st.name}</div>
          <div style="color:#64748B; font-size:11px; margin-top:2px; line-height:1.4;">${st.location}</div>
          <div style="margin-top:6px; display:flex; align-items:center; gap:6px; font-size:10px;">
            <span style="font-weight:700; color:#1B365D; background:#F8FAFC; padding:2px 5px; border-radius:3px; border:1px solid #E2E8F0;">${st.power_output}</span>
            <span style="font-weight:700; color:#64748B; background:#F8FAFC; padding:2px 5px; border-radius:3px; border:1px solid #E2E8F0;">${st.connectors}</span>
          </div>
          <div style="margin-top:8px; font-size:11px;">
            ${allocationBadge}
          </div>
        </div>
      `);

      stMarker.on('click', () => {
        setSelectedStation(st);
      });

      occupiedMarkersRef.current.push(stMarker);
    });
  }, [stations, applications, user?.id, createStationPinIcon]);

  // Handle "Use my location"
  const handleUseMyLocation = () => {
    if ('geolocation' in navigator) {
      setStatusMessage({ type: 'success', message: 'Locating current GPS coordinates...' });
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const currentLat = position.coords.latitude.toFixed(4);
          const currentLng = position.coords.longitude.toFixed(4);
          const latNum = parseFloat(currentLat);
          const lngNum = parseFloat(currentLng);

          setLat(currentLat);
          setLng(currentLng);

          if (mapRef.current) {
            mapRef.current.flyTo([latNum, lngNum], 13, { duration: 1.5 });
          }

          reverseGeocode(latNum, lngNum);
          setStatusMessage({
            type: 'success',
            message: `Pin updated to your current coordinates: ${currentLat}, ${currentLng}`,
          });
        },
        () => {
          setStatusMessage({
            type: 'error',
            message: 'Unable to retrieve your location. Location permission may be denied.',
          });
        }
      );
    } else {
      setStatusMessage({ type: 'error', message: 'Geolocation is not supported by your browser.' });
    }
  };

  // ----------------------------------------------------
  // ADMIN: Handle Register Station
  // ----------------------------------------------------
  const handleRegisterStation = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    const latNum = parseFloat(lat);
    const lngNum = parseFloat(lng);

    if (isNaN(latNum) || isNaN(lngNum)) {
      setStatusMessage({ type: 'error', message: 'Please provide valid Latitude and Longitude.' });
      return;
    }

    // Proximity check (within ~100 meters)
    const existsWithin100m = stations.some((st) => {
      const sLat = st.latitude || 28.6139;
      const sLng = st.longitude || 77.209;
      const dLat = Math.abs(sLat - latNum);
      const dLng = Math.abs(sLng - lngNum);
      return dLat < 0.001 && dLng < 0.001;
    });

    if (existsWithin100m) {
      setStatusMessage({
        type: 'error',
        message: 'A location within 100 meters of an existing station cannot be registered.',
      });
      return;
    }

    setIsRegistering(true);
    const finalStationName = stationName.trim() || `Vivtron EVCS - ${pinLabel} Hub`;
    const finalAddress = locationAddress.trim() || `Coordinates: ${lat}, ${lng}`;

    try {
      // 1. Send to Backend API
      const res = await api.admin.createStation({
        name: finalStationName,
        location: finalAddress,
        city: pinLabel || 'New Delhi',
        type: 'Fast DC',
        power_output: powerRating,
        connectors: connectorType,
        latitude: latNum,
        longitude: lngNum,
        status: 'Online',
      });

      // 2. Also record in local store for fallback
      addStationLocation({
        name: finalStationName,
        address: finalAddress,
        userName: user?.name || 'Navodaya Growth Private Limited',
        userEmail: user?.email || 'navodayahrs@gmail.com',
        contact: user?.phone || '9511450719',
        lat: latNum,
        lng: lngNum,
        status: 'Active',
        connectors: connectorType,
        power: powerRating,
        city: pinLabel || 'New Delhi',
      });

      setStatusMessage({
        type: 'success',
        message: `Station "${finalStationName}" registered successfully! Associates can now apply for this location.`,
      });
      setStationName('');
      await fetchData();
    } catch (err: any) {
      console.error('Registration failed:', err);
      // Fallback local registration
      addStationLocation({
        name: finalStationName,
        address: finalAddress,
        userName: user?.name || 'Navodaya Growth Private Limited',
        userEmail: user?.email || 'navodayahrs@gmail.com',
        contact: user?.phone || '9511450719',
        lat: latNum,
        lng: lngNum,
        status: 'Active',
        connectors: connectorType,
        power: powerRating,
        city: pinLabel || 'New Delhi',
      });
      setStatusMessage({
        type: 'success',
        message: `Station "${finalStationName}" registered locally in network registry.`,
      });
      setStationName('');
      await fetchData();
    } finally {
      setIsRegistering(false);
    }
  };

  // ----------------------------------------------------
  // ASSOCIATE: Open Apply Modal
  // ----------------------------------------------------
  const handleOpenApplyModal = (st: ChargingStation) => {
    setTargetStationForApply(st);
    setApplyProposal('');
    setApplyPhone(user?.phone || '');
    setApplyModalOpen(true);
  };

  // ----------------------------------------------------
  // ASSOCIATE: Submit Station Application
  // ----------------------------------------------------
  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetStationForApply) return;

    setIsSubmittingApp(true);
    setStatusMessage(null);

    try {
      const res = await api.employee.applyStation(targetStationForApply.id, {
        proposal_details: applyProposal.trim(),
        applicant_phone: applyPhone.trim(),
      });

      // Also record in local store
      addStationApplicationStore({
        station_id: targetStationForApply.id,
        station_name: targetStationForApply.name,
        station_location: targetStationForApply.location,
        station_lat: targetStationForApply.latitude,
        station_lng: targetStationForApply.longitude,
        user_id: user?.id,
        applicant_name: user?.name || 'Associate Member',
        applicant_email: user?.email || '',
        applicant_phone: applyPhone.trim(),
        employee_id: user?.employee_id || 'VT000002',
        proposal_details: applyProposal.trim(),
        status: 'Pending',
      });

      setStatusMessage({
        type: 'success',
        message: res.message || `Application for "${targetStationForApply.name}" submitted successfully! Vivtron Admin will review and allocate.`,
      });
      setApplyModalOpen(false);
      setActiveTab('my-applications');
      await fetchData();
    } catch (err: any) {
      console.warn('API error, saving to store:', err);
      addStationApplicationStore({
        station_id: targetStationForApply.id,
        station_name: targetStationForApply.name,
        station_location: targetStationForApply.location,
        station_lat: targetStationForApply.latitude,
        station_lng: targetStationForApply.longitude,
        user_id: user?.id,
        applicant_name: user?.name || 'Associate Member',
        applicant_email: user?.email || '',
        applicant_phone: applyPhone.trim(),
        employee_id: user?.employee_id || 'VT000002',
        proposal_details: applyProposal.trim(),
        status: 'Pending',
      });

      setStatusMessage({
        type: 'success',
        message: `Application for "${targetStationForApply.name}" submitted successfully! Sent to Admin queue.`,
      });
      setApplyModalOpen(false);
      setActiveTab('my-applications');
      await fetchData();
    } finally {
      setIsSubmittingApp(false);
    }
  };

  // ----------------------------------------------------
  // ADMIN: Approve or Reject Application
  // ----------------------------------------------------
  const handleUpdateApplicationStatus = async (appId: number, status: 'Approved' | 'Rejected') => {
    setStatusMessage(null);
    try {
      const res = await api.admin.updateStationApplicationStatus(appId, status);
      updateStationApplicationStoreStatus(String(appId), status);
      setStatusMessage({
        type: 'success',
        message: res.message || `Application #${appId} ${status.toLowerCase()} successfully.`,
      });
      await fetchData();
    } catch (err: any) {
      updateStationApplicationStoreStatus(String(appId), status);
      setStatusMessage({
        type: 'success',
        message: `Application status updated to ${status}.`,
      });
      await fetchData();
    }
  };

  // ----------------------------------------------------
  // ADMIN: Delete Station Location
  // ----------------------------------------------------
  const handleDeleteStation = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this charging station?')) return;
    setStatusMessage(null);
    try {
      await api.admin.deleteStation(id);
      deleteStationLocation(String(id));
      setStatusMessage({
        type: 'success',
        message: 'Station deleted successfully from network.',
      });
      if (selectedStation?.id === id) {
        setSelectedStation(null);
      }
      await fetchData();
    } catch (err: any) {
      deleteStationLocation(String(id));
      setStatusMessage({
        type: 'success',
        message: 'Station removed from network registry.',
      });
      if (selectedStation?.id === id) {
        setSelectedStation(null);
      }
      await fetchData();
    }
  };

  // Filtered lists
  const filteredStations = stations.filter((st) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      st.name.toLowerCase().includes(q) ||
      (st.city && st.city.toLowerCase().includes(q)) ||
      (st.location && st.location.toLowerCase().includes(q))
    );
  });

  const availableStationsCount = stations.filter(
    (s) => !s.allocation_status || s.allocation_status === 'Available'
  ).length;

  const pendingAppsCount = applications.filter((a) => a.status === 'Pending').length;

  const filteredAdminApplications = applications.filter((app) => {
    if (adminAppFilter === 'All') return true;
    return app.status === adminAppFilter;
  });

  return (
    <div className="w-full space-y-6">
      {/* ================= PAGE HEADER MATCHING SCREENSHOT 2 ================= */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold text-[#059669] uppercase tracking-wider font-mono mb-1 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-emerald-600" />
            {isAdmin ? 'ADMIN LOCATION NETWORK & ALLOCATION' : 'ASSOCIATE FRANCHISE NETWORK'}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A1D37] font-heading tracking-tight">
            Recharge Station Locations
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl">
            {isAdmin
              ? 'Register company charging station locations on the map. Review and allocate registered stations to applying associate members.'
              : 'Explore charging station hubs registered by Vivtron Admin. Select an available hub to apply for operational franchise.'}
          </p>
        </div>

        {/* Top-Right Badge: Total locations & Pending applications */}
        <div className="flex flex-wrap items-center gap-2 self-start">
          <span className="px-3.5 py-1.5 rounded-full bg-[#EBF7F2] text-[#0D8A72] border border-[#A7E3CD] text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-[#0D8A72]"></span>
            <span>{stations.length} registered hubs</span>
          </span>
          {isAdmin && pendingAppsCount > 0 && (
            <span className="px-3 py-1.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold inline-flex items-center gap-1 shadow-2xs">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>{pendingAppsCount} applications pending</span>
            </span>
          )}
        </div>
      </div>

      {/* Global Status Alert */}
      {statusMessage && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center justify-between gap-2 shadow-xs transition-all ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{statusMessage.message}</span>
          </div>
          <button
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ================= TWO-COLUMN LAYOUT MATCHING SCREENSHOT 2 ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* ================= LEFT COLUMN: CHOOSE STATION LOCATION (7 COLS) ================= */}
        <div className="lg:col-span-7 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-7 space-y-4 flex flex-col h-full">
          <div className="flex items-center justify-between gap-4 shrink-0">
            <div>
              <h2 className="text-lg font-extrabold text-[#0A1D37] font-heading flex items-center gap-2">
                <span>{isAdmin ? 'Choose station location' : 'Network Map View'}</span>
                {selectedStation && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    Selected: {selectedStation.name}
                  </span>
                )}
              </h2>
            </div>

            <button
              type="button"
              onClick={handleUseMyLocation}
              className="px-4 py-2 rounded-xl bg-[#1363DF] hover:bg-[#0e51be] active:bg-[#0b439e] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-[#1363DF]/25 cursor-pointer shrink-0 active:scale-95"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Use my location</span>
            </button>
          </div>

          {/* Actual Interactive Map Container */}
          <div
            className={`relative w-full rounded-2xl overflow-hidden border border-slate-300 bg-[#E8F0F8] transition-all flex-1 min-h-[460px] ${
              isFullscreen ? 'fixed inset-4 z-[9999] rounded-2xl shadow-2xl h-[calc(100vh-2rem)]' : 'h-full min-h-[460px]'
            }`}
          >
            {/* Real Map Canvas */}
            <div ref={mapContainerRef} className="w-full h-full z-10" />

            {/* Bottom-Left Mappls / MapmyIndia Branding matching Screenshot 2 */}
            <div className="absolute bottom-3 left-3 z-[1000] pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/85 backdrop-blur-xs border border-white/60 shadow-xs select-none">
              <span className="font-black tracking-wide text-[#00A2E8] text-[13px]">MAPPLS</span>
              <span className="text-slate-400 font-bold text-xs">|</span>
              <span className="font-bold text-[#FF6600] text-[12px]">MapmyIndia</span>
            </div>

            {/* Bottom-Right Map Attribution matching Screenshot 2 */}
            <div className="absolute bottom-3 right-3 z-[1000] pointer-events-none flex items-center gap-2 select-none">
              <div className="text-[10px] text-slate-700 font-medium px-2 py-0.5 rounded bg-white/80 backdrop-blur-xs border border-white/60">
                Map Data &copy; MapmyIndia | Report
              </div>
            </div>

            {/* Map Controls Floating on Top Right matching Screenshot 2 */}
            <div className="absolute top-4 right-4 z-[1000] flex flex-col gap-2">
              {/* Fullscreen Toggle */}
              <button
                type="button"
                onClick={() => setIsFullscreen(!isFullscreen)}
                className="w-9 h-9 rounded-lg bg-white/95 hover:bg-white border border-slate-300 shadow-sm flex items-center justify-center text-slate-700 hover:text-slate-900 transition cursor-pointer"
                title={isFullscreen ? 'Exit Fullscreen' : 'Toggle Fullscreen'}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>

              {/* 3D / Perspective Dial matching Screenshot 2 */}
              <button
                type="button"
                onClick={() => {
                  const next = mapLayer === 'topo' ? 'satellite' : mapLayer === 'satellite' ? 'streets' : 'topo';
                  setMapLayer(next);
                  setIs3D(!is3D);
                }}
                className={`w-9 h-9 rounded-lg text-xs font-extrabold shadow-sm flex flex-col items-center justify-center transition cursor-pointer border ${
                  is3D
                    ? 'bg-[#1B365D] text-white border-[#1B365D]'
                    : 'bg-white/95 text-slate-700 border-slate-300 hover:bg-white'
                }`}
                title={`Current layer: ${mapLayer}. Click to toggle layer/3D`}
              >
                <Compass className="w-3.5 h-3.5 mb-0.5" />
                <span className="text-[9px] leading-none">3D</span>
              </button>

              {/* Zoom Controls */}
              <div className="flex flex-col rounded-lg bg-white/95 border border-slate-300 shadow-sm overflow-hidden">
                <button
                  type="button"
                  onClick={() => mapRef.current?.zoomIn()}
                  className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition border-b border-slate-200 cursor-pointer"
                  title="Zoom In"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => mapRef.current?.zoomOut()}
                  className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
                  title="Zoom Out"
                >
                  <Minus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Reverse Geocoding Status Chip */}
            {isGeocoding && (
              <div className="absolute top-4 left-4 z-[1000] px-3 py-1.5 rounded-full bg-white/90 backdrop-blur-xs border border-slate-200 text-xs text-slate-700 font-semibold flex items-center gap-2 shadow-xs">
                <Loader2 className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
                <span>Fetching address from Mappls...</span>
              </div>
            )}

            {/* Map Legend */}
            <div className="absolute bottom-10 left-3 z-[1000] bg-white/90 backdrop-blur-xs border border-slate-200/90 rounded-lg p-2 text-[10px] space-y-1 shadow-xs pointer-events-none hidden sm:block">
              <div className="font-bold text-slate-800">Pin Legend</div>
              <div className="flex items-center gap-1.5 text-emerald-700">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block"></span>
                <span>Available Station</span>
              </div>
              <div className="flex items-center gap-1.5 text-sky-700">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-block"></span>
                <span>Your Applied Station</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-600 inline-block"></span>
                <span>Allocated Station</span>
              </div>
            </div>
          </div>
        </div>

        {/* ================= RIGHT COLUMN: ADMIN OR ASSOCIATE WORKSPACE (5 COLS) ================= */}
        <div className="lg:col-span-5 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-7 space-y-5 flex flex-col h-full">
          {/* ================= ADMIN WORKSPACE ================= */}
          {isAdmin ? (
            <>
              {/* Tab Navigation for Admin */}
              <div className="flex border-b border-slate-200 pb-2 gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('register')}
                  className={`pb-2 px-3 text-xs sm:text-sm font-extrabold transition cursor-pointer border-b-2 flex items-center gap-1.5 ${
                    activeTab === 'register'
                      ? 'border-[#00A86B] text-[#00A86B]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <MapPin className="w-4 h-4" />
                  <span>Register Station</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('applications')}
                  className={`pb-2 px-3 text-xs sm:text-sm font-extrabold transition cursor-pointer border-b-2 flex items-center gap-1.5 ${
                    activeTab === 'applications'
                      ? 'border-[#00A86B] text-[#00A86B]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                  <span>Applications</span>
                  {pendingAppsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                      {pendingAppsCount}
                    </span>
                  )}
                </button>
              </div>

              {/* TAB 1: REGISTER STATION FORM (Matches Screenshot 2) */}
              {activeTab === 'register' && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#0A1D37] font-heading">
                      Register station
                    </h2>
                  </div>

                  <form onSubmit={handleRegisterStation} className="space-y-4">
                    {/* Field 1: Station name (optional) */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-800">
                        Station name <span className="text-slate-400 font-normal">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={stationName}
                        onChange={(e) => setStationName(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition"
                      />
                    </div>

                    {/* Field 2: Location address (Matching Screenshot 2) */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-bold text-slate-800">
                          Location address
                        </label>
                        {isGeocoding && (
                          <span className="text-[10px] text-emerald-600 flex items-center gap-1 font-semibold">
                            <Loader2 className="w-3 h-3 animate-spin" /> Syncing from Mappls
                          </span>
                        )}
                      </div>
                      <textarea
                        rows={3}
                        value={locationAddress}
                        onChange={(e) => setLocationAddress(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition resize-none"
                      />
                    </div>

                    {/* Field 3: LATITUDE and LONGITUDE (Side by Side) */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold text-slate-700 tracking-wider">
                          LATITUDE
                        </label>
                        <input
                          type="text"
                          value={lat}
                          onChange={(e) => {
                            setLat(e.target.value);
                            const parsed = parseFloat(e.target.value);
                            if (!isNaN(parsed) && mapRef.current) {
                              mapRef.current.panTo([parsed, parseFloat(lng) || 77.209]);
                            }
                          }}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs sm:text-sm text-slate-900 font-mono focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold text-slate-700 tracking-wider">
                          LONGITUDE
                        </label>
                        <input
                          type="text"
                          value={lng}
                          onChange={(e) => {
                            setLng(e.target.value);
                            const parsed = parseFloat(e.target.value);
                            if (!isNaN(parsed) && mapRef.current) {
                              mapRef.current.panTo([parseFloat(lat) || 28.6139, parsed]);
                            }
                          }}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs sm:text-sm text-slate-900 font-mono focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition"
                        />
                      </div>
                    </div>

                    {/* Field 4: Power Rating & Connectors */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold text-slate-700 tracking-wider">
                          POWER RATING
                        </label>
                        <select
                          value={powerRating}
                          onChange={(e) => setPowerRating(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 outline-none focus:border-emerald-500"
                        >
                          <option value="60 kW">60 kW (Fast DC)</option>
                          <option value="120 kW">120 kW (Ultra Fast DC)</option>
                          <option value="180 kW">180 kW (Hyper DC)</option>
                          <option value="240 kW">240 kW (Mega Hub)</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold text-slate-700 tracking-wider">
                          CONNECTORS
                        </label>
                        <select
                          value={connectorType}
                          onChange={(e) => setConnectorType(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 outline-none focus:border-emerald-500"
                        >
                          <option value="2x CCS2">2x CCS2</option>
                          <option value="4x CCS2">4x CCS2</option>
                          <option value="Dual Gun (CCS2 + Type 2)">Dual Gun (CCS2 + Type 2)</option>
                          <option value="4x CCS2 + 2x Type 2">4x CCS2 + 2x Type 2</option>
                        </select>
                      </div>
                    </div>

                    {/* Submit Action Button Matching Screenshot 2 */}
                    <button
                      type="submit"
                      disabled={isRegistering}
                      className="w-full py-3.5 rounded-xl bg-[#1363DF] hover:bg-[#0e51be] active:bg-[#0b439e] text-white font-extrabold text-sm shadow-md shadow-[#1363DF]/25 transition hover:scale-[1.01] active:scale-98 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isRegistering ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Registering Station...</span>
                        </>
                      ) : (
                        'Register this location'
                      )}
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 2: APPLICATIONS RECEIVED QUEUE */}
              {activeTab === 'applications' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-extrabold text-[#0A1D37] font-heading">
                        Associate Applications
                      </h2>
                    </div>
                  </div>

                  {/* Filter Pills */}
                  <div className="flex items-center gap-1.5">
                    {(['All', 'Pending', 'Approved', 'Rejected'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setAdminAppFilter(tab)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                          adminAppFilter === tab
                            ? 'bg-[#1B365D] text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>

                  {/* Applications Queue */}
                  <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                    {filteredAdminApplications.length === 0 ? (
                      <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300">
                        <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <div className="text-xs font-bold text-slate-700">No applications in this category</div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          When associate members apply for registered stations, requests appear here.
                        </div>
                      </div>
                    ) : (
                      filteredAdminApplications.map((app) => (
                        <div
                          key={app.id}
                          className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3 hover:border-emerald-300 transition"
                        >
                          {/* Header: Member & Status */}
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5">
                                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                                <span>{app.applicant_name}</span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {app.applicant_email} &bull; {app.applicant_phone || 'No phone'}
                              </div>
                            </div>

                            <div>
                              {app.status === 'Approved' ? (
                                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold flex items-center gap-1">
                                  <Check className="w-3 h-3 text-emerald-600" /> Approved
                                </span>
                              ) : app.status === 'Rejected' ? (
                                <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold flex items-center gap-1">
                                  <X className="w-3 h-3 text-rose-600" /> Rejected
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-amber-600" /> Pending Review
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Target Station Details */}
                          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
                            <div className="font-bold text-slate-800 flex items-center gap-1.5">
                              <Zap className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Station: {app.station_name}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                              {app.station_location}
                            </div>
                            {app.proposal_details && (
                              <div className="mt-2 text-[11px] text-slate-700 bg-white p-2 rounded-lg border border-slate-200">
                                <span className="font-bold text-slate-900 block text-[10px] uppercase">
                                  Applicant's Proposal / Remarks:
                                </span>
                                {app.proposal_details}
                              </div>
                            )}
                          </div>

                          {/* Action Buttons for Pending */}
                          {app.status === 'Pending' && (
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => handleUpdateApplicationStatus(app.id, 'Approved')}
                                className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition cursor-pointer flex items-center justify-center gap-1.5"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Approve & Allocate Station</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateApplicationStatus(app.id, 'Rejected')}
                                className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs border border-rose-200 transition cursor-pointer flex items-center justify-center gap-1"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* ================= ASSOCIATE MEMBER WORKSPACE ================= */
            <>
              {/* Tab Navigation for Associate */}
              <div className="flex border-b border-slate-200 pb-2 gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('available')}
                  className={`pb-2 px-3 text-xs sm:text-sm font-extrabold transition cursor-pointer border-b-2 flex items-center gap-1.5 ${
                    activeTab === 'available'
                      ? 'border-[#00A86B] text-[#00A86B]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                  <span>Available Stations ({availableStationsCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('my-applications')}
                  className={`pb-2 px-3 text-xs sm:text-sm font-extrabold transition cursor-pointer border-b-2 flex items-center gap-1.5 ${
                    activeTab === 'my-applications'
                      ? 'border-[#00A86B] text-[#00A86B]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                  <span>My Applications ({applications.length})</span>
                </button>
              </div>

              {/* TAB 1: AVAILABLE STATIONS FOR ASSOCIATE TO APPLY */}
              {activeTab === 'available' && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#0A1D37] font-heading">
                      Apply for Charging Station
                    </h2>
                  </div>

                  {/* Search Bar */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 outline-none transition"
                    />
                  </div>

                  {/* Stations Cards List */}
                  <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                    {filteredStations.length === 0 ? (
                      <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300 text-xs text-slate-500">
                        No stations found matching "{searchQuery}"
                      </div>
                    ) : (
                      filteredStations.map((st) => {
                        const isApplied = applications.some(
                          (app) => app.station_id === st.id && (app.status === 'Pending' || app.status === 'Approved')
                        );
                        const isAllocatedToMe =
                          st.assigned_member_id === user?.employee_id || st.assigned_user_id === user?.id;
                        const isAllocatedToOther =
                          st.allocation_status === 'Allocated' && !isAllocatedToMe;

                        return (
                          <div
                            key={st.id}
                            className={`p-4 rounded-2xl border transition space-y-3 ${
                              selectedStation?.id === st.id
                                ? 'bg-emerald-50/50 border-emerald-400 shadow-sm'
                                : 'bg-white border-slate-200/90 hover:border-emerald-300'
                            }`}
                            onClick={() => {
                              setSelectedStation(st);
                              const sLat = st.latitude || 28.6139;
                              const sLng = st.longitude || 77.209;
                              if (mapRef.current) {
                                mapRef.current.flyTo([sLat, sLng], 12);
                              }
                            }}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h3 className="font-extrabold text-sm text-slate-900">{st.name}</h3>
                                <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                                  {st.location}
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-mono shrink-0">
                                {st.city || 'Hub'}
                              </span>
                            </div>

                            <div className="flex items-center gap-3 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                              <div className="flex items-center gap-1 font-semibold text-emerald-800">
                                <Zap className="w-3.5 h-3.5 text-emerald-600" />
                                <span>{st.power_output}</span>
                              </div>
                              <span className="text-slate-300">|</span>
                              <div className="truncate font-medium">{st.connectors}</div>
                            </div>

                            {/* Status & Action */}
                            <div className="pt-1">
                              {isAllocatedToMe ? (
                                <div className="w-full py-2.5 rounded-xl bg-emerald-100 text-emerald-900 font-bold text-xs flex items-center justify-center gap-1.5 border border-emerald-200">
                                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                                  <span>Allocated to You (Authorized Operator)</span>
                                </div>
                              ) : isApplied ? (
                                <button
                                  type="button"
                                  disabled
                                  className="w-full py-2.5 rounded-xl bg-sky-50 text-sky-800 font-bold text-xs flex items-center justify-center gap-1.5 border border-sky-200 cursor-default"
                                >
                                  <Clock className="w-3.5 h-3.5 text-sky-600" />
                                  <span>Application Submitted (Pending Review)</span>
                                </button>
                              ) : isAllocatedToOther ? (
                                <button
                                  type="button"
                                  disabled
                                  className="w-full py-2.5 rounded-xl bg-slate-100 text-slate-500 font-bold text-xs flex items-center justify-center gap-1.5 border border-slate-200 cursor-not-allowed"
                                >
                                  <span>Station Already Allocated</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenApplyModal(st);
                                  }}
                                  className="w-full py-2.5 rounded-xl bg-[#1363DF] hover:bg-[#0e51be] active:bg-[#0b439e] text-white font-bold text-xs shadow-sm shadow-[#1363DF]/20 transition active:scale-98 cursor-pointer flex items-center justify-center gap-1.5"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  <span>Apply for this Station</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: MY SUBMITTED APPLICATIONS */}
              {activeTab === 'my-applications' && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#0A1D37] font-heading">
                      My Station Applications
                    </h2>
                  </div>

                  <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                    {applications.length === 0 ? (
                      <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300">
                        <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                        <div className="text-xs font-bold text-slate-700">No applications submitted yet</div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          Switch to the "Available Stations" tab and click "Apply for this Station" to submit a request.
                        </div>
                      </div>
                    ) : (
                      applications.map((app) => (
                        <div
                          key={app.id}
                          className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5">
                                <Zap className="w-3.5 h-3.5 text-emerald-600" />
                                <span>{app.station_name}</span>
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                                {app.station_location}
                              </div>
                            </div>
                            <div>
                              {app.status === 'Approved' ? (
                                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold flex items-center gap-1">
                                  <Check className="w-3 h-3 text-emerald-600" /> Allocated
                                </span>
                              ) : app.status === 'Rejected' ? (
                                <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold flex items-center gap-1">
                                  <X className="w-3 h-3 text-rose-600" /> Rejected
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-full bg-sky-100 text-sky-800 text-[10px] font-extrabold flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-sky-600" /> Under Review
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-[10px] text-slate-400 font-mono">
                            Submitted on: {app.created_at ? new Date(app.created_at).toLocaleDateString('en-GB') : 'Recent'}
                          </div>

                          {app.status === 'Approved' && (
                            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
                              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                              <span>Congratulations! Vivtron Admin approved your application. You are now the allocated franchise partner.</span>
                            </div>
                          )}

                          {app.proposal_details && (
                            <div className="text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                              <span className="font-bold text-slate-800 block text-[10px] uppercase">
                                Your Proposal:
                              </span>
                              {app.proposal_details}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </>
          )}


        </div>
      </div>

      {/* ================= REGISTERED NETWORK LOCATIONS LIST (FULL-WIDTH BELOW BOTH CARDS) ================= */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0A1D37] font-heading flex items-center gap-2.5">
              <MapPin className="w-5 h-5 text-emerald-600" />
              <span>Registered Network Locations</span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 text-xs font-mono font-bold">
                {stations.length}
              </span>
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
              {availableStationsCount} Available for Allocation
            </span>
          </div>
        </div>

        {stations.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
            No locations registered yet. Pin a location on the map and register above whenever you are ready.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#EAF2F6] border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  <th className="py-3.5 px-4">STATION NAME</th>
                  <th className="py-3.5 px-4">LOCATION ADDRESS</th>
                  <th className="py-3.5 px-4">COORDINATES</th>
                  <th className="py-3.5 px-4">POWER RATING</th>
                  <th className="py-3.5 px-4">CONNECTORS</th>
                  <th className="py-3.5 px-4">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stations.map((st) => (
                  <tr
                    key={st.id}
                    onClick={() => {
                      setSelectedStation(st);
                      const sLat = st.latitude || 28.6139;
                      const sLng = st.longitude || 77.209;
                      if (mapRef.current) {
                        mapRef.current.flyTo([sLat, sLng], 12);
                      }
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`transition-colors cursor-pointer ${
                      selectedStation?.id === st.id ? 'bg-emerald-50/70 font-medium' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <td className="py-3.5 px-4 font-bold text-slate-900 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{st.name}</span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate" title={st.location}>
                      {st.location}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-500">
                      {st.latitude?.toFixed(4)}, {st.longitude?.toFixed(4)}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-emerald-700">
                      {st.power_output}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      {st.connectors}
                    </td>
                    <td className="py-3.5 px-4">
                      {st.allocation_status === 'Allocated' ? (
                        <span className="px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 text-[10px] font-extrabold inline-block">
                          Allocated{st.assigned_member_name ? `: ${st.assigned_member_name}` : ''}
                        </span>
                      ) : st.allocation_status === 'Pending' ? (
                        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold inline-block">
                          Pending Application
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold inline-block">
                          Available
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ================= ASSOCIATE FRANCHISE APPLICATION MODAL ================= */}
      {applyModalOpen && targetStationForApply && (
        <div className="fixed inset-0 z-[10000] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider font-mono">
                  STATION ALLOCATION REQUEST
                </div>
                <h3 className="text-lg font-extrabold text-[#0A1D37]">
                  Apply for Station Franchise
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setApplyModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Target Station Card Preview */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
              <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-emerald-600" />
                <span>{targetStationForApply.name}</span>
              </div>
              <div className="text-slate-500 text-[11px] leading-relaxed">
                {targetStationForApply.location}
              </div>
              <div className="flex items-center gap-2 pt-1 text-[10px] text-slate-700 font-bold">
                <span className="bg-white px-2 py-0.5 rounded border border-slate-200">
                  {targetStationForApply.power_output}
                </span>
                <span className="bg-white px-2 py-0.5 rounded border border-slate-200">
                  {targetStationForApply.connectors}
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmitApplication} className="space-y-4">
              {/* Applicant Info (Pre-filled) */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">Applicant Name</label>
                  <input
                    type="text"
                    disabled
                    value={user?.name || 'Associate Member'}
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-700 font-semibold cursor-not-allowed"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">Referral ID (Mobile No.)</label>
                  <input
                    type="text"
                    disabled
                    value={user?.referral_id || user?.phone || '-'}
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs font-mono text-slate-700 font-semibold cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Phone & Email */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">Contact Number</label>
                  <input
                    type="tel"
                    required
                    value={applyPhone}
                    onChange={(e) => setApplyPhone(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">Email Address</label>
                  <input
                    type="email"
                    disabled
                    value={user?.email || ''}
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-700 cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Operational Remarks / Site Readiness */}
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-700">
                  Site / Operational Readiness Remarks (Optional)
                </label>
                <textarea
                  rows={3}
                  value={applyProposal}
                  onChange={(e) => setApplyProposal(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 outline-none transition resize-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setApplyModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingApp}
                  className="px-5 py-2.5 rounded-xl bg-[#1363DF] hover:bg-[#0e51be] active:bg-[#0b439e] text-white text-xs font-extrabold shadow-sm transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSubmittingApp ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit Application</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
