import React, { useState, useEffect } from 'react';
import {
  Stethoscope,
  MapPin,
  Navigation,
  Building2,
  Phone,
  Clock,
  ExternalLink,
  Search,
  Loader2,
  AlertTriangle,
  Star,
  ShieldCheck,
  LocateFixed
} from 'lucide-react';
import { careAPI } from '../services/api';
import toast from 'react-hot-toast';

export default function CareRecommendationSection({ patientId, hasReports }) {
  const [triage, setTriage] = useState(null);
  const [loadingTriage, setLoadingTriage] = useState(false);

  const [locationInput, setLocationInput] = useState('');
  const [radiusKm, setRadiusKm] = useState(10);
  const [searchingCare, setSearchingCare] = useState(false);
  const [nearbyData, setNearbyData] = useState(null);
  const [facilityFilter, setFacilityFilter] = useState('all'); // 'all' | 'hospital' | 'clinic'

  useEffect(() => {
    if (patientId) {
      setNearbyData(null);
      loadTriage();
    }
  }, [patientId, hasReports]);

  const loadTriage = async () => {
    try {
      setLoadingTriage(true);
      const res = await careAPI.getTriage(patientId);
      setTriage(res.data);
    } catch (err) {
      console.error('Failed to load care triage', err);
    } finally {
      setLoadingTriage(false);
    }
  };

  const runNearbySearch = async ({ lat = null, lng = null, location_query = null }) => {
    try {
      setSearchingCare(true);
      const res = await careAPI.findNearby({
        patient_id: patientId,
        lat,
        lng,
        location_query,
        radius_km: Number(radiusKm),
        facility_filter: 'all',
      });
      setNearbyData(res.data);
      if (res.data?.triage) {
        setTriage(res.data.triage);
      }
      setFacilityFilter('all');
    } catch (err) {
      console.error('Failed to search nearby care', err);
      toast.error(err.response?.data?.detail || 'Could not look up nearby hospitals and doctors');
    } finally {
      setSearchingCare(false);
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser. Please enter your city or pincode.');
      return;
    }

    toast.loading('Getting your current location...', { id: 'geo' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        toast.dismiss('geo');
        runNearbySearch({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      (geoErr) => {
        toast.dismiss('geo');
        if (geoErr.code === 1) {
          toast.error('Location permission denied. Enter your city or pincode instead.');
        } else {
          toast.error('Unable to detect GPS location. Enter your city or pincode.');
        }
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const handleManualSearch = (e) => {
    e.preventDefault();
    if (!locationInput.trim()) {
      toast.error('Please enter a city, neighborhood, or postal code');
      return;
    }
    runNearbySearch({ location_query: locationInput.trim() });
  };

  const facilities = nearbyData?.facilities || [];
  const filteredFacilities = facilities.filter((f) => {
    if (facilityFilter === 'all') return true;
    if (facilityFilter === 'hospital') return f.facility_type === 'hospital';
    return f.facility_type === 'clinic' || f.facility_type === 'doctor';
  });

  const hospitalCount = facilities.filter((f) => f.facility_type === 'hospital').length;
  const clinicDoctorCount = facilities.filter((f) => f.facility_type === 'clinic' || f.facility_type === 'doctor').length;

  const urgencyColors = {
    urgent: { bg: 'var(--status-urgent-bg)', border: 'var(--status-urgent-border)', text: 'var(--status-urgent)', label: 'Urgent Evaluation Advised' },
    routine: { bg: 'var(--status-attention-bg)', border: 'var(--status-attention-border)', text: 'var(--status-attention)', label: 'Specialist Follow-Up Recommended' },
    preventive: { bg: 'var(--status-normal-bg)', border: 'var(--status-normal-border)', text: 'var(--status-normal)', label: 'Preventive Care' },
  };
  const activeUrgency = urgencyColors[triage?.urgency_level || 'preventive'] || urgencyColors.preventive;

  return (
    <div style={{ marginBottom: '32px' }}>
      <div className="section-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Stethoscope size={20} color="var(--primary)" /> Recommended Specialists & Nearby Care
          </h2>
          <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
            Specialty matching from your latest report + real nearby doctors, clinics & hospitals via OpenStreetMap
          </p>
        </div>

        {triage && (
          <span
            className="status-badge"
            style={{
              background: activeUrgency.bg,
              border: `1px solid ${activeUrgency.border}`,
              color: activeUrgency.text,
              fontWeight: 600,
            }}
          >
            {triage.urgency_level === 'urgent' && <AlertTriangle size={13} />}
            {activeUrgency.label}
          </span>
        )}
      </div>

      <div className="card" style={{ padding: '24px' }}>
        {loadingTriage ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-muted)', padding: '12px 0' }}>
            <Loader2 size={18} className="spinner" />
            <span>Analyzing report vitals for specialist recommendations...</span>
          </div>
        ) : (
          <>
            {/* Clinical Triage Summary */}
            {triage?.summary && (
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: 'var(--radius)',
                  background: activeUrgency.bg,
                  border: `1px solid ${activeUrgency.border}`,
                  marginBottom: '16px',
                  fontSize: '0.875rem',
                  color: 'var(--text-primary)',
                }}
              >
                {triage.summary}
              </div>
            )}

            {/* Matched Specialist Cards */}
            {triage?.recommended_specialties?.length > 0 && (
              <div className="care-specialty-grid" style={{ marginBottom: '20px' }}>
                {triage.recommended_specialties.map((spec, idx) => (
                  <div
                    key={`${spec.specialty}-${idx}`}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-md)',
                      padding: '14px 16px',
                      background: 'var(--bg-page)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                        <strong style={{ fontSize: '0.9375rem', color: 'var(--primary)' }}>
                          {spec.specialty}
                        </strong>
                        {spec.urgency === 'urgent' && (
                          <span className="status-badge critical" style={{ fontSize: '0.7rem' }}>
                            PRIORITY
                          </span>
                        )}
                      </div>

                      <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', lineHeight: 1.45, marginBottom: '8px' }}>
                        {spec.reason}
                      </p>

                      {spec.matched_tests?.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {spec.matched_tests.map((t) => (
                            <span
                              key={t}
                              style={{
                                fontSize: '0.7rem',
                                padding: '2px 8px',
                                borderRadius: '12px',
                                background: 'var(--bg-white)',
                                border: '1px solid var(--border)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {spec.maps_search_url && (
                      <a
                        href={spec.maps_search_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary btn-sm"
                        style={{ justifyContent: 'center', marginTop: '4px' }}
                      >
                        <Star size={13} color="#D97706" /> Top-Rated on Google Maps <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Location Search Controls */}
            <div className="care-location-bar">
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleUseCurrentLocation}
                disabled={searchingCare}
              >
                {searchingCare ? <Loader2 size={16} className="spinner" /> : <LocateFixed size={16} />}
                Use Current Location
              </button>

              <form onSubmit={handleManualSearch} className="care-manual-form">
                <div style={{ position: 'relative', flex: 1, minWidth: '180px' }}>
                  <MapPin size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Or enter city, area, or pincode (e.g. Indiranagar, Bengaluru)"
                    value={locationInput}
                    onChange={(e) => setLocationInput(e.target.value)}
                    style={{ paddingLeft: '32px' }}
                  />
                </div>

                <select
                  className="form-input"
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  style={{ width: 'auto', minWidth: '95px' }}
                  aria-label="Search radius"
                >
                  <option value={5}>5 km</option>
                  <option value={10}>10 km</option>
                  <option value={25}>25 km</option>
                </select>

                <button type="submit" className="btn btn-secondary" disabled={searchingCare}>
                  <Search size={15} /> Find Care
                </button>
              </form>
            </div>

            {/* Search Results */}
            {searchingCare && (
              <div className="loading-overlay" style={{ padding: '28px 0' }}>
                <div className="spinner"></div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                  Searching OpenStreetMap for nearby doctors, clinics, and hospitals...
                </p>
              </div>
            )}

            {!searchingCare && nearbyData && (
              <div style={{ marginTop: '20px', paddingTop: '20px', borderTop: '1px solid var(--border-light)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                    <MapPin size={14} color="var(--primary)" style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                    Showing care within <strong>{nearbyData.radius_km} km</strong> of{' '}
                    <strong style={{ color: 'var(--text-primary)' }}>{nearbyData.resolved_location}</strong>
                  </div>

                  <div className="tabs" style={{ marginBottom: 0 }}>
                    <button
                      className={`tab ${facilityFilter === 'all' ? 'active' : ''}`}
                      onClick={() => setFacilityFilter('all')}
                    >
                      All ({facilities.length})
                    </button>
                    <button
                      className={`tab ${facilityFilter === 'hospital' ? 'active' : ''}`}
                      onClick={() => setFacilityFilter('hospital')}
                    >
                      Hospitals ({hospitalCount})
                    </button>
                    <button
                      className={`tab ${facilityFilter === 'clinic' ? 'active' : ''}`}
                      onClick={() => setFacilityFilter('clinic')}
                    >
                      Clinics & Doctors ({clinicDoctorCount})
                    </button>
                  </div>
                </div>

                {filteredFacilities.length === 0 ? (
                  <div style={{ padding: '24px', textAlign: 'center', background: 'var(--bg-page)', borderRadius: 'var(--radius)', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                    {nearbyData.source_note}
                  </div>
                ) : (
                  <div className="care-facility-grid">
                    {filteredFacilities.map((fac) => (
                      <div
                        key={fac.id}
                        style={{
                          border: '1px solid var(--border)',
                          borderRadius: 'var(--radius-md)',
                          padding: '16px',
                          background: 'var(--bg-white)',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: '10px',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '6px' }}>
                            <strong style={{ fontSize: '0.9375rem', color: 'var(--text-primary)' }}>
                              {fac.name}
                            </strong>
                            <span
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 600,
                                padding: '2px 8px',
                                borderRadius: '12px',
                                whiteSpace: 'nowrap',
                                background: fac.facility_type === 'hospital' ? 'var(--secondary-bg)' : 'var(--primary-bg)',
                                color: fac.facility_type === 'hospital' ? 'var(--secondary)' : 'var(--primary)',
                              }}
                            >
                              {fac.facility_type.toUpperCase()}
                            </span>
                          </div>

                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                            <span style={{ fontWeight: 600, color: 'var(--primary)' }}>
                              {fac.distance_km} km away
                            </span>
                            {fac.is_emergency && (
                              <span className="status-badge critical" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                                EMERGENCY
                              </span>
                            )}
                          </div>

                          {fac.specialties?.length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '8px' }}>
                              {fac.specialties.map((s) => (
                                <span
                                  key={s}
                                  style={{
                                    fontSize: '0.7rem',
                                    padding: '2px 6px',
                                    borderRadius: '4px',
                                    background: 'var(--bg-page)',
                                    border: '1px solid var(--border-light)',
                                    color: 'var(--text-secondary)',
                                  }}
                                >
                                  {s}
                                </span>
                              ))}
                            </div>
                          )}

                          {fac.address && (
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'flex-start', gap: '6px', marginBottom: '4px' }}>
                              <Building2 size={13} style={{ flexShrink: 0, marginTop: '3px', color: 'var(--text-muted)' }} />
                              <span>{fac.address}</span>
                            </div>
                          )}

                          {fac.opening_hours && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                              <Clock size={12} />
                              <span>{fac.opening_hours}</span>
                            </div>
                          )}

                          {fac.phone && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <Phone size={12} color="var(--primary)" />
                              <a href={`tel:${fac.phone}`} style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: 500 }}>
                                {fac.phone}
                              </a>
                            </div>
                          )}
                        </div>

                        <div style={{ display: 'flex', gap: '8px', paddingTop: '10px', borderTop: '1px solid var(--border-light)' }}>
                          <a
                            href={fac.directions_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-primary btn-sm"
                            style={{ flex: 1, justifyContent: 'center' }}
                          >
                            <Navigation size={13} /> Directions
                          </a>
                          <a
                            href={fac.reviews_search_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary btn-sm"
                            style={{ flex: 1, justifyContent: 'center' }}
                          >
                            <Star size={13} color="#D97706" /> Reviews
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '12px' }}>
                  {nearbyData.source_note}
                </p>
              </div>
            )}

            {/* Visit Prep Tips */}
            {triage?.visit_prep_tips?.length > 0 && (
              <div style={{ marginTop: '16px', padding: '12px 16px', background: 'var(--bg-page)', borderRadius: 'var(--radius)', border: '1px solid var(--border-light)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                  <ShieldCheck size={15} color="var(--primary)" /> Preparing for Your Consultation
                </div>
                <ul style={{ paddingLeft: '18px', fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  {triage.visit_prep_tips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        <div style={{ marginTop: '14px', fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
          {triage?.disclaimer ||
            'Care navigation and directory links are informational only and do not constitute a medical diagnosis or endorsement.'}
        </div>
      </div>
    </div>
  );
}
