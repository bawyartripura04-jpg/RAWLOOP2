import React from 'react';
import type { AppRoute } from '../types';
import { PWAInstallButton } from './PWAControls';
import { RawLoopLogo } from './RawLoopLogo';

interface FooterProps {
  onNavigate: (route: AppRoute, options?: { category?: 'all' | 'waste' | 'natural' | 'produce' }) => void;
  onOpenRolePicker: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate, onOpenRolePicker }) => (
  <footer className="bg-[#064B2F] text-[#FAF9F3] border-t border-[#174C32] pb-20 md:pb-0">
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-14">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
        <div className="md:col-span-2">
          <RawLoopLogo size="lg" inverted showTagline />
          <p className="mt-4 max-w-md text-sm text-[#E9F0E5]/80 leading-relaxed">
            Building a greener and more connected Tripura. Connecting agricultural waste suppliers,
            natural raw-material producers, fresh produce growers, buyers, and commercial drivers on
            one platform.
          </p>
          <p className="mt-4 text-xs font-medium tracking-wider text-[#C6A45B]">
            Connect &bull; Trade &bull; Deliver
          </p>
          <div className="mt-5">
            <PWAInstallButton compact />
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-[#FAF9F3] mb-4">Marketplace</h3>
          <ul className="space-y-2.5 text-sm text-[#E9F0E5]/75">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('marketplace', { category: 'waste' })}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Agricultural Waste
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('marketplace', { category: 'natural' })}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Natural Raw Materials
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('marketplace', { category: 'produce' })}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Fresh Produce
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('transport')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Transportation Network
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-[#FAF9F3] mb-4">Platform</h3>
          <ul className="space-y-2.5 text-sm text-[#E9F0E5]/75">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('how-it-works')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                How It Works
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                About RawLoop
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenRolePicker}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Join as Seller, Buyer or Driver
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-12 pt-6 border-t border-white/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#E9F0E5]/65">
        <p>&copy; {new Date().getFullYear()} RawLoop &mdash; Tripura, India. Waste to Worth.</p>
        <p>Agricultural Waste Primary &middot; Fresh Produce Secondary &middot; Delivery Network</p>
      </div>
    </div>
  </footer>
);
