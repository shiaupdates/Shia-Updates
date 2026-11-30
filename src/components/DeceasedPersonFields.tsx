import { useState } from 'react';
import { AlertCircle, CheckCircle2, UserCheck } from 'lucide-react';
import type { InteqalGender, LanguageCode } from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { getDeceasedRelationshipLabel } from '../utils/deceasedPerson';
import { UniversalImageUploader } from './UniversalImageUploader';

interface DeceasedPersonFieldsProps {
  lang: LanguageCode;
  photoUrl: string;
  gender: InteqalGender | '';
  fullName: string;
  fatherName: string;
  onChangePhoto: (url: string, fileName?: string) => void;
  onRemovePhoto?: () => void;
  onChangeGender: (gender: InteqalGender) => void;
  onChangeFullName: (name: string) => void;
  onChangeFatherName: (name: string) => void;
  photoMaxLength: number;
  maxNameLength?: number;
  showValidationErrors?: boolean;
  fullNameRequired?: boolean;
  compactRelationship?: boolean;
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
  compactRelationship = false,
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
  const missingGenderError = showValidationErrors && !genderSelected;
  const missingNameError =
    showValidationErrors && genderSelected && fullNameRequired && fullName.trim().length < 2;
  const missingFatherError =
    showValidationErrors && genderSelected && fatherName.trim().length < 2;

  return (
    <section
      aria-labelledby="deceased-person-details-heading"
      className="sm:col-span-2 rounded-2xl border border-[#BD984B]/50 bg-[#FFFDF8] p-4 sm:p-5 space-y-4 shadow-xs"
    >
      <div className="pb-3 border-b border-[#BD984B]/30">
        <div className="flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-[#075B45] shrink-0" />
          <h3
            id="deceased-person-details-heading"
            className="text-sm sm:text-base font-bold text-[#075B45]"
          >
            {t.deceased.sectionTitle}
          </h3>
        </div>
        <p className="text-xs text-[#4E5B61] mt-0.5">{t.deceased.sectionSubtitle}</p>
      </div>

      {/* 1. Upload Deceased Person's Photograph */}
      <div className="space-y-1.5">
        <UniversalImageUploader
          preset="inteqalPortrait"
          targetWidth={600}
          targetHeight={800}
          aspectRatio={3 / 4}
          previewVariant="portrait"
          maxDataUrlLength={photoMaxLength}
          maxFileSizeMb={25}
          acceptedFormats={['image/png', 'image/jpeg', 'image/webp']}
          outputFormat="image/jpeg"
          compressionQuality={0.9}
          value={photoUrl}
          fileName={photoFileName}
          onChange={(croppedUrl, meta) => {
            if (meta?.fileName) setPhotoFileName(meta.fileName);
            onChangePhoto(croppedUrl, meta?.fileName);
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
          hint={`${t.deceased.photoHint} · 3:4 portrait (600 × 800 px)`}
        />
      </div>

      {/* 2. Gender of Deceased Person — Mandatory before proceeding */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-[#263238]">
          2. {t.deceased.genderLabel} <span className="text-red-600">*</span>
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
                    ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45] shadow-xs'
                    : missingGenderError
                    ? 'bg-red-50/70 text-[#263238] border-red-400 hover:border-red-600'
                    : 'bg-[#FAF7F0] text-[#263238] border-[#BD984B]/45 hover:bg-[#F2ECE0]'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                    active ? 'border-[#FAF7F0] bg-[#BD984B]' : 'border-[#4E5B61]/50 bg-transparent'
                  }`}
                />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>

        {missingGenderError && (
          <p className="text-xs text-red-700 font-medium flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{t.deceased.genderRequiredError}</span>
          </p>
        )}

        {!genderSelected && (
          <div className="p-3 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/35 text-xs text-[#755718]">
            {t.deceased.selectGenderHint}
          </div>
        )}
      </div>

      {/* 3 & 4. Full Name & Father's Full Name (strictly shown after Gender is selected) */}
      {genderSelected && (
        <div className="space-y-4 pt-1">
          {/* 3. Full Name of Deceased Person */}
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[#263238]">
              3. {t.deceased.fullNameLabel}{' '}
              {fullNameRequired && <span className="text-red-600">*</span>}
            </label>
            <input
              type="text"
              maxLength={maxNameLength}
              value={fullName}
              onChange={(e) => onChangeFullName(e.target.value)}
              placeholder={t.deceased.fullNamePlaceholder}
              className={`w-full h-11 px-3.5 rounded-xl border bg-[#FAF7F0] text-[#263238] focus:outline-none ${
                missingNameError
                  ? 'border-red-500 focus:border-red-600'
                  : 'border-[#BD984B]/45 focus:border-[#075B45]'
              }`}
            />
            {missingNameError && (
              <p className="text-xs text-red-700 font-medium flex items-center gap-1.5 pt-0.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{t.deceased.fullNameRequiredError}</span>
              </p>
            )}
          </div>

          {/* 4. Father's Full Name — Mandatory */}
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-[#263238]">
              4. {t.deceased.fatherNameLabel} <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={maxNameLength}
              value={fatherName}
              onChange={(e) => onChangeFatherName(e.target.value)}
              placeholder={t.deceased.fatherNamePlaceholder}
              className={`w-full h-11 px-3.5 rounded-xl border bg-[#FAF7F0] text-[#263238] focus:outline-none ${
                missingFatherError
                  ? 'border-red-500 focus:border-red-600'
                  : 'border-[#BD984B]/45 focus:border-[#075B45]'
              }`}
            />
            {missingFatherError && (
              <p className="text-xs text-red-700 font-medium flex items-center gap-1.5 pt-0.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{t.deceased.fatherNameRequiredError}</span>
              </p>
            )}
          </div>

          {/* Dynamic Relationship Preview */}
          {(fullName.trim() || relationshipPreview) && (
            <div className="p-3.5 rounded-xl bg-[#FAF7F0] border border-[#075B45]/25 flex items-center gap-3">
              {photoUrl && (
                <img
                  src={photoUrl}
                  alt={fullName.trim() || t.deceased.sectionTitle}
                  className="w-12 h-14 rounded-lg object-cover border border-[#BD984B]/45 shrink-0"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#755718] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#075B45] shrink-0" />
                  <span>{t.deceased.previewLabel}</span>
                </div>
                <div className="text-sm font-bold text-[#075B45] mt-0.5 truncate">
                  {fullName.trim() || '—'}
                </div>
                {relationshipPreview && (
                  <div className="text-xs font-semibold text-[#263238] mt-0.5 truncate">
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
