import React from 'react';
import { Package, Store, Truck, X } from 'lucide-react';
import type { UserRole } from '../types';
import { RawLoopLogo } from './RawLoopLogo';

interface RolePickerModalProps {
  open: boolean;
  currentRole?: UserRole;
  onSelect: (role: UserRole) => void;
  onClose: () => void;
}

const ROLE_OPTIONS: {
  role: UserRole;
  title: string;
  tagline: string;
  description: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    role: 'seller',
    title: 'Seller',
    tagline: 'Turn Waste into Value.',
    description:
      'List agricultural waste, natural raw materials, and fresh produce with photos, pricing, and collection points.',
    icon: Package,
  },
  {
    role: 'buyer',
    title: 'Buyer',
    tagline: 'Get Quality Materials.',
    description:
      'Discover agricultural residues, raw materials, and fresh produce across Tripura districts and contact suppliers directly.',
    icon: Store,
  },
  {
    role: 'driver',
    title: 'Driver',
    tagline: 'Earn with RawLoop.',
    description:
      'Register your commercial vehicle, get verified, accept delivery opportunities, and navigate with Google Maps.',
    icon: Truck,
  },
];

export const RolePickerModal: React.FC<RolePickerModalProps> = ({
  open,
  currentRole,
  onSelect,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-2xl bg-[#FAF9F3] border border-[#D8E2D4] p-6 sm:p-8 shadow-xl my-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close role picker"
          className="absolute right-4 top-4 p-1.5 text-[#20372A]/60 hover:text-[#174C32] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <RawLoopLogo size="md" />
          </div>
          <h2 className="text-2xl font-bold text-[#174C32]">Choose how you want to use RawLoop</h2>
          <p className="text-sm text-[#20372A]/75 mt-1">
            You can switch between Seller, Buyer, and Driver views anytime from your account menu.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ROLE_OPTIONS.map(({ role, title, tagline, description, icon: Icon }) => {
            const active = currentRole === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => onSelect(role)}
                className={`text-left rounded-xl p-5 border transition-colors flex flex-col justify-between cursor-pointer ${
                  active
                    ? 'bg-[#174C32] text-[#FAF9F3] border-[#064B2F]'
                    : 'bg-white text-[#20372A] border-[#D8E2D4] hover:border-[#174C32]'
                }`}
              >
                <div>
                  <div
                    className={`h-10 w-10 rounded-lg flex items-center justify-center mb-4 ${
                      active ? 'bg-white/15 text-[#C6A45B]' : 'bg-[#E9F0E5] text-[#174C32]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className={`text-lg font-bold ${active ? 'text-white' : 'text-[#174C32]'}`}>
                    {title}
                  </h3>
                  <p
                    className={`text-xs font-semibold mt-0.5 ${
                      active ? 'text-[#C6A45B]' : 'text-[#35A853]'
                    }`}
                  >
                    {tagline}
                  </p>
                  <p
                    className={`text-xs mt-3 leading-relaxed ${
                      active ? 'text-[#E9F0E5]/85' : 'text-[#20372A]/75'
                    }`}
                  >
                    {description}
                  </p>
                </div>
                <span
                  className={`mt-5 inline-block text-xs font-semibold ${
                    active ? 'text-white' : 'text-[#174C32]'
                  }`}
                >
                  Continue as {title} &rarr;
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
