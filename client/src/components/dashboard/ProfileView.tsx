import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle2, AlertCircle, Camera, X, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { getUserReferralId } from '../../utils/referral';

export const ProfileView: React.FC = () => {
  const { user, refreshUser, updateUserAvatar } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Editable Profile Details state (Right Card)
  const [aadharAddress, setAadharAddress] = useState(user?.aadhar_address || '');
  const [relationType, setRelationType] = useState(user?.relation_type || '');
  const [gender, setGender] = useState(user?.gender || '');
  const [guardianName, setGuardianName] = useState(user?.guardian_name || '');
  const [district, setDistrict] = useState(user?.district || '');
  const [stateName, setStateName] = useState(user?.state || '');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [nomineeName, setNomineeName] = useState(user?.nominee_name || '');
  const [nomineeDob, setNomineeDob] = useState(user?.nominee_dob || '');
  const [nomineeRelation, setNomineeRelation] = useState(user?.nominee_relation || '');

  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [sponsorDisplay, setSponsorDisplay] = useState(user?.sponsor_referral_id || '');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Mobile Change Request modal states
  const [showMobileModal, setShowMobileModal] = useState(false);
  const [newMobile, setNewMobile] = useState('');
  const [mobileReason, setMobileReason] = useState('');
  const [mobileLoading, setMobileLoading] = useState(false);
  const [mobileFeedback, setMobileFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Update Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwStatus, setPwStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [pwLoading, setPwLoading] = useState(false);

  const populateFromUser = (u: any) => {
    if (!u) return;
    setAadharAddress(u.aadhar_address || '');
    setRelationType(u.relation_type || '');
    setGender(u.gender || '');
    setGuardianName(u.guardian_name || '');
    setDistrict(u.district || '');
    setStateName(u.state || '');
    setPincode(u.pincode || '');
    setNomineeName(u.nominee_name || '');
    setNomineeDob(u.nominee_dob || '');
    setNomineeRelation(u.nominee_relation || '');
    if (u.sponsor_referral_id) {
      setSponsorDisplay(u.sponsor_referral_id);
    }
  };

  useEffect(() => {
    populateFromUser(user);
  }, [user]);

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      try {
        const res = await api.employee.getProfile();
        if (active && res.success && res.data) {
          populateFromUser(res.data);
        }
      } catch (err) {
        console.warn('Could not fetch extended profile details:', err);
      }
    };
    loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const userIdDisplay = getUserReferralId(user, user?.phone || '-');
  const resolvedSponsorId =
    sponsorDisplay ||
    user?.sponsor_referral_id ||
    (user?.role === 'Admin' ? userIdDisplay : '9511450719');

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setProfileError('Profile photo must be under 2 MB.');
      return;
    }
    setUploadingPhoto(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await updateUserAvatar(reader.result as string);
        setProfileSuccess('Profile photo updated successfully.');
      } catch {
        setProfileError('Failed to update profile photo.');
      } finally {
        setUploadingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileLoading(true);
    setProfileSuccess('');
    setProfileError('');

    const cleanPin = pincode.replace(/\D/g, '').slice(0, 6);
    if (cleanPin && cleanPin.length !== 6) {
      setProfileError('Pincode must be a valid 6-digit number.');
      setProfileLoading(false);
      return;
    }

    try {
      const res = await api.employee.updateProfile({
        aadhar_address: aadharAddress.trim(),
        relation_type: relationType.trim(),
        gender: gender.trim(),
        guardian_name: guardianName.trim(),
        district: district.trim(),
        state: stateName.trim(),
        pincode: cleanPin,
        nominee_name: nomineeName.trim(),
        nominee_dob: nomineeDob.trim(),
        nominee_relation: nomineeRelation.trim(),
      });
      if (res.success) {
        setProfileSuccess('Profile updated successfully.');
        await refreshUser();
      } else {
        setProfileError(res.message || 'Failed to update profile.');
      }
    } catch (err: any) {
      setProfileError(err.message || 'Failed to update profile information.');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleMobileChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMobileFeedback(null);
    const digits = newMobile.replace(/\D/g, '');
    if (digits.length < 10) {
      setMobileFeedback({ type: 'error', message: 'Please enter a valid 10-digit mobile number.' });
      return;
    }

    setMobileLoading(true);
    try {
      const res = await api.employee.requestMobileChange({
        newMobile: digits.slice(-10),
        reason: mobileReason.trim(),
      });
      if (res.success) {
        setMobileFeedback({ type: 'success', message: res.message });
        setNewMobile('');
        setMobileReason('');
      } else {
        setMobileFeedback({ type: 'error', message: res.message || 'Request failed.' });
      }
    } catch (err: any) {
      setMobileFeedback({ type: 'error', message: err.message || 'Failed to submit mobile change request.' });
    } finally {
      setMobileLoading(false);
    }
  };

  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwStatus(null);

    if (!currentPassword) {
      setPwStatus({ type: 'error', message: 'Please enter your current password.' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPwStatus({ type: 'error', message: 'New password and confirmation do not match.' });
      return;
    }

    if (newPassword.length < 8) {
      setPwStatus({ type: 'error', message: 'Password must be at least 8 characters long.' });
      return;
    }

    setPwLoading(true);

    try {
      const res = await api.auth.changePassword(currentPassword, newPassword);
      if (res.success) {
        setPwStatus({ type: 'success', message: 'Password updated successfully.' });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setPwStatus({ type: 'error', message: res.message || 'Failed to update password.' });
      }
    } catch (err: any) {
      setPwStatus({ type: 'error', message: err.message || 'Failed to update password. Please check your current password.' });
    } finally {
      setPwLoading(false);
    }
  };

  return (
    <div className="w-full space-y-6 max-w-6xl mx-auto">
      {/* ================= TOP SECTION: MY PROFILE (2-COLUMN LAYOUT) ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* LEFT COLUMN: PROFILE READ-ONLY SUMMARY */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 flex flex-col justify-between space-y-4 h-full">
          {/* Avatar + Name + Badge */}
          <div className="flex items-center gap-3.5 pb-2">
            <div className="relative shrink-0">
              <div className="w-16 h-16 rounded-full bg-slate-100 border-2 border-[#0099B8]/30 flex items-center justify-center overflow-hidden shadow-xs">
                {user?.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.name || 'Profile'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-lg font-extrabold text-[#082B59]">
                    {(user?.name || 'VT').slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png, image/jpeg, image/jpg"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
                title="Change Profile Photo"
                className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-amber-400 hover:bg-amber-500 text-white border-2 border-white flex items-center justify-center shadow-xs cursor-pointer transition"
              >
                {uploadingPhoto ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Camera className="w-3 h-3" />
                )}
              </button>
            </div>

            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-[#0A1D37] uppercase tracking-tight truncate">
                {user?.name || 'Associate Member'}
              </h3>
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-md bg-pink-500 text-white text-[10px] font-bold tracking-wide">
                {user?.designation || (user?.role === 'Admin' ? 'Administrator' : 'Individual')}
              </span>
            </div>
          </div>

          {/* Read-only Summary Fields */}
          <div className="space-y-3.5 text-xs">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                readOnly
                value={user?.name || ''}
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-200/75 border border-slate-200 text-sm text-slate-700 font-medium cursor-not-allowed outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">UserID</label>
              <input
                type="text"
                readOnly
                value={userIdDisplay}
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-200/75 border border-slate-200 text-sm text-slate-700 font-mono font-medium cursor-not-allowed outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Sponsor ID</label>
              <input
                type="text"
                readOnly
                value={resolvedSponsorId}
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-200/75 border border-slate-200 text-sm text-slate-700 font-mono font-medium cursor-not-allowed outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
              <input
                type="text"
                readOnly
                value={user?.email || ''}
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-200/75 border border-slate-200 text-sm text-slate-700 font-medium cursor-not-allowed outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">OTP Mobile Number</label>
              <input
                type="text"
                readOnly
                value={user?.phone || '-'}
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-200/75 border border-slate-200 text-sm text-slate-700 font-mono font-medium cursor-not-allowed outline-none"
              />
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  setMobileFeedback(null);
                  setShowMobileModal(true);
                }}
                className="px-3.5 py-2 rounded-md bg-[#EF4444] hover:bg-[#DC2626] text-white text-[11px] font-bold transition shadow-xs cursor-pointer"
              >
                Request for Change Mobile Number
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: EDITABLE AADHAR ADDRESS, PERSONAL & NOMINEE DETAILS */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 h-full flex flex-col justify-between">
          {profileSuccess && (
            <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{profileSuccess}</span>
            </div>
          )}

          {profileError && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-50 text-red-800 border border-red-200 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{profileError}</span>
            </div>
          )}

          <form onSubmit={handleProfileSave} className="space-y-3.5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Full Aadhar Address */}
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-bold text-slate-800">Full Aadhar Address</label>
                <input
                  type="text"
                  value={aadharAddress}
                  onChange={(e) => setAadharAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:border-[#1363DF] focus:ring-1 focus:ring-[#1363DF] outline-none transition"
                />
              </div>

              {/* Relation */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800">Relation</label>
                <input
                  type="text"
                  list="profile-relation-options"
                  value={relationType}
                  onChange={(e) => setRelationType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:border-[#1363DF] focus:ring-1 focus:ring-[#1363DF] outline-none transition"
                />
                <datalist id="profile-relation-options">
                  <option value="S/o" />
                  <option value="D/o" />
                  <option value="W/o" />
                  <option value="C/o" />
                </datalist>
              </div>

              {/* Gender */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800">Gender</label>
                <input
                  type="text"
                  list="profile-gender-options"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:border-[#1363DF] focus:ring-1 focus:ring-[#1363DF] outline-none transition"
                />
                <datalist id="profile-gender-options">
                  <option value="Male" />
                  <option value="Female" />
                  <option value="Other" />
                </datalist>
              </div>

              {/* Father/Mother/Hus. Name */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800">Father/Mother/Hus. Name</label>
                <input
                  type="text"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:border-[#1363DF] focus:ring-1 focus:ring-[#1363DF] outline-none transition"
                />
              </div>

              {/* District */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800">District</label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:border-[#1363DF] focus:ring-1 focus:ring-[#1363DF] outline-none transition"
                />
              </div>

              {/* State */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800">State</label>
                <input
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:border-[#1363DF] focus:ring-1 focus:ring-[#1363DF] outline-none transition"
                />
              </div>

              {/* Pincode */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800">Pincode</label>
                <input
                  type="text"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  maxLength={6}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:border-[#1363DF] focus:ring-1 focus:ring-[#1363DF] outline-none transition"
                />
              </div>

              {/* Nominee Name */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800">Nominee Name</label>
                <input
                  type="text"
                  value={nomineeName}
                  onChange={(e) => setNomineeName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:border-[#1363DF] focus:ring-1 focus:ring-[#1363DF] outline-none transition"
                />
              </div>

              {/* Nominee Birth */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800">Nominee Birth</label>
                <input
                  type="date"
                  value={nomineeDob}
                  onChange={(e) => setNomineeDob(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:border-[#1363DF] focus:ring-1 focus:ring-[#1363DF] outline-none transition"
                />
              </div>

              {/* Nominee Relation */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-800">Nominee Relation</label>
                <input
                  type="text"
                  list="profile-nominee-relation-options"
                  value={nomineeRelation}
                  onChange={(e) => setNomineeRelation(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:border-[#1363DF] focus:ring-1 focus:ring-[#1363DF] outline-none transition"
                />
                <datalist id="profile-nominee-relation-options">
                  <option value="Spouse" />
                  <option value="Father" />
                  <option value="Mother" />
                  <option value="Son" />
                  <option value="Daughter" />
                  <option value="Brother" />
                  <option value="Sister" />
                </datalist>
              </div>

              {/* Update Profile Button aligned alongside Nominee Relation */}
              <div className="flex items-end justify-end">
                <button
                  type="submit"
                  disabled={profileLoading}
                  className="px-6 py-2.5 rounded-md bg-[#1363DF] hover:bg-[#0E51BE] active:bg-[#0B439E] text-white font-bold text-xs sm:text-sm transition shadow-sm shadow-[#1363DF]/25 hover:scale-[1.01] active:scale-98 cursor-pointer disabled:opacity-50"
                >
                  {profileLoading ? 'Updating...' : 'Update Profile'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* ================= CARD 2: UPDATE PASSWORD ================= */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8">
        <h2 className="text-xl font-extrabold text-[#0A1D37] font-heading mb-1">
          Update Password
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mb-6">
          Ensure your account is using a long, random password to stay secure.
        </p>

        {pwStatus && (
          <div
            className={`mb-5 p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 ${
              pwStatus.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            {pwStatus.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{pwStatus.message}</span>
          </div>
        )}

        <form onSubmit={handlePasswordSave} className="space-y-5 max-w-2xl">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800">Current Password</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none transition"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none transition"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800">Confirm Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-3 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 outline-none transition"
              required
            />
          </div>

          <button
            type="submit"
            disabled={pwLoading}
            className="px-7 py-2.5 rounded-xl bg-[#1363DF] hover:bg-[#0e51be] active:bg-[#0b439e] text-white font-extrabold text-xs tracking-wider uppercase transition shadow-md shadow-[#1363DF]/25 hover:scale-[1.01] active:scale-98 cursor-pointer disabled:opacity-50"
          >
            {pwLoading ? 'SAVING...' : 'SAVE'}
          </button>
        </form>
      </div>

      {/* ================= MOBILE NUMBER CHANGE REQUEST MODAL ================= */}
      {showMobileModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !mobileLoading && setShowMobileModal(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-[#0A1D37]">
                Request Mobile Number Change
              </h3>
              <button
                type="button"
                onClick={() => setShowMobileModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {mobileFeedback && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                  mobileFeedback.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-800 border border-red-200'
                }`}
              >
                {mobileFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <span>{mobileFeedback.message}</span>
              </div>
            )}

            <form onSubmit={handleMobileChangeSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Current Mobile Number</label>
                <input
                  type="text"
                  readOnly
                  value={user?.phone || '-'}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-100 border border-slate-200 text-sm font-mono text-slate-600 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">New 10-Digit Mobile Number</label>
                <input
                  type="tel"
                  required
                  value={newMobile}
                  onChange={(e) => setNewMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  maxLength={10}
                  placeholder="Enter new 10-digit mobile number"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm font-mono text-slate-900 focus:border-[#0099B8] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Reason (Optional)</label>
                <input
                  type="text"
                  value={mobileReason}
                  onChange={(e) => setMobileReason(e.target.value)}
                  placeholder="Reason for mobile number update"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:border-[#0099B8] outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={mobileLoading}
                  onClick={() => setShowMobileModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={mobileLoading}
                  className="px-5 py-2 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {mobileLoading ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
