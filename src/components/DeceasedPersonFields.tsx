import { useState } from 'react';
import { AlertCircle, CheckCircle2, UserCheck } from 'lucide-react';
import type { InteqalGender, LanguageCode } from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { getDeceasedRelationshipLabel } from '../utils/deceasedPerson';
import { UniversalImageUploader, type UploadedImageMeta } from './UniversalImageUploader';
import { Icon } from './ui';

interface DeceasedPersonFieldsProps {
  lang: LanguageCode;
  photoUrl: string;
  gender: InteqalGender | '';
  fullName: string;
  fatherName: string;
  onChangePhoto: (url: string, fileName?: string, meta?: UploadedImageMeta) => void;
  onRemovePhoto?: () => void;
  onChangeGender: (gender: InteqalGender) => void;
  onChangeFullName: (name: string) => void;
  onChangeFatherName: (name: string) => void;
  photoMaxLength: number;
  maxNameLength?: number;
  showValidationErrors?: boolean;
  fullNameRequired?: boolean;
  photoRequired?: boolean;
  compactRelationship?: boolean;
  fatherOrMotherLabel?: string;
  fatherOrMotherPlaceholder?: string;
  hidePhotoUploader?: boolean;
  externalCropRequest?: { requestId: number; src: string; fileName: string } | null;
}

export function DeceasedPersonDetailsSection({
  lang,
  photoUrl,
  gender,
  fullName,
  fatherName,
  onChangePhoto,
  onRemovePhoto,
  onChangeGender,
  onChangeFullName,
  onChangeFatherName,
  photoMaxLength,
  maxNameLength = 120,
  showValidationErrors = false,
  fullNameRequired = true,
  photoRequired = false,
  compactRelationship = false,
  fatherOrMotherLabel,
  fatherOrMotherPlaceholder,
  hidePhotoUploader = false,
  externalCropRequest = null,
}: DeceasedPersonFieldsProps) {
  const t = TRANSLATIONS[lang];
  const [photoFileName, setPhotoFileName] = useState(photoUrl ? 'Deceased person photo' : '');
  const relationshipPreview = getDeceasedRelationshipLabel(
    gender,
    fatherName,
    lang,
    compactRelationship
  );
  const genderSelected = gender === 'male' || gender === 'female';
  const missingPhotoError = showValidationErrors && photoRequired && !photoUrl.trim();
  const missingGenderError = showValidationErrors && !genderSelected;
  const missingNameError =
    showValidationErrors && genderSelected && fullNameRequired && fullName.trim().length < 2;
  const missingFatherError =
    showValidationErrors && genderSelected && fatherName.trim().length < 2;

  return (
    <section
      aria-labelledby="deceased-person-details-heading"
      className="sm:col-span-2 rounded-2xl border border-slate-300 bg-surface p-4 sm:p-5 space-y-4 shadow-xs"
    >
      <div className="pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <Icon icon={UserCheck} size="sm" className="text-mourning" />
          <h3
            id="deceased-person-details-heading"
            className="text-sm sm:text-base font-bold text-mourning-deep"
          >
            {t.deceased.sectionTitle}
          </h3>
        </div>
        <p className="text-xs text-text-secondary mt-0.5">{t.deceased.sectionSubtitle}</p>
      </div>

      {/* 1. Upload Deceased Person's Photograph */}
      {!hidePhotoUploader && (
        <div className="space-y-1.5">
          <UniversalImageUploader
            preset="inteqalPortrait"
            targetWidth={600}
            targetHeight={800}
            aspectRatio={3 / 4}
            previewVariant="portrait"
            maxDataUrlLength={photoMaxLength}
            maxByteSize={148 * 1024}
            minSourceWidth={300}
            maxFileSizeMb={25}
            acceptedFormats={['image/png', 'image/jpeg', 'image/webp']}
            outputFormat="image/webp"
            compressionQuality={0.85}
            showFaceGuide
            faceGuideText={t.inteqalForm.faceGuideCenter}
            soberTheme
            required={photoRequired}
            value={photoUrl}
            fileName={photoFileName}
            externalCropRequest={externalCropRequest}
            onChange={(croppedUrl, meta) => {
              if (meta?.fileName) setPhotoFileName(meta.fileName);
              onChangePhoto(croppedUrl, meta?.fileName, meta);
            }}
            onRemove={() => {
              setPhotoFileName('');
              if (onRemovePhoto) {
                onRemovePhoto();
              } else {
                onChangePhoto('');
              }
            }}
            label={`1. ${t.deceased.photoLabel}`}
            ctaLabel={t.deceased.photoCta}
            changeLabel={t.deceased.photoChange}
            hint="3:4 passport portrait (600 × 800 px) · WebP · < 150 KB"
          />
          {missingPhotoError && (
            <p className="text-xs text-red-700 font-medium flex items-center gap-1.5 pt-0.5">
              <Icon icon={AlertCircle} size="sm" />
              <span>{t.inteqalForm.photoRequiredError}</span>
            </p>
          )}
        </div>
      )}

      {/* 2. Gender of Deceased Person — Mandatory before proceeding */}
      <div className="space-y-2">
        <label className="block text-sm font-semibold text-text-primary">
          2. {t.deceased.genderLabel} <span className="ds-required">*</span>
        </label>
        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label={t.deceased.genderLabel}>
          {(
            [
              { value: 'male', label: t.deceased.male },
              { value: 'female', label: t.deceased.female },
            ] as const
          ).map((option) => {
            const active = gender === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChangeGender(option.value)}
                className={`min-h-[46px] px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  active
                    ? 'bg-mourning text-bg border-mourning shadow-xs'
                    : missingGenderError
                    ? 'bg-red-50/70 text-text-primary border-red-400 hover:border-red-600'
                    : 'bg-bg text-text-primary border-slate-300 hover:bg-surface-subtle'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                    active ? 'border-bg bg-bg' : 'border-slate-400 bg-transparent'
                  }`}
                />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>

        {missingGenderError && (
          <p className="text-xs text-red-700 font-medium flex items-center gap-1.5">
            <Icon icon={AlertCircle} size="sm" />
            <span>{t.deceased.genderRequiredError}</span>
          </p>
        )}

        {!genderSelected && (
          <div className="p-3 rounded-xl bg-bg border border-slate-200 text-xs text-text-secondary">
            {t.deceased.selectGenderHint}
          </div>
        )}
      </div>

      {/* 3 & 4. Full Name & Father / Mother's Full Name */}
      {genderSelected && (
        <div className="space-y-4 pt-1">
          {/* 3. Full Name of Deceased Person */}
          <div className="space-y-1">
            <label className="block text-sm font-semibold text-text-primary">
              3. {t.deceased.fullNameLabel}{' '}
              {fullNameRequired && <span className="ds-required">*</span>}
            </label>
            <input
              type="text"
              maxLength={maxNameLength}
              value={fullName}
              onChange={(e) => onChangeFullName(e.target.value)}
              placeholder={t.deceased.fullNamePlaceholder}
              className={`w-full h-11 px-3.5 rounded-xl border bg-bg text-text-primary focus:outline-none ${
                missingNameError
                  ? 'border-red-500 focus:border-red-600'
                  : 'border-slate-300 focus:border-mourning'
              }`}
            />
            {missingNameError && (
              <p className="text-xs text-red-700 font-medium flex items-center gap-1.5 pt-0.5">
                <Icon icon={AlertCircle} size="sm" />
                <span>{t.deceased.fullNameRequiredError}</span>
              </p>
            )}
          </div>

          {/* 4. Father's / Mother's Full Name — Mandatory */}
          <div className="space-y-1">
            <label className="block text-sm font-semibold text-text-primary">
              4. {fatherOrMotherLabel || t.deceased.fatherNameLabel}{' '}
              <span className="ds-required">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={maxNameLength}
              value={fatherName}
              onChange={(e) => onChangeFatherName(e.target.value)}
              placeholder={fatherOrMotherPlaceholder || t.deceased.fatherNamePlaceholder}
              className={`w-full h-11 px-3.5 rounded-xl border bg-bg text-text-primary focus:outline-none ${
                missingFatherError
                  ? 'border-red-500 focus:border-red-600'
                  : 'border-slate-300 focus:border-mourning'
              }`}
            />
            {missingFatherError && (
              <p className="text-xs text-red-700 font-medium flex items-center gap-1.5 pt-0.5">
                <Icon icon={AlertCircle} size="sm" />
                <span>{t.deceased.fatherNameRequiredError}</span>
              </p>
            )}
          </div>

          {/* Dynamic Relationship Preview */}
          {(fullName.trim() || relationshipPreview) && (
            <div className="p-3.5 rounded-xl bg-bg border border-slate-200 flex items-center gap-3">
              {photoUrl && (
                <img
                  src={photoUrl}
                  alt={fullName.trim() || t.deceased.sectionTitle}
                  loading="lazy"
                  className="w-12 h-16 rounded-lg object-cover object-top border border-slate-300 shrink-0"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <Icon icon={CheckCircle2} size="sm" className="text-mourning" />
                  <span>{t.deceased.previewLabel}</span>
                </div>
                <div className="text-sm font-bold text-mourning-deep mt-0.5 truncate">
                  {fullName.trim() || '—'}
                </div>
                {relationshipPreview && (
                  <div className="text-xs font-semibold text-text-primary mt-0.5 truncate">
                    {relationshipPreview}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

