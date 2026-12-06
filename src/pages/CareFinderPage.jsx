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
  LocateFixed,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { careAPI, reportsAPI } from '../services/api';
import toast from 'react-hot-toast';

export default function CareFinderPage() {
  const { activePatient } = useAuth();
  const [reports, setReports] = useState([]);
  const [selectedReportId, setSelectedReportId] = useState('');
  const [triage, setTriage] = useState(null);
  const [selectedSpecIdx, setSelectedSpecIdx] = useState(0);
  const [loadingTriage, setLoadingTriage] = useState(true);

  const [locationInput, setLocationInput] = useState('');
  const [radiusKm, setRadiusKm] = useState(10);
  const [searchingCare, setSearchingCare] = useState(false);
  const [nearbyData, setNearbyData] = useState(null);
  const [facilityFilter, setFacilityFilter] = useState('all'); // 'all' | 'hospital' | 'clinic'
  const [showAllFacilities, setShowAllFacilities] = useState(false);

  useEffect(() => {
    if (activePatient?.id) {
      setNearbyData(null);
      setSelectedReportId('');
      loadInitialData();
    }
  }, [activePatient?.id]);

  useEffect(() => {
    if (activePatient?.id && selectedReportId) {
      loadTriage(selectedReportId);
    }
  }, [selectedReportId]);

  const loadInitialData = async () => {
    try {
      setLoadingTriage(true);
      const [repRes, triageRes] = await Promise.all([
        reportsAPI.list(activePatient.id),
        careAPI.getTriage(activePatient.id),
      ]);
      const completed = (repRes.data?.reports || []).filter((r) => r.status === 'completed' || r.status === 'requires_review');
      setReports(completed);
      setTriage(triageRes.data);
      setSelectedSpecIdx(0);
    } catch (err) {
      console.error('Failed to load care triage', err);
      toast.error('Failed to analyze report for specialist matching');
    } finally {
      setLoadingTriage(false);
    }
  };

  const loadTriage = async (reportId) => {
    try {
      setLoadingTriage(true);
      const res = await careAPI.getTriage(activePatient.id, reportId);
      setTriage(res.data);
      setSelectedSpecIdx(0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingTriage(false);
    }
  };

  const runNearbySearch = async ({ lat = null, lng = null, location_query = null }) => {
    try {
      setSearchingCare(true);
      setShowAllFacilities(false);
      const res = await careAPI.findNearby({
        patient_id: activePatient.id,
        report_id: selectedReportId || null,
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

      const list = res.data?.facilities || [];
      const hasHospitals = list.some((f) => f.facility_type === 'hospital');
      if (res.data?.triage?.urgency_level === 'urgent' && hasHospitals) {
        setFacilityFilter('hospital');
      } else {
        setFacilityFilter('all');
      }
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

  const specialties = triage?.recommended_specialties || [];
  const activeSpec = specialties[selectedSpecIdx] || specialties[0] || null;

  const facilities = nearbyData?.facilities || [];
  const filteredFacilities = facilities.filter((f) => {
    if (facilityFilter === 'all') return true;
    if (facilityFilter === 'hospital') return f.facility_type === 'hospital';
    return f.facility_type === 'clinic' || f.facility_type === 'doctor';
  });
  const visibleFacilities = showAllFacilities ? filteredFacilities : filteredFacilities.slice(0, 6);

  const hospitalCount = facilities.filter((f) => f.facility_type === 'hospital').length;
  const clinicDoctorCount = facilities.filter((f) => f.facility_type === 'clinic' || f.facility_type === 'doctor').length;

  const urgencyStyles = {
    urgent: { bg: 'var(--status-urgent-bg)', border: 'var(--status-urgent-border)', text: 'var(--status-urgent)', label: 'Urgent Evaluation Advised' },
    routine: { bg: 'var(--status-attention-bg)', border: 'var(--status-attention-border)', text: 'var(--status-attention)', label: 'Specialist Follow-Up Recommended' },
    preventive: { bg: 'var(--status-normal-bg)', border: 'var(--status-normal-border)', text: 'var(--status-normal)', label: 'Preventive Care' },
  };
  const activeUrgency = urgencyStyles[triage?.urgency_level || 'preventive'] || urgencyStyles.preventive;

  return (
    <div>
      {/* Page Header */}
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Stethoscope size={26} color="var(--primary)" /> Specialist & Nearby Care Finder
          </h1>
          <p>
            Clinical specialty matching and nearby doctors, clinics & hospitals for{' '}
            <strong style={{ color: 'var(--primary)' }}>{activePatient?.name}</strong>
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {reports.length > 0 && (
            <select
              className="form-input"
              value={selectedReportId || reports[0]?.id || ''}
              onChange={(e) => setSelectedReportId(e.target.value)}
              style={{ width: 'auto', fontSize: '0.8125rem', padding: '8px 12px' }}
              aria-label="Select report for specialist matching"
            >
              {reports.map((r) => (
                <option key={r.id} value={r.id}>
                  {(r.report_type || 'Report').replace('_', ' ').toUpperCase()} ({r.report_date || r.upload_timestamp?.split('T')[0]})
                </option>
              ))}
            </select>
          )}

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
      </div>

      {/* Step 1: Matched Specialists Card */}
      <div className="card" style={{ padding: '24px', marginBottom: '24px', borderLeft: `4px solid ${activeUrgency.text}` }}>
        {loadingTriage ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-muted)', padding: '12px 0' }}>
            <Loader2 size={18} className="spinner" />
            <span>Analyzing report vitals for specialist recommendations...</span>
          </div>
        ) : (
          <>
            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', marginBottom: '6px' }}>
                Step 1 — Matched Specialists From Your Report
              </div>
              <p style={{ fontSize: '0.9375rem', color: 'var(--text-primary)', fontWeight: 500 }}>
                {triage?.summary}
              </p>
            </div>

            {/* Interactive Specialist Pills */}
            {specialties.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
                {specialties.map((spec, idx) => {
                  const isSelected = idx === selectedSpecIdx;
                  return (
                    <button
                      key={`${spec.specialty}-${idx}`}
                      type="button"
                      onClick={() => setSelectedSpecIdx(idx)}
                      className={`care-spec-pill ${isSelected ? 'active' : ''} ${spec.urgency === 'urgent' ? 'urgent' : ''}`}
                    >
                      <span>{spec.specialty}</span>
                      {spec.urgency === 'urgent' && <span className="care-pill-tag">PRIORITY</span>}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Focused Details for Selected Specialist */}
            {activeSpec && (
              <div
                style={{
                  background: 'var(--bg-page)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md)',
                  padding: '16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '16px',
                }}
              >
                <div style={{ flex: 1, minWidth: '240px' }}>
                  <div style={{ fontWeight: 700, color: 'var(--primary)', fontSize: '1rem', marginBottom: '4px' }}>
                    {activeSpec.specialty}
                  </div>
                  <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: activeSpec.matched_tests?.length ? '8px' : 0 }}>
                    {activeSpec.reason}
                  </p>
                  {activeSpec.matched_tests?.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {activeSpec.matched_tests.map((test) => (
                        <span
                          key={test}
                          style={{
                            fontSize: '0.75rem',
                            padding: '2px 10px',
                            borderRadius: '12px',
                            background: 'var(--bg-white)',
                            border: '1px solid var(--border)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {test}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {activeSpec.maps_search_url && (
                  <a
                    href={activeSpec.maps_search_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary"
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    <Star size={15} color="#D97706" /> Top-Rated on Google Maps <ExternalLink size={13} />
                  </a>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Step 2: Location Search & Nearby Facilities */}
      <div className="card" style={{ padding: '24px', marginBottom: '24px' }}>
        <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', marginBottom: '12px' }}>
          Step 2 — Find Nearby Hospitals, Clinics & Doctors
        </div>

        <div className="care-location-bar">
          <button
            type="button"
            className="btn btn-secondary care-gps-btn"
            onClick={handleUseCurrentLocation}
            disabled={searchingCare}
            style={{ borderColor: 'var(--primary-lighter)', color: 'var(--primary)', background: 'var(--primary-bg)', whiteSpace: 'nowrap' }}
          >
            {searchingCare ? <Loader2 size={16} className="spinner" /> : <LocateFixed size={16} />}
            Use Current Location
          </button>

          <form onSubmit={handleManualSearch} className="care-manual-form">
            <div className="care-input-wrap">
              <MapPin size={15} color="var(--text-muted)" className="care-input-icon" />
              <input
                type="text"
                className="form-input care-control"
                placeholder="Enter city, area, or pincode (e.g. Indiranagar, Bengaluru)"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                style={{ paddingLeft: '34px' }}
              />
            </div>

            <div className="care-action-group">
              <select
                className="form-input care-control care-radius-select"
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                aria-label="Search radius"
              >
                <option value={5}>5 km</option>
                <option value={10}>10 km</option>
                <option value={25}>25 km</option>
              </select>

              <button type="submit" className="btn btn-primary care-control care-submit-btn" disabled={searchingCare}>
                {searchingCare ? <Loader2 size={15} className="spinner" /> : <Search size={15} />}
                Find Care
              </button>
            </div>
          </form>
        </div>

        {searchingCare && (
          <div className="loading-overlay" style={{ padding: '36px 0' }}>
            <div className="spinner"></div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              Searching OpenStreetMap for nearby hospitals, clinics, and doctors...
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
                  onClick={() => { setFacilityFilter('all'); setShowAllFacilities(false); }}
                >
                  All ({facilities.length})
                </button>
                <button
                  className={`tab ${facilityFilter === 'hospital' ? 'active' : ''}`}
                  onClick={() => { setFacilityFilter('hospital'); setShowAllFacilities(false); }}
                >
                  Hospitals ({hospitalCount})
                </button>
                <button
                  className={`tab ${facilityFilter === 'clinic' ? 'active' : ''}`}
                  onClick={() => { setFacilityFilter('clinic'); setShowAllFacilities(false); }}
                >
                  Clinics & Doctors ({clinicDoctorCount})
                </button>
              </div>
            </div>

            {visibleFacilities.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', background: 'var(--bg-page)', borderRadius: 'var(--radius)', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                {nearbyData.source_note}
              </div>
            ) : (
              <>
                <div className="care-facility-grid">
                  {visibleFacilities.map((fac) => (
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
                        {/* Row 1: Name + Distance + Type */}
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

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', fontSize: '0.75rem', marginBottom: '8px' }}>
                          <span style={{ fontWeight: 600, color: 'var(--primary)', background: 'var(--primary-bg)', padding: '2px 8px', borderRadius: '10px' }}>
                            {fac.distance_km} km away
                          </span>
                          {fac.is_emergency && (
                            <span className="status-badge critical" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                              EMERGENCY
                            </span>
                          )}
                          {fac.specialties?.slice(0, 2).map((s) => (
                            <span key={s} style={{ color: 'var(--text-muted)' }}>• {s}</span>
                          ))}
                        </div>

                        {/* Row 2: Address / Contact */}
                        {fac.address && (
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'flex-start', gap: '6px', marginBottom: '4px' }}>
                            <Building2 size={13} style={{ flexShrink: 0, marginTop: '3px', color: 'var(--text-muted)' }} />
                            <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                              {fac.address}
                            </span>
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

                      {/* Row 3: Actions */}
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

                {filteredFacilities.length > 6 && (
                  <div style={{ textAlign: 'center', marginTop: '16px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setShowAllFacilities(!showAllFacilities)}
                    >
                      {showAllFacilities ? (
                        <>Show Fewer <ChevronUp size={14} /></>
                      ) : (
                        <>Show All ({filteredFacilities.length}) <ChevronDown size={14} /></>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}

            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '12px' }}>
              {nearbyData.source_note}
            </p>
          </div>
        )}
      </div>

      {/* Visit Prep Tips */}
      {triage?.visit_prep_tips?.length > 0 && (
        <div className="card" style={{ padding: '20px 24px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '8px' }}>
            <ShieldCheck size={17} color="var(--primary)" /> Preparing for Your Consultation
          </div>
          <ul style={{ paddingLeft: '20px', fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            {triage.visit_prep_tips.map((tip, i) => (
              <li key={i}>{tip}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="disclaimer">
        {triage?.disclaimer ||
          'Care navigation and directory links are informational only and do not constitute a medical diagnosis or endorsement.'}
      </div>
    </div>
  );
}

