import React, { useState, useEffect } from 'react';
import { Users, Search, Copy, Check, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { getUserReferralId } from '../../utils/referral';

interface TeamMember {
  name: string;
  email: string;
  referralCode: string;
  joinDate: string;
  status: string;
  stationsCount?: number;
}

export const MyTeamView: React.FC = () => {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [copied, setCopied] = useState(false);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);

  const memberId = user?.employee_id || 'VT000001';
  const referralCode = getUserReferralId(user, memberId);
  const referralOrigin = typeof window !== 'undefined' && window.location.origin ? window.location.origin : 'https://vivtronevcs.com';
  const referralLink = `${referralOrigin}/register?ref=${referralCode}`;

  useEffect(() => {
    const loadReferrals = async () => {
      try {
        const res = await api.auth.getReferrals(memberId);
        if (res.success && Array.isArray(res.referrals)) {
          setTeamMembers(
            res.referrals.map((r: any) => ({
              name: r.name,
              email: r.email,
              referralCode: getUserReferralId(r, r.phone || '-'),
              joinDate: r.created_at ? new Date(r.created_at).toLocaleDateString('en-GB') : '-',
              status: r.status || 'Active',
            }))
          );
        }
      } catch (err) {
        console.error('Failed to load referrals in MyTeamView', err);
      }
    };
    loadReferrals();
  }, [memberId]);

  const filteredMembers = teamMembers.filter(
    (m) =>
      m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.referralCode.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleCopy = () => {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full">
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-10 max-w-5xl mx-auto space-y-6">
        {/* Header & Search */}
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#0A1D37] font-heading mb-6">
          Direct Team Members
        </h2>

        {/* Table Matching Screenshot 5 Exactly */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#EBF3FB] text-[11px] font-bold text-[#0A264D] uppercase tracking-wider font-mono border-b border-slate-200">
                <th className="py-3.5 px-5">NAME</th>
                <th className="py-3.5 px-5">EMAIL</th>
                <th className="py-3.5 px-5 font-mono">REFERRAL CODE</th>
                <th className="py-3.5 px-5">JOIN DATE</th>
              </tr>
            </thead>
            <tbody>
              {filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-xs text-slate-400 font-medium">
                    No direct team members found.
                  </td>
                </tr>
              ) : (
                filteredMembers.map((member, idx) => (
                  <tr
                    key={member.referralCode}
                    className={`border-b border-slate-100 hover:bg-slate-50 text-xs transition ${idx % 2 === 1 ? 'bg-slate-50/30' : 'bg-white'
                      }`}
                  >
                    <td className="py-4 px-5 font-bold text-slate-900">{member.name}</td>
                    <td className="py-4 px-5 text-slate-600 font-medium">{member.email}</td>
                    <td className="py-4 px-5 font-mono font-extrabold text-[#0A1D37]">
                      {member.referralCode}
                    </td>
                    <td className="py-4 px-5 font-medium text-slate-600 font-mono">
                      {member.joinDate}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
