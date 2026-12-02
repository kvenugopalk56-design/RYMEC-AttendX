import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Eye, EyeOff, Loader2, Lock, Save, Trash2, User, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../lib/api';
import { resizeAvatarFile } from '../../lib/avatar';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export function ProfileModal({ open, onClose }: ProfileModalProps) {
  const { user, updateProfile } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [accommodation, setAccommodation] = useState<'Day Scholar' | 'Hostel' | 'PG'>('Day Scholar');
  const [designation, setDesignation] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && user) {
      setFullName(user.fullName || '');
      setPhone(user.phone || '');
      setAvatarUrl(user.avatarUrl || null);
      setAccommodation((user.student?.accommodation as 'Day Scholar' | 'Hostel' | 'PG') || 'Day Scholar');
      setDesignation(user.faculty?.designation || 'Assistant Professor');
      setCurrentPassword('');
      setNewPassword('');
      setShowCurrentPw(false);
      setShowNewPw(false);
      setError(null);
    }
  }, [open, user]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await resizeAvatarFile(file, 256);
      setAvatarUrl(compressed);
    } catch (err: any) {
      setError(err?.message || 'Unable to process image.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword && newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword && !currentPassword) {
      setError('Please enter your current password to change your password.');
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        fullName: fullName.trim(),
        phone: phone.trim() || null,
        avatarUrl,
        ...(user?.student ? { accommodation } : {}),
        ...(user?.faculty ? { designation: designation.trim() } : {}),
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  const initials = (user.fullName || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="liquid-glass-elevated rounded-3xl p-6 max-w-lg w-full space-y-5 my-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Account Profile & Photo
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Update your personal details, profile photo, or password
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl hover:bg-slate-900/5 dark:hover:bg-white/10"
                aria-label="Close profile settings"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="rounded-xl p-3 bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500 font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              {/* Profile Photo Section */}
              <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-slate-900/5 dark:bg-white/5 border border-slate-200/60 dark:border-white/10">
                <div className="relative shrink-0">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={user.fullName}
                      className="h-16 w-16 rounded-2xl object-cover border-2 border-blue-500/40 shadow-md"
                    />
                  ) : (
                    <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center text-white text-lg font-extrabold shadow-md">
                      {initials || <User className="h-6 w-6" />}
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-1.5">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">Profile Photo</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="neu-btn px-3 py-1.5 text-xs bg-blue-600 text-white flex items-center gap-1.5"
                    >
                      <Camera className="h-3.5 w-3.5" /> {avatarUrl ? 'Change Photo' : 'Upload Photo'}
                    </button>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarUrl(null)}
                        className="neu-btn px-2.5 py-1.5 text-xs bg-rose-500/10 text-rose-500 border border-rose-500/20 flex items-center gap-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Read-only Institutional Badges */}
              <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-300 border border-blue-500/20">
                  {user.role.replace('_', ' ')}
                </span>
                {user.department && (
                  <span className="px-2.5 py-1 rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-300 border border-violet-500/20">
                    {user.department.code}
                  </span>
                )}
                {user.student?.usn && (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20">
                    {user.student.usn} • {user.student.section?.name}
                  </span>
                )}
                {user.faculty?.employeeCode && (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20">
                    {user.faculty.employeeCode}
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-lg bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-500/20">
                  {user.email}
                </span>
              </div>

              {/* Editable Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="neu-input w-full mt-1 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500">Phone Number</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 9845..."
                    className="neu-input w-full mt-1 text-xs font-mono"
                  />
                </div>
              </div>

              {user.student && (
                <div>
                  <label className="text-xs font-semibold text-slate-500">Accommodation</label>
                  <select
                    value={accommodation}
                    onChange={(e) => setAccommodation(e.target.value as 'Day Scholar' | 'Hostel' | 'PG')}
                    className="neu-input w-full mt-1 text-xs"
                  >
                    <option value="Day Scholar">Day Scholar</option>
                    <option value="Hostel">Campus Hostel</option>
                    <option value="PG">PG / Private Accommodation</option>
                  </select>
                </div>
              )}

              {user.faculty && (
                <div>
                  <label className="text-xs font-semibold text-slate-500">Designation</label>
                  <select
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="neu-input w-full mt-1 text-xs"
                  >
                    <option value="Assistant Professor">Assistant Professor</option>
                    <option value="Associate Professor">Associate Professor</option>
                    <option value="Professor">Professor</option>
                    <option value="HOD">HOD</option>
                  </select>
                </div>
              )}

              {/* Optional Password Change */}
              <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-blue-500" /> Change Password (Optional)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="relative">
                    <input
                      type={showCurrentPw ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      className="neu-input w-full pr-9 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((v) => !v)}
                      aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showCurrentPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password (min 6 chars)"
                      className="neu-input w-full pr-9 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((v) => !v)}
                      aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showNewPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="neu-btn px-4 py-2 text-xs bg-slate-500/15"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !fullName.trim()}
                  className="neu-btn px-5 py-2 text-xs bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex items-center gap-1.5"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
