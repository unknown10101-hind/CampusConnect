import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Info, Sparkles } from 'lucide-react';
import { CAMPUS_LOCATIONS, ITEM_CATEGORIES } from '../utils/constants';
import { ImageUploader } from './ImageUploader';
import { useAppData } from '../hooks/useAppData';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

export function ReportForm({ type = 'lost' }) {
  const isLost = type === 'lost';
  const navigate = useNavigate();
  const { createReport } = useAppData();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [imageError, setImageError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      itemName: '',
      category: '',
      description: '',
      location: '',
      date: new Date().toISOString().slice(0, 10),
      time: '12:00',
    },
  });

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      const created = await createReport(
        {
          ...values,
          type,
          imageFile,
          imagePreview,
        },
        user
      );
      showToast({
        title: isLost ? 'Lost report published' : 'Found report published',
        message: `"${created.itemName}" is now live.`,
        type: 'success',
      });
      reset();
      setImageFile(null);
      setImagePreview('');
      navigate(`/my-activity?tab=${isLost ? 'lost' : 'found'}`);
    } catch (err) {
      showToast({
        title: 'Submission failed',
        message: err.message || 'Could not submit report. Please retry.',
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <form onSubmit={handleSubmit(onSubmit)} className="cc-card p-6 lg:col-span-2 space-y-5">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              {isLost ? 'Lost Item Details' : 'Found Item Details'}
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {isLost
                ? 'Provide clear identifying traits so AI matching and finders can verify your item.'
                : 'Describe where and when you found the item so the rightful owner can claim it.'}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              isLost ? 'bg-red-50 text-[#DC2626]' : 'bg-emerald-50 text-[#16A34A]'
            }`}
          >
            {isLost ? 'Lost Report' : 'Found Report'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="itemName" className="cc-label">
              Item Name <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="itemName"
              type="text"
              placeholder={isLost ? 'e.g., Space Gray MacBook Pro 14"' : 'e.g., Blue Hydro Flask 32oz'}
              className={`cc-input ${errors.itemName ? 'border-[#DC2626]' : ''}`}
              {...register('itemName', {
                required: 'Item name is required',
                minLength: { value: 3, message: 'Enter at least 3 characters' },
              })}
            />
            {errors.itemName && (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.itemName.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="category" className="cc-label">
              Category <span className="text-[#DC2626]">*</span>
            </label>
            <select
              id="category"
              className={`cc-input ${errors.category ? 'border-[#DC2626]' : ''}`}
              {...register('category', { required: 'Please select a category' })}
            >
              <option value="">Select category</option>
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            {errors.category && (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.category.message}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="description" className="cc-label">
            Description <span className="text-[#DC2626]">*</span>
          </label>
          <textarea
            id="description"
            rows={4}
            placeholder="Include color, brand, stickers, serial digits, case details, or unique marks..."
            className={`cc-input resize-none ${errors.description ? 'border-[#DC2626]' : ''}`}
            {...register('description', {
              required: 'Description is required',
              minLength: {
                value: 15,
                message: 'Please provide at least 15 characters for accurate matching',
              },
            })}
          />
          {errors.description && (
            <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.description.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label htmlFor="location" className="cc-label">
              Location <span className="text-[#DC2626]">*</span>
            </label>
            <select
              id="location"
              className={`cc-input ${errors.location ? 'border-[#DC2626]' : ''}`}
              {...register('location', { required: 'Campus location is required' })}
            >
              <option value="">Select location</option>
              {CAMPUS_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
            {errors.location && (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.location.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="date" className="cc-label">
              Date <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="date"
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              className={`cc-input ${errors.date ? 'border-[#DC2626]' : ''}`}
              {...register('date', { required: 'Date is required' })}
            />
            {errors.date && (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.date.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="time" className="cc-label">
              Approximate Time <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="time"
              type="time"
              className={`cc-input ${errors.time ? 'border-[#DC2626]' : ''}`}
              {...register('time', { required: 'Approximate time is required' })}
            />
            {errors.time && (
              <p className="mt-1 text-xs font-medium text-[#DC2626]">{errors.time.message}</p>
            )}
          </div>
        </div>

        <ImageUploader
          previewUrl={imagePreview}
          error={imageError}
          onError={setImageError}
          onChange={({ file, previewUrl }) => {
            setImageFile(file || null);
            setImagePreview(previewUrl);
          }}
        />

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E2E8F0] pt-4">
          <button
            type="button"
            onClick={() => {
              reset();
              setImageFile(null);
              setImagePreview('');
              setImageError(null);
            }}
            className="cc-btn-secondary"
          >
            Clear Form
          </button>
          <button type="submit" disabled={submitting} className="cc-btn-primary">
            <CheckCircle2 className="h-4 w-4" />
            {submitting
              ? 'Publishing...'
              : isLost
              ? 'Submit Lost Report'
              : 'Submit Found Report'}
          </button>
        </div>
      </form>

      <aside className="space-y-4">
        <div className="cc-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
            <Sparkles className="h-4 w-4 text-[#7C3AED]" />
            AI Matching Tip
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#64748B]">
            CampusConnect AI automatically compares item category, building zone, timestamps, and
            keywords against existing {isLost ? 'found' : 'lost'} reports the moment you submit.
          </p>
        </div>

        <div className="cc-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
            <Info className="h-4 w-4 text-[#4F46E5]" />
            Verification Safety
          </div>
          <ul className="mt-2.5 space-y-2 text-xs text-[#64748B]">
            <li>• Keep sensitive serial numbers or passcodes private until a claim is filed.</li>
            <li>• For high-value electronics or IDs, drop off or pick up at Campus Safety Desk.</li>
            <li>• Never arrange off-campus payments to recover lost property.</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
