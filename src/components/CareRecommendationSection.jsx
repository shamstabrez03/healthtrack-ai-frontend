import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Stethoscope, MapPin, ArrowRight, AlertTriangle } from 'lucide-react';
import { careAPI } from '../services/api';

export default function CareRecommendationSection({ patientId, hasReports }) {
  const [triage, setTriage] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (patientId) {
      loadTriage();
    }
  }, [patientId, hasReports]);

  const loadTriage = async () => {
    try {
      const res = await careAPI.getTriage(patientId);
      setTriage(res.data);
    } catch (err) {
      console.error('Failed to load care triage', err);
    }
  };

  const urgency = triage?.urgency_level || 'preventive';
  const isUrgent = urgency === 'urgent';
  const isRoutine = urgency === 'routine';
  const specialties = triage?.recommended_specialties || [];

  return (
    <div
      className="card"
      style={{
        marginBottom: '24px',
        padding: '18px 24px',
        border: isUrgent
          ? '1.5px solid var(--status-urgent-border)'
          : '1.5px solid var(--primary-lighter)',
        background: isUrgent
          ? 'linear-gradient(135deg, #FEF2F2 0%, #FFFFFF 100%)'
          : 'linear-gradient(135deg, #F0FDFA 0%, #FFFFFF 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', flex: 1, minWidth: '240px' }}>
        <div
          style={{
            width: '42px',
            height: '42px',
            borderRadius: '12px',
            background: isUrgent ? 'var(--status-urgent-bg)' : 'var(--bg-white)',
            color: isUrgent ? 'var(--status-urgent)' : 'var(--primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: 'var(--shadow-sm)',
            flexShrink: 0,
          }}
        >
          {isUrgent ? <AlertTriangle size={22} /> : <Stethoscope size={22} />}
        </div>

        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
            <strong style={{ fontSize: '0.9375rem', color: 'var(--text-primary)' }}>
              Recommended Specialists & Nearby Care
            </strong>
            {isUrgent && (
              <span className="status-badge critical" style={{ fontSize: '0.7rem' }}>
                URGENT PRIORITY
              </span>
            )}
            {isRoutine && (
              <span className="status-badge warning" style={{ fontSize: '0.7rem' }}>
                SPECIALIST MATCHED
              </span>
            )}
          </div>

          <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: specialties.length ? '8px' : 0 }}>
            {triage?.summary || 'Find recommended doctors, specialists, and hospitals near your location based on your latest report.'}
          </div>

          {specialties.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {specialties.slice(0, 4).map((spec, idx) => (
                <span
                  key={`${spec.specialty}-${idx}`}
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    padding: '3px 10px',
                    borderRadius: '14px',
                    background: 'var(--bg-white)',
                    border: `1px solid ${spec.urgency === 'urgent' ? 'var(--status-urgent-border)' : 'var(--primary-lighter)'}`,
                    color: spec.urgency === 'urgent' ? 'var(--status-urgent)' : 'var(--primary)',
                  }}
                >
                  {spec.specialty}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <button
        className="btn btn-primary"
        onClick={() => navigate('/care')}
        style={{ whiteSpace: 'nowrap' }}
      >
        <MapPin size={16} /> Find Nearby Doctors & Hospitals <ArrowRight size={15} />
      </button>
    </div>
  );
}
