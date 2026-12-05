import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LogOut, X } from 'lucide-react';

export const LogoutConfirmModal: React.FC = () => {
  const { isLogoutModalOpen, closeLogoutModal, confirmLogout } = useAuth();
  const navigate = useNavigate();

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isLogoutModalOpen) {
        closeLogoutModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLogoutModalOpen, closeLogoutModal]);

  // Prevent background scrolling while modal is open
  useEffect(() => {
    if (isLogoutModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isLogoutModalOpen]);

  if (!isLogoutModalOpen) return null;

  const handleConfirm = () => {
    confirmLogout();
    navigate('/logout-confirmation');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-modal-title"
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6"
    >
      {/* Blurred Backdrop */}
      <div
        onClick={closeLogoutModal}
        className="fixed inset-0 bg-[#04122C]/60 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
      />

      {/* Modal Dialog Card - Styled according to Vivtron Theme */}
      <div className="relative w-full max-w-md bg-white dark:bg-[#041D4A] rounded-3xl shadow-2xl border border-slate-200/90 dark:border-[#0D2D63] overflow-hidden z-10 transition-all transform animate-in zoom-in-95 duration-200">
        {/* Vivtron Signature Top Gradient Line (Navy -> Electric Blue -> Brand Green) */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#082B59] via-[#1363DF] to-[#35C759]" />

        {/* Close Button */}
        <button
          onClick={closeLogoutModal}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-full hover:bg-slate-100 dark:hover:bg-white/10 transition cursor-pointer"
          title="Cancel"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="p-6 sm:p-7">
          {/* Header Icon + Titles matching Vivtron theme */}
          <div className="flex items-start gap-4 mb-6">
            <div className="relative shrink-0">
              <div className="w-12 h-12 rounded-2xl bg-[#082B59]/10 dark:bg-white/10 text-[#082B59] dark:text-[#35C759] flex items-center justify-center border border-[#082B59]/15 dark:border-white/20 shadow-sm">
                <LogOut className="w-6 h-6 text-[#082B59] dark:text-[#35C759] ml-0.5" />
              </div>
              <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#35C759] border-2 border-white dark:border-[#041D4A] flex items-center justify-center shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
              </span>
            </div>

            <div>
              <h3
                id="logout-modal-title"
                className="text-lg font-extrabold text-[#082B59] dark:text-white font-heading tracking-tight"
              >
                Confirm Logout
              </h3>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                Are you sure you want to end your current session on Vivtron?
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={closeLogoutModal}
              className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 border border-slate-200 dark:border-white/10 transition cursor-pointer text-center"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#082B59] hover:bg-[#062042] dark:bg-[#1363DF] dark:hover:bg-[#0F52BA] shadow-md shadow-[#082B59]/20 transition cursor-pointer flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5 text-[#35C759]" />
              <span>Yes, Log Out</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LogoutConfirmModal;
