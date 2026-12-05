import React, { useState, useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { AdminLayout } from '../../components/dashboard/AdminLayout';
import { useAuth } from '../../context/AuthContext';
import {
  getStationLocations,
  addStationLocation,
  updateStationLocation,
  toggleStationStatus,
  deleteStationLocation,
  getMapplsToken,
  saveMapplsToken,
  removeMapplsToken,
  StationLocationRecord
} from '../../services/adminDataStore';
import {
  MapPin,
  Maximize2,
  Minimize2,
  Plus,
  Minus,
  CheckCircle2,
  AlertCircle,
  Navigation,
  Compass,
  Edit2,
  Trash2,
  ExternalLink,
  ShieldAlert,
  Search,
  Filter,
  Download,
  X,
  Check,
  Zap,
  Phone,
  Mail,
  Copy
} from 'lucide-react';
export const AdminStationLocations: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin' || (user?.role as unknown as string) === 'super_admin' || user?.email === 'navodayahrs@gmail.com';

  // Station Records from unified store
  const [stations, setStations] = useState<StationLocationRecord[]>(() => getStationLocations());

  // Mappls Token State
  const [tokenInput, setTokenInput] = useState<string>('');
  const [hasToken, setHasToken] = useState<boolean>(false);
  const [tokenFeedback, setTokenFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');

  // Map state
  const [mapLayer, setMapLayer] = useState<'topo' | 'satellite' | 'streets'>('topo');
  const [is3D, setIs3D] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number } | null>(null);

  // Map references
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<{ [id: string]: L.Marker }>({});
  const selectedPinMarkerRef = useRef<L.Marker | null>(null);

  // Modal State for Add / Edit Station
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingStation, setEditingStation] = useState<StationLocationRecord | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    userName: 'NAVODAYA GROWTH PVT.LTD',
    userEmail: 'navodayahrs@gmail.com',
    contact: '',
    lat: '28.6289150',
    lng: '77.3815493',
    status: 'Active' as 'Active' | 'Inactive',
    connectors: '4x CCS2',
    power: '120 kW',
    city: 'New Delhi'
  });

  // Action status toast
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Load and sync data
  const loadData = useCallback(() => {
    setStations(getStationLocations());
    const token = getMapplsToken();
    setHasToken(Boolean(token && token.trim().length > 0));
  }, []);

  useEffect(() => {
    loadData();

    const handleDataChange = (e: any) => {
      if (!e.detail || e.detail.type === 'stations' || e.detail.type === 'mappls_token') {
        loadData();
      }
    };

    window.addEventListener('vivtron_data_change', handleDataChange);
    return () => window.removeEventListener('vivtron_data_change', handleDataChange);
  }, [loadData]);

  // Handle Mappls Token Save
  const handleSaveToken = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) {
      setTokenFeedback({ type: 'error', message: 'Please enter a valid Mappls static access token.' });
      return;
    }
    saveMapplsToken(tokenInput.trim());
    setTokenInput('');
    setHasToken(true);
    setTokenFeedback({ type: 'success', message: 'Mappls static access token configured and saved securely!' });
    setTimeout(() => setTokenFeedback(null), 3500);
  };

  // Handle Remove Token
  const handleRemoveToken = () => {
    if (window.confirm('Are you sure you want to remove the configured Mappls token?')) {
      removeMapplsToken();
      setHasToken(false);
      setTokenInput('');
      setTokenFeedback({ type: 'success', message: 'Configured token removed successfully.' });
      setTimeout(() => setTokenFeedback(null), 3500);
    }
  };

  // Custom Pin Icon generator
  const createBrownPinIcon = useCallback((cityName: string) => {
    return L.divIcon({
      className: 'mappls-custom-pin',
      html: `
        <div style="display:flex; flex-direction:column; align-items:center; transform: translate(-50%, -100%); cursor: pointer; user-select: none;">
          <div style="position:relative; width:34px; height:34px; border-radius:50%; background:#523A28; border:2.5px solid #FFFFFF; box-shadow:0 6px 16px rgba(0,0,0,0.38); display:flex; align-items:center; justify-content:center;">
            <div style="width:10px; height:10px; border-radius:50%; background:#FFFFFF;"></div>
            <div style="position:absolute; bottom:-7px; left:50%; transform:translateX(-50%); width:0; height:0; border-left:6px solid transparent; border-right:6px solid transparent; border-top:8px solid #523A28;"></div>
          </div>
          <div style="margin-top:5px; padding:2px 8px; border-radius:5px; background:rgba(255,255,255,0.96); border:1px solid #CBD5E1; box-shadow:0 2px 6px rgba(0,0,0,0.18); font-size:11px; font-weight:800; color:#1E293B; white-space:nowrap; font-family:system-ui, -apple-system, sans-serif;">
            ${cityName || 'New Delhi'}
          </div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
  }, []);

  // Station Pin Icon
  const createStationPinIcon = useCallback((station: StationLocationRecord) => {
    const isActive = station.status === 'Active';
    const bg = isActive ? '#059669' : '#64748B';
    const borderBg = isActive ? '#EBF7F2' : '#F1F5F9';
    const textColor = isActive ? '#0D8A72' : '#475569';

    return L.divIcon({
      className: 'station-admin-pin',
      html: `
        <div style="display:flex; flex-direction:column; align-items:center; transform: translate(-50%, -100%); cursor: pointer; user-select: none;">
          <div style="position:relative; width:32px; height:32px; border-radius:50%; background:${bg}; border:2.5px solid #FFFFFF; box-shadow:0 4px 14px rgba(0,0,0,0.25); display:flex; align-items:center; justify-content:center;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
            </svg>
            <div style="position:absolute; bottom:-6px; left:50%; transform:translateX(-50%); width:0; height:0; border-left:5px solid transparent; border-right:5px solid transparent; border-top:7px solid ${bg};"></div>
          </div>
          <div style="margin-top:4px; padding:1.5px 7px; border-radius:4px; background:${borderBg}; border:1px solid #CBD5E1; box-shadow:0 1px 4px rgba(0,0,0,0.12); font-size:10px; font-weight:800; color:${textColor}; white-space:nowrap; font-family:system-ui, -apple-system, sans-serif;">
            ${station.name}
          </div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
  }, []);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapRef.current) return; // Prevent double init

    const defaultLat = 28.6289150;
    const defaultLng = 77.3815493;

    const map = L.map(mapContainerRef.current, {
      center: [defaultLat, defaultLng],
      zoom: 5,
      zoomControl: false,
    });

    // Topographic / Mappls-style Tile Layer
    const tileLayer = L.tileLayer(
      'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
      {
        maxZoom: 17,
        attribution: '&copy; OpenTopoMap & MapmyIndia',
      }
    );
    tileLayer.addTo(map);

    // Initial Center Brown Pin matching Screenshot 2
    const initialPin = L.marker([defaultLat, defaultLng], {
      icon: createBrownPinIcon('New Delhi'),
      draggable: true,
    }).addTo(map);

    initialPin.on('dragend', (e) => {
      const position = e.target.getLatLng();
      setSelectedCoords({ lat: position.lat, lng: position.lng });
      setFormData((prev) => ({
        ...prev,
        lat: position.lat.toFixed(7),
        lng: position.lng.toFixed(7),
      }));
    });

    selectedPinMarkerRef.current = initialPin;

    // Admin Click to Drop / Move Pin
    map.on('click', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      setSelectedCoords({ lat, lng });

      if (selectedPinMarkerRef.current) {
        selectedPinMarkerRef.current.setLatLng([lat, lng]);
      } else {
        selectedPinMarkerRef.current = L.marker([lat, lng], {
          icon: createBrownPinIcon('Selected'),
          draggable: true,
        }).addTo(map);
      }

      setFormData((prev) => ({
        ...prev,
        lat: lat.toFixed(7),
        lng: lng.toFixed(7),
      }));
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [createBrownPinIcon]);

  // Update Station Markers when stations list changes
  useEffect(() => {
    if (!mapRef.current) return;
    const map = mapRef.current;

    // Clear old markers
    Object.values(markersRef.current).forEach((m) => m.remove());
    markersRef.current = {};

    // Add marker for each station
    stations.forEach((st) => {
      if (typeof st.lat === 'number' && typeof st.lng === 'number' && !isNaN(st.lat) && !isNaN(st.lng)) {
        const marker = L.marker([st.lat, st.lng], {
          icon: createStationPinIcon(st),
        }).addTo(map);

        // Rich popup matching Vivtron Admin design
        const popupContent = `
          <div style="font-family:system-ui, -apple-system, sans-serif; min-width:200px; padding:2px;">
            <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:4px;">
              <span style="font-size:10px; font-weight:800; font-family:monospace; color:#059669; background:#EBF7F2; padding:2px 6px; border-radius:4px;">
                ${st.id}
              </span>
              <span style="font-size:10px; font-weight:800; color:${st.status === 'Active' ? '#059669' : '#64748B'};">
                ● ${st.status}
              </span>
            </div>
            <h4 style="font-size:13px; font-weight:800; color:#0A1D37; margin:0 0 2px 0;">
              ${st.name}
            </h4>
            <p style="font-size:11px; color:#64748B; margin:0 0 6px 0;">
              ${st.address}
            </p>
            <div style="font-size:11px; border-top:1px solid #E2E8F0; padding-top:4px; margin-top:4px;">
              <div><strong>Owner:</strong> ${st.userName}</div>
              <div><strong>Coordinates:</strong> ${st.lat.toFixed(5)}, ${st.lng.toFixed(5)}</div>
            </div>
          </div>
        `;
        marker.bindPopup(popupContent);
        markersRef.current[st.id] = marker;
      }
    });
  }, [stations, createStationPinIcon]);

  // Handle Fly to Station on Map
  const handleFlyToStation = (station: StationLocationRecord) => {
    if (mapRef.current) {
      mapRef.current.flyTo([station.lat, station.lng], 13, { duration: 1.2 });
      setTimeout(() => {
        const marker = markersRef.current[station.id];
        if (marker) {
          marker.openPopup();
        }
      }, 1200);
    }
  };

  // Toggle Station Status (Active <-> Inactive)
  const handleToggleStatus = (station: StationLocationRecord) => {
    toggleStationStatus(station.id);
    const newStatus = station.status === 'Active' ? 'Deactivated' : 'Activated';
    setActionFeedback({
      type: 'success',
      message: `Station "${station.name}" ${newStatus} successfully!`
    });
    setTimeout(() => setActionFeedback(null), 3000);
  };

  // Delete Station
  const handleDeleteStation = (station: StationLocationRecord) => {
    if (window.confirm(`Are you sure you want to permanently delete station "${station.name}" (${station.id})?`)) {
      deleteStationLocation(station.id);
      setActionFeedback({
        type: 'success',
        message: `Station "${station.name}" deleted successfully!`
      });
      setTimeout(() => setActionFeedback(null), 3000);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (station: StationLocationRecord) => {
    setEditingStation(station);
    setFormData({
      name: station.name,
      address: station.address,
      userName: station.userName,
      userEmail: station.userEmail,
      contact: station.contact,
      lat: station.lat.toString(),
      lng: station.lng.toString(),
      status: station.status,
      connectors: station.connectors || '4x CCS2',
      power: station.power || '120 kW',
      city: station.city || 'New Delhi'
    });
    setIsModalOpen(true);
  };

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingStation(null);
    setFormData({
      name: '',
      address: '',
      userName: user?.name || 'NAVODAYA GROWTH PVT.LTD',
      userEmail: user?.email || 'navodayahrs@gmail.com',
      contact: '+91 9511450719',
      lat: selectedCoords ? selectedCoords.lat.toFixed(7) : '28.6289150',
      lng: selectedCoords ? selectedCoords.lng.toFixed(7) : '77.3815493',
      status: 'Active',
      connectors: '4x CCS2',
      power: '120 kW',
      city: 'New Delhi'
    });
    setIsModalOpen(true);
  };

  // Save Modal Form
  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      alert('Please enter a station name.');
      return;
    }

    const latNum = parseFloat(formData.lat);
    const lngNum = parseFloat(formData.lng);
    if (isNaN(latNum) || isNaN(lngNum)) {
      alert('Please enter valid numeric latitude and longitude coordinates.');
      return;
    }

    if (editingStation) {
      updateStationLocation(editingStation.id, {
        name: formData.name.trim(),
        address: formData.address.trim() || 'Address not provided',
        userName: formData.userName.trim(),
        userEmail: formData.userEmail.trim(),
        contact: formData.contact.trim() || 'Not available',
        lat: latNum,
        lng: lngNum,
        status: formData.status,
        connectors: formData.connectors,
        power: formData.power,
        city: formData.city
      });
      setActionFeedback({
        type: 'success',
        message: `Station "${formData.name}" updated successfully!`
      });
    } else {
      addStationLocation({
        name: formData.name.trim(),
        address: formData.address.trim() || 'Address not provided',
        userName: formData.userName.trim(),
        userEmail: formData.userEmail.trim(),
        contact: formData.contact.trim() || 'Not available',
        lat: latNum,
        lng: lngNum,
        status: formData.status,
        connectors: formData.connectors,
        power: formData.power,
        city: formData.city
      });
      setActionFeedback({
        type: 'success',
        message: `New Station "${formData.name}" registered and placed on map!`
      });
    }

    setIsModalOpen(false);
    setTimeout(() => setActionFeedback(null), 3000);
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['ID,STATION_NAME,ADDRESS,USER,EMAIL,CONTACT,LATITUDE,LONGITUDE,STATUS'];
    const rows = stations.map(
      (s) =>
        `"${s.id}","${s.name.replace(/"/g, '""')}","${s.address.replace(/"/g, '""')}","${s.userName.replace(
          /"/g,
          '""'
        )}","${s.userEmail}","${s.contact}","${s.lat}","${s.lng}","${s.status}"`
    );
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Vivtron_Station_Locations_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filtered stations for table
  const filteredStations = stations.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.userEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
      `${s.lat}, ${s.lng}`.includes(searchQuery);

    const matchesStatus = statusFilter === 'All' || s.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <AdminLayout pageTitle="Station Locations">
      <div className="w-full space-y-6 dashboard-main-content">
        {/* ================= HEADER SECTION MATCHING SCREENSHOT 2 ================= */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-extrabold text-[#059669] uppercase tracking-wider font-mono mb-1">
              SUPER ADMIN CONTROLS
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A1D37] font-heading tracking-tight">
              Recharge Station Locations
            </h1>
          </div>

          <div className="flex items-center gap-2.5 self-start">
            <button
              onClick={handleExportCSV}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center gap-1.5 border border-slate-200 shadow-2xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={handleOpenAdd}
              className="px-4 py-2 rounded-xl bg-[#082B59] hover:bg-[#062042] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-[#082B59]/20 hover:scale-105 active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>+ Add Station</span>
            </button>
          </div>
        </div>

        {/* Action / Success Feedback Toast */}
        {actionFeedback && (
          <div
            className={`p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in ${actionFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-800 border border-red-200'
              }`}
          >
            {actionFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{actionFeedback.message}</span>
          </div>
        )}

        {/* ================= CARD 1: MAPPLS CONFIGURATION MATCHING SCREENSHOT 2 ================= */}
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-7 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#0A1D37] font-heading">
                Mappls configuration
              </h2>
            </div>

            {/* Token Configured Badge matching Screenshot 2 */}
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs shrink-0 ${hasToken
                  ? 'bg-[#EBF7F2] text-[#0D8A72] border border-[#A7E3CD]'
                  : 'bg-amber-50 text-amber-800 border border-amber-300'
                }`}
            >
              <span className={`w-2 h-2 rounded-full ${hasToken ? 'bg-[#0D8A72]' : 'bg-amber-500'}`}></span>
              <span>{hasToken ? 'Token configured' : 'Token Not Configured'}</span>
            </span>
          </div>

          {tokenFeedback && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${tokenFeedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-red-50 text-red-800 border border-red-200'
                }`}
            >
              {tokenFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              )}
              <span>{tokenFeedback.message}</span>
            </div>
          )}

          <form onSubmit={handleSaveToken} className="space-y-3">
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Mappls static access token"
                className="flex-1 w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#082B59] focus:ring-1 focus:ring-[#082B59] outline-none transition font-mono bg-white"
              />
              <button
                type="submit"
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#082B59] hover:bg-[#062042] text-white text-xs sm:text-sm font-bold transition shadow-xs cursor-pointer shrink-0"
              >
                Save Mappls token
              </button>
            </div>

            {/* Remove configured token clickable red link matching Screenshot 2 */}
            {hasToken && (
              <button
                type="button"
                onClick={handleRemoveToken}
                className="text-xs font-bold text-red-600 hover:text-red-700 hover:underline transition cursor-pointer block text-left"
              >
                Remove configured token
              </button>
            )}
          </form>
        </div>

        {/* ================= CARD 2: STATION MAP MATCHING SCREENSHOT 1 & 2 ================= */}
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-7 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#0A1D37] font-heading">
                Station map
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (mapRef.current) {
                    mapRef.current.setView([28.6289150, 77.3815493], 5);
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                title="Reset Map View"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Reset View</span>
              </button>
            </div>
          </div>

          {/* Interactive Map Canvas Container */}
          <div
            className={`relative w-full rounded-2xl overflow-hidden border border-slate-300 bg-[#E8F0F8] transition-all ${isFullscreen ? 'fixed inset-4 z-[9999] rounded-2xl shadow-2xl h-[calc(100vh-2rem)]' : 'h-[420px] sm:h-[480px]'
              }`}
          >
            {/* Real Map Canvas */}
            <div ref={mapContainerRef} className="w-full h-full z-10" />

            {/* Bottom-Left Mappls / MapmyIndia Branding matching Screenshot 1 & 2 */}
            <div className="absolute bottom-3 left-3 z-[1000] pointer-events-none flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/90 backdrop-blur-xs border border-white/60 shadow-xs select-none">
              <span className="font-black tracking-wide text-[#00A2E8] text-[13px]">MAPPLS</span>
              <span className="text-slate-400 font-bold text-xs">|</span>
              <span className="font-bold text-[#FF6600] text-[12px]">MapmyIndia</span>
            </div>

            {/* Bottom-Right Map Attribution matching Screenshot 1 & 2 */}
            <div className="absolute bottom-3 right-3 z-[1000] pointer-events-none flex items-center gap-2 select-none">
              <div className="text-[10px] text-slate-700 font-semibold px-2 py-0.5 rounded bg-white/85 backdrop-blur-xs border border-white/60">
                Map Data &copy; MapmyIndia | Report
              </div>
            </div>

            {/* Floating Map Controls on Top Right matching Screenshot 1 & 2 */}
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

              {/* 3D / Perspective Switch */}
              <button
                type="button"
                onClick={() => {
                  const next = mapLayer === 'topo' ? 'satellite' : mapLayer === 'satellite' ? 'streets' : 'topo';
                  setMapLayer(next);
                  setIs3D(!is3D);
                }}
                className={`w-9 h-9 rounded-lg text-xs font-extrabold shadow-sm flex flex-col items-center justify-center transition cursor-pointer border ${is3D
                    ? 'bg-[#1B365D] text-white border-[#1B365D]'
                    : 'bg-white/95 text-slate-700 border-slate-300 hover:bg-white'
                  }`}
                title="Toggle Map Layer"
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
          </div>
        </div>

        {/* ================= CARD 3: COMPLETE STATION RECORDS MATCHING SCREENSHOT 1 ================= */}
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-7 space-y-5 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-lg font-extrabold text-[#0A1D37] font-heading">
              Complete station records
            </h2>

            {/* Search & Status Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search station or owner..."
                  className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#082B59] focus:ring-1 focus:ring-[#082B59] w-48 sm:w-56 bg-white"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 bg-white outline-none focus:border-[#082B59]"
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active Only</option>
                <option value="Inactive">Inactive Only</option>
              </select>
            </div>
          </div>

          {/* Table Container Matching Screenshot 1 */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#EBF7F2]/60 border-b border-slate-200 text-[11px] font-extrabold text-slate-700 uppercase tracking-wider">
                  <th className="py-3.5 px-4">STATION</th>
                  <th className="py-3.5 px-4">USER</th>
                  <th className="py-3.5 px-4">CONTACT</th>
                  <th className="py-3.5 px-4">COORDINATES</th>
                  <th className="py-3.5 px-4">STATUS</th>
                  <th className="py-3.5 px-4 text-right">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400 font-semibold">
                      No station records matching filter.
                    </td>
                  </tr>
                ) : (
                  filteredStations.map((station) => {
                    const isActive = station.status === 'Active';
                    return (
                      <tr key={station.id} className="hover:bg-slate-50/70 transition-colors">
                        {/* STATION Column */}
                        <td className="py-4 px-4">
                          <div className="font-extrabold text-sm text-[#0A1D37]">
                            {station.name}
                          </div>
                          <div className="text-[11px] text-slate-500 font-semibold mt-0.5">
                            {station.address}
                          </div>
                        </td>

                        {/* USER Column */}
                        <td className="py-4 px-4">
                          <div className="font-extrabold text-xs text-slate-800 uppercase">
                            {station.userName}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                            {station.userEmail}
                          </div>
                        </td>

                        {/* CONTACT Column */}
                        <td className="py-4 px-4 text-slate-600 font-semibold">
                          {station.contact}
                        </td>

                        {/* COORDINATES Column */}
                        <td className="py-4 px-4 font-mono text-slate-700 font-bold">
                          <button
                            type="button"
                            onClick={() => handleFlyToStation(station)}
                            className="hover:text-[#082B59] hover:underline flex items-center gap-1 cursor-pointer"
                            title="Click to view on Map"
                          >
                            <MapPin className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                            <span>
                              {station.lat.toFixed(7)}, {station.lng.toFixed(7)}
                            </span>
                          </button>
                        </td>

                        {/* STATUS Column */}
                        <td className="py-4 px-4">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-extrabold inline-flex items-center gap-1 ${isActive
                                ? 'bg-[#EBF7F2] text-[#0D8A72] border border-[#A7E3CD]'
                                : 'bg-slate-100 text-slate-600 border border-slate-300'
                              }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-[#0D8A72]' : 'bg-slate-400'}`}></span>
                            <span>{station.status}</span>
                          </span>
                        </td>

                        {/* ACTION Column with Deactivate / Activate Button */}
                        <td className="py-4 px-4 text-right">
                          <div className="flex items-center justify-end">
                            {/* Deactivate / Activate Button */}
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(station)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition border cursor-pointer ${isActive
                                  ? 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                                  : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                                }`}
                            >
                              {isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ================= MODAL: ADD / EDIT STATION ================= */}
        {isModalOpen && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative animate-in zoom-in-95">
              <button
                onClick={() => setIsModalOpen(false)}
                className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-[#082B59]/10 text-[#082B59] flex items-center justify-center">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-[#0A1D37] font-heading">
                    {editingStation ? 'Edit Station Details' : 'Register New Station'}
                  </h3>
                  <p className="text-xs text-slate-500 font-semibold">
                    Admin full control station configuration
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveModal} className="space-y-4 text-xs font-semibold">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Station Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Vivtron EVCS - Metro Superhub"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 outline-none focus:border-[#082B59]"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Address</label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="e.g. Connaught Place, New Delhi"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 outline-none focus:border-[#082B59]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Owner / User Name</label>
                    <input
                      type="text"
                      value={formData.userName}
                      onChange={(e) => setFormData({ ...formData, userName: e.target.value })}
                      placeholder="e.g. NAVODAYA GROWTH PVT.LTD"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:border-[#082B59]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Owner Email</label>
                    <input
                      type="email"
                      value={formData.userEmail}
                      onChange={(e) => setFormData({ ...formData, userEmail: e.target.value })}
                      placeholder="e.g. navodayahrs@gmail.com"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:border-[#082B59]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Latitude (LAT)</label>
                    <input
                      type="text"
                      required
                      value={formData.lat}
                      onChange={(e) => setFormData({ ...formData, lat: e.target.value })}
                      placeholder="28.6289150"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono text-slate-900 outline-none focus:border-[#082B59]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Longitude (LNG)</label>
                    <input
                      type="text"
                      required
                      value={formData.lng}
                      onChange={(e) => setFormData({ ...formData, lng: e.target.value })}
                      placeholder="77.3815493"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono text-slate-900 outline-none focus:border-[#082B59]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Contact Phone</label>
                    <input
                      type="text"
                      value={formData.contact}
                      onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
                      placeholder="e.g. +91 9876543210"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:border-[#082B59]"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Status</label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 outline-none focus:border-[#082B59] bg-white"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2 rounded-xl bg-[#082B59] hover:bg-[#062042] text-white text-xs font-bold shadow-md shadow-[#082B59]/20 transition cursor-pointer"
                  >
                    {editingStation ? 'Save Changes' : 'Register Station'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminStationLocations;
