import React, { useState } from 'react';
import { AccountNotice } from './AccountLayout';
import { accountRoles, profileSkills, saveProfile, submitTutorApplication } from '../lib/account';

export default function ProfileForm({ user, profile, canSubmitForReview = false }) {
  const [original, setOriginal] = useState(profile);
  const [role, setRole] = useState(profile?.role ?? '');
  const [fullName, setFullName] = useState(profile?.fullName || user.displayName || '');
  const originalSkills = profileSkills(original?.skills);
  const [skills, setSkills] = useState(originalSkills.join(', '));
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [experience, setExperience] = useState(profile?.experience ?? '');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const mentor = role === 'mentor';
  const onboarding = !profile?.onboardingComplete;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    // Preserve existing skill names containing commas when editing other fields.
    const selectedSkills = skills === originalSkills.join(', ')
      ? originalSkills
      : [...new Set(skills.split(',').map((skill) => skill.trim()).filter(Boolean))];
    if (!fullName.trim() || (mentor && (!selectedSkills.length || !bio.trim() || !experience.trim()))) {
      setError('Vui lòng điền đầy đủ các mục bắt buộc.');
      return;
    }
    if (selectedSkills.length > 10) {
      setError('Vui lòng nhập tối đa 10 kỹ năng hoặc môn học.');
      return;
    }

    const sendForReview = event.nativeEvent.submitter?.value === 'review';
    setBusy(sendForReview ? 'review' : 'save');
    let saved = false;

    try {
      const updated = await saveProfile(user, {
        fullName: fullName.trim(),
        role,
        skills: selectedSkills,
        bio: bio.trim(),
        experience: mentor ? experience.trim() : (profile?.experience ?? ''),
      }, original);
      setOriginal(updated);
      saved = true;

      if (sendForReview) {
        await submitTutorApplication(user.uid, updated);
        setMessage('Đã gửi hồ sơ. Bạn có thể theo dõi kết quả ở mục Duyệt hồ sơ gia sư.');
      } else {
        setMessage('Đã lưu hồ sơ.');
      }
    } catch (saveError) {
      const fallback = saved ? 'Không thể gửi hồ sơ để duyệt.' : 'Không thể lưu hồ sơ.';
      const detail = saveError.code ? fallback : saveError.message;
      setError(saved ? `Đã lưu thay đổi. ${detail}` : `${detail} Vui lòng thử lại.`);
    } finally {
      setBusy('');
    }
  }

  return (
    <form className="account-card" onSubmit={handleSubmit}>
      <fieldset disabled={Boolean(busy)} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="account-label">
            <span>Họ và tên</span>
            <input className="account-field" autoComplete="name" value={fullName} maxLength={100}
              onChange={(event) => setFullName(event.target.value)} required />
          </label>
          <label className="account-label">
            <span>Vai trò</span>
            <select className="account-field disabled:bg-slate-50" value={role}
              onChange={(event) => setRole(event.target.value)} disabled={Boolean(profile?.role)} required>
              <option value="" disabled>Chọn vai trò</option>
              {Object.entries(accountRoles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <label className="account-label">
          <span>{mentor ? 'Môn dạy hoặc kỹ năng' : 'Môn học hoặc kỹ năng quan tâm (không bắt buộc)'}</span>
          <input className="account-field" value={skills} maxLength={240}
            onChange={(event) => setSkills(event.target.value)} required={mentor} placeholder="Ví dụ: Toán, Tiếng Anh" />
          <span className="block font-normal text-slate-500">Tối đa 10 mục, cách nhau bằng dấu phẩy.</span>
        </label>
        <label className="account-label">
          <span>{mentor ? 'Giới thiệu bản thân' : 'Giới thiệu bản thân (không bắt buộc)'}</span>
          <textarea className="account-field resize-y" rows={3} value={bio} maxLength={1000}
            onChange={(event) => setBio(event.target.value)} required={mentor} />
        </label>
        {mentor && (
          <label className="account-label">
            <span>Kinh nghiệm giảng dạy</span>
            <textarea className="account-field resize-y" rows={3} value={experience} maxLength={800}
              onChange={(event) => setExperience(event.target.value)} required />
          </label>
        )}
        {error && <AccountNotice error>{error}</AccountNotice>}
        {message && <AccountNotice>{message}</AccountNotice>}
        <div className="flex flex-wrap gap-2.5">
          <button type="submit" className={canSubmitForReview ? 'account-button-secondary' : 'account-button'}>
            {busy === 'save' ? 'Đang lưu…' : onboarding ? 'Lưu và tiếp tục' : 'Lưu thay đổi'}
          </button>
          {canSubmitForReview && (
            <button type="submit" value="review" className="account-button">
              {busy === 'review' ? 'Đang gửi…' : 'Lưu và gửi duyệt'}
            </button>
          )}
        </div>
      </fieldset>
    </form>
  );
}
